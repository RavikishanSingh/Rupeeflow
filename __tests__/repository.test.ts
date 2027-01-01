import { SqlExecutor, SqlParam, SqlResultRow, SqlStatement, SqlWriteResult } from '../src/data/database';
import { DEFAULT_USER_ID, initializeDatabase } from '../src/data/schema';
import { RupeeFlowRepository } from '../src/data/repositories';

interface NodeSqliteStatement {
  run(...params: Array<string | number | null>): { changes?: number | bigint; lastInsertRowid?: number | bigint };
  all(...params: Array<string | number | null>): unknown[];
  get(...params: Array<string | number | null>): unknown;
}

interface NodeSqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeSqliteStatement;
}

const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => NodeSqliteDatabase;
};

function createInMemorySqlite(): SqlExecutor {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');

  const norm = (params?: SqlParam[]) =>
    (params ?? []).map(p => (p === undefined ? null : typeof p === 'boolean' ? (p ? 1 : 0) : p));

  return {
    async exec(sql: string) {
      db.exec(sql);
    },
    async run(sql: string, params?: SqlParam[]): Promise<SqlWriteResult> {
      const info = db.prepare(sql).run(...norm(params));
      return {
        rowsAffected: Number(info.changes ?? 0),
        lastInsertRowId: Number(info.lastInsertRowid ?? -1),
      };
    },
    async all<T = SqlResultRow>(sql: string, params?: SqlParam[]): Promise<T[]> {
      return db.prepare(sql).all(...norm(params)) as unknown as T[];
    },
    async get<T = SqlResultRow>(sql: string, params?: SqlParam[]): Promise<T | null> {
      const row = db.prepare(sql).get(...norm(params));
      return (row as unknown as T) ?? null;
    },
    async batch(statements: SqlStatement[]) {
      db.exec('BEGIN TRANSACTION;');
      try {
        for (const s of statements) {
          db.prepare(s.sql).run(...norm(s.params));
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    },
  };
}

describe('RupeeFlowRepository SQLite integration (PRD acceptance criteria)', () => {
  test('executes full dinner split, partial repayment, full repayment, dedup, refund, and isolation', async () => {
    const db = createInMemorySqlite();
    await initializeDatabase(db);
    const repo = new RupeeFlowRepository(db, DEFAULT_USER_ID);

    const aarav = await repo.createPerson({ displayName: 'Aarav', relationshipType: 'friend' });
    const riya = await repo.createPerson({ displayName: 'Riya', relationshipType: 'friend' });

    // 1. Add ₹1,500 dinner transaction: Aarav ₹700, Riya ₹500, Me ₹300
    const txId = await repo.saveTransaction({
      amountPaise: 150000,
      categoryId: 'cat-food',
      purpose: 'Dinner at Spice Route',
      payerType: 'user',
      payerPersonId: null,
      paymentMethod: 'UPI',
      sourceApp: 'GPay',
      transactionAt: '2026-12-30T14:00:00.000Z',
      splitMethod: 'custom',
      expectRepayment: true,
      participants: [
        { key: `person:${aarav.id}`, beneficiaryType: 'person', personId: aarav.id, groupId: null, label: 'Aarav', customAmountPaise: 70000 },
        { key: `person:${riya.id}`, beneficiaryType: 'person', personId: riya.id, groupId: null, label: 'Riya', customAmountPaise: 50000 },
        { key: 'user', beneficiaryType: 'user', personId: null, groupId: null, label: 'Me', customAmountPaise: 30000 },
      ],
    });

    const owed = await repo.listReceivables('owed_to_me');
    expect(owed.length).toBe(2);
    const aaravRec = owed.find(r => r.personId === aarav.id)!;
    expect(aaravRec.outstandingAmountPaise).toBe(70000);

    // 2. Partial repayment ₹300 leaves ₹400 outstanding
    await repo.recordRepayment({
      personId: aarav.id,
      direction: 'received',
      amountPaise: 30000,
      paymentMethod: 'UPI',
      receivedAt: '2026-12-31T08:00:00.000Z',
      note: 'Partial GPay',
    });
    const afterPartial = (await repo.listReceivables('owed_to_me')).find(r => r.id === aaravRec.id)!;
    expect(afterPartial.outstandingAmountPaise).toBe(40000);
    expect(afterPartial.status).toBe('partially_repaid');

    // Editing a transaction that already has repayments must be blocked
    await expect(
      repo.saveTransaction({
        id: txId,
        amountPaise: 140000,
        categoryId: 'cat-food',
        purpose: 'Dinner changed',
        payerType: 'user',
        payerPersonId: null,
        paymentMethod: 'UPI',
        sourceApp: 'GPay',
        transactionAt: '2026-12-30T14:00:00.000Z',
        splitMethod: 'full',
        expectRepayment: false,
        participants: [{ key: 'user', beneficiaryType: 'user', personId: null, groupId: null, label: 'Me' }],
      }),
    ).rejects.toThrow(/repayments recorded/i);

    // 3. Remaining ₹400 marks receivable repaid while both repayments stay in history
    await repo.recordRepayment({
      personId: aarav.id,
      direction: 'received',
      amountPaise: 40000,
      paymentMethod: 'UPI',
      receivedAt: '2026-12-31T10:00:00.000Z',
      note: 'Final settlement',
    });
    const afterFull = (await repo.listReceivables('owed_to_me')).find(r => r.id === aaravRec.id)!;
    expect(afterFull.outstandingAmountPaise).toBe(0);
    expect(afterFull.status).toBe('repaid');

    const repHistory = await repo.listRepayments(aarav.id);
    expect(repHistory.length).toBe(2);
    expect(repHistory.reduce((s, r) => s + r.amountPaise, 0)).toBe(70000);

    // 4. Search by person, amount, category
    expect((await repo.listTransactions({ search: 'Aarav' })).length).toBe(1);
    expect((await repo.listTransactions({ search: '1500' })).length).toBe(1);
    expect((await repo.listTransactions({ search: 'Food' })).length).toBe(1);

    // 5. Duplicate notification event does not create duplicate draft
    const first = await repo.createDetectedDraftFromParsed({
      sourceApp: 'GPay',
      amountPaise: 42000,
      merchant: 'Third Wave',
      externalReference: '123456789012',
      fingerprint: 'rf_dup_test',
      eventAtIso: '2026-12-31T12:00:00.000Z',
    });
    const second = await repo.createDetectedDraftFromParsed({
      sourceApp: 'GPay',
      amountPaise: 42000,
      merchant: 'Third Wave',
      externalReference: '123456789012',
      fingerprint: 'rf_dup_test',
      eventAtIso: '2026-12-31T12:00:05.000Z',
    });
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);

    // 6. Dismiss draft without adding to active ledger
    await repo.dismissDraft(first.transactionId!);
    const summary = await repo.getDashboardSummary('2026-12');
    expect(summary.totalSpentPaise).toBe(150000);
    expect(summary.owedToMePaise).toBe(50000); // Only Riya remains open!
    expect(summary.pendingDraftCount).toBe(0);

    // 7. Linked refund reduces total spend without erasing original expense
    await repo.recordRefund(txId, 20000, 'Restaurant discount', '2026-12-31T13:00:00.000Z');
    const summaryAfterRefund = await repo.getDashboardSummary('2026-12');
    expect(summaryAfterRefund.totalSpentPaise).toBe(130000);

    // 8. Row-level isolation: another user account cannot read primary user's data
    const otherUserId = '00000000-0000-4000-8000-000000000099';
    await db.run(
      `INSERT INTO users (id, display_name, email, timezone, created_at, updated_at)
       VALUES (?, 'Other', NULL, 'Asia/Kolkata', '2026-12-31T00:00:00.000Z', '2026-12-31T00:00:00.000Z')`,
      [otherUserId],
    );
    const otherRepo = new RupeeFlowRepository(db, otherUserId);
    expect(await otherRepo.listTransactions()).toEqual([]);
    expect(await otherRepo.listReceivables()).toEqual([]);
    expect(await otherRepo.listPeople()).toEqual([]);

    // 9. Duplicate external reference guard & smart category memory
    await repo.saveTransaction({
      amountPaise: 42000,
      categoryId: 'cat-groceries',
      purpose: 'Fresh Mart',
      payerType: 'user',
      payerPersonId: null,
      paymentMethod: 'UPI',
      sourceApp: 'PhonePe',
      merchant: 'Fresh Mart',
      transactionAt: '2026-12-30T10:00:00.000Z',
      externalReference: 'T2612301234567890',
      splitMethod: 'full',
      expectRepayment: false,
      participants: [
        { key: 'user', beneficiaryType: 'user', personId: null, groupId: null, label: 'Me' },
      ],
    });
    const dup = await repo.findByExternalReference('T261230 1234567890');
    expect(dup).not.toBeNull();
    expect(dup?.amountPaise).toBe(42000);
    expect(await otherRepo.findByExternalReference('T2612301234567890')).toBeNull();

    const hintMerchant = await repo.getSmartHint({ merchant: 'Fresh Mart Pvt Ltd' });
    expect(hintMerchant.categoryId).toBe('cat-groceries');
    expect(hintMerchant.whoMode).toBe('me');
    const hintFriend = await repo.getSmartHint({ personId: aarav.id });
    expect(hintFriend.categoryId).toBe('cat-food');
    expect(hintFriend.whoMode).toBe('friend');

    // 10. UPI ID memory & most-frequent shop category beats single override
    await repo.saveTransaction({
      amountPaise: 15000,
      categoryId: 'cat-bills',
      purpose: 'Local Shop',
      payerType: 'user',
      payerPersonId: null,
      paymentMethod: 'UPI',
      sourceApp: 'GPay',
      merchant: 'Kiran Store',
      transactionAt: '2026-12-28T10:00:00.000Z',
      note: 'UPI: kiran@okaxis',
      splitMethod: 'full',
      expectRepayment: false,
      participants: [
        { key: 'user', beneficiaryType: 'user', personId: null, groupId: null, label: 'Me' },
      ],
    });
    await repo.saveTransaction({
      amountPaise: 25000,
      categoryId: 'cat-groceries',
      purpose: 'DMart',
      payerType: 'user',
      payerPersonId: null,
      paymentMethod: 'UPI',
      sourceApp: 'GPay',
      merchant: 'DMart',
      transactionAt: '2026-12-27T10:00:00.000Z',
      splitMethod: 'full',
      expectRepayment: false,
      participants: [
        { key: 'group:grp-home', beneficiaryType: 'group', personId: null, groupId: 'grp-home', label: 'Home' },
      ],
    });
    await repo.saveTransaction({
      amountPaise: 35000,
      categoryId: 'cat-groceries',
      purpose: 'DMart',
      payerType: 'user',
      payerPersonId: null,
      paymentMethod: 'UPI',
      sourceApp: 'PhonePe',
      merchant: 'DMart Retail',
      transactionAt: '2026-12-26T10:00:00.000Z',
      splitMethod: 'full',
      expectRepayment: false,
      participants: [
        { key: 'group:grp-home', beneficiaryType: 'group', personId: null, groupId: 'grp-home', label: 'Home' },
      ],
    });
    await repo.saveTransaction({
      amountPaise: 50000,
      categoryId: 'cat-household',
      purpose: 'DMart',
      payerType: 'user',
      payerPersonId: null,
      paymentMethod: 'UPI',
      sourceApp: 'GPay',
      merchant: 'DMart',
      transactionAt: '2026-12-29T10:00:00.000Z',
      splitMethod: 'full',
      expectRepayment: false,
      participants: [
        { key: 'user', beneficiaryType: 'user', personId: null, groupId: null, label: 'Me' },
      ],
    });

    const upiHint = await repo.getSmartHint({ upiId: 'kiran@okaxis', merchant: 'Different Name' });
    expect(upiHint.categoryId).toBe('cat-bills');
    expect(upiHint.matchedLabel).toBe('Remembered from UPI ID');

    const freqHint = await repo.getSmartHint({ merchant: 'DMart Ltd' });
    expect(freqHint.categoryId).toBe('cat-groceries');
    expect(freqHint.whoMode).toBe('home');
    expect(freqHint.matchedLabel).toBe('Usually at this shop');

    const brandFallback = await repo.getSmartHint({ purpose: 'Rapido ride' });
    expect(brandFallback.categoryId).toBe('cat-travel');

    // 11. Received money (income) creates 0 receivables, does not inflate spending, and drafts cleanly
    const beforeRecSummary = await repo.getDashboardSummary('2026-12');
    const beforeRecCount = (await repo.listReceivables()).length;
    await repo.saveTransaction({
      amountPaise: 90000,
      direction: 'income',
      categoryId: 'cat-other',
      purpose: 'Received for me',
      payerType: 'user',
      payerPersonId: null,
      paymentMethod: 'UPI',
      sourceApp: 'GPay',
      merchant: 'Aarav',
      transactionAt: '2026-12-31T14:00:00.000Z',
      splitMethod: 'full',
      expectRepayment: true, // must still create 0 receivables for income!
      participants: [
        { key: `person:${aarav.id}`, beneficiaryType: 'person', personId: aarav.id, groupId: null, label: 'Aarav' },
      ],
    });
    const afterRecSummary = await repo.getDashboardSummary('2026-12');
    const afterRecCount = (await repo.listReceivables()).length;
    expect(afterRecSummary.totalSpentPaise).toBe(beforeRecSummary.totalSpentPaise);
    expect(afterRecCount).toBe(beforeRecCount);
    const decAnalysis = await repo.getAnalysisSummary('monthly', new Date(2026, 11, 31));
    expect(decAnalysis.totalReceivedPaise).toBe(90000);

    const incomeDraft = await repo.createDetectedDraftFromParsed({
      sourceApp: 'GPay',
      direction: 'income',
      amountPaise: 50000,
      merchant: 'Aarav',
      externalReference: '701234567899',
      fingerprint: 'rf_income_draft_test',
      eventAtIso: '2026-12-31T15:00:00.000Z',
    });
    expect(incomeDraft.created).toBe(true);
    const loadedDraft = await repo.getTransactionById(incomeDraft.transactionId!);
    expect(loadedDraft?.direction).toBe('income');
    expect(loadedDraft?.purpose).toBe('Received from Aarav');
  });
});
