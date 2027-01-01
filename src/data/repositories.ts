import { SqlExecutor, SqlResultRow, SqlStatement } from './database';
import { DEFAULT_USER_ID, initializeDatabase } from './schema';
import { formatMonthKey, formatMonthLabel, generateUuid } from '../domain/money';
import { computeSplit } from '../domain/split';
import { deriveReceivableStatus, planRepaymentAllocations } from '../domain/receivables';
import { buildAnalysisSummary } from '../domain/analysis';
import {
  normalizeMerchantKey,
  predictCategoryFromSignals,
} from '../domain/categoryMatcher';
import {
  AnalysisPeriod,
  AnalysisSummary,
  AppSettings,
  AuditLogEntry,
  Category,
  CategorySpend,
  DashboardSummary,
  DetectedPaymentEvent,
  Group,
  MonthlyTrendPoint,
  PaymentMethod,
  Person,
  PersonBalanceSummary,
  Receivable,
  ReceivableDirection,
  RelationshipType,
  Reminder,
  ReminderStatus,
  Repayment,
  SaveTransactionInput,
  SourceApp,
  Transaction,
  TransactionBeneficiary,
  TransactionFilters,
} from '../domain/types';

function str(v: unknown): string {
  return typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v);
}

function nullableStr(v: unknown): string | null {
  return v === null || v === undefined ? null : String(v);
}

function num(v: unknown): number {
  return typeof v === 'number' ? Math.trunc(v) : Number.parseInt(String(v ?? 0), 10) || 0;
}

function mapPerson(row: SqlResultRow): Person {
  return {
    id: str(row.id),
    ownerUserId: str(row.owner_user_id),
    displayName: str(row.display_name),
    relationshipType: str(row.relationship_type) as RelationshipType,
    phone: nullableStr(row.phone),
    notes: nullableStr(row.notes),
    archivedAt: nullableStr(row.archived_at),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

function mapCategory(row: SqlResultRow): Category {
  return {
    id: str(row.id),
    ownerUserId: nullableStr(row.owner_user_id),
    name: str(row.name),
    icon: str(row.icon),
    color: str(row.color),
    isDefault: num(row.is_default) === 1,
    createdAt: str(row.created_at),
  };
}

function mapBeneficiary(row: SqlResultRow): TransactionBeneficiary {
  return {
    id: str(row.id),
    transactionId: str(row.transaction_id),
    beneficiaryType: str(row.beneficiary_type) as TransactionBeneficiary['beneficiaryType'],
    beneficiaryPersonId: nullableStr(row.beneficiary_person_id),
    beneficiaryGroupId: nullableStr(row.beneficiary_group_id),
    beneficiaryName: nullableStr(row.beneficiary_name) ?? undefined,
    allocatedAmountPaise: num(row.allocated_amount_paise),
    repayableAmountPaise: num(row.repayable_amount_paise),
    createdAt: str(row.created_at),
  };
}

function mapTransaction(row: SqlResultRow): Transaction {
  return {
    id: str(row.id),
    ownerUserId: str(row.owner_user_id),
    amountPaise: num(row.amount_paise),
    currency: 'INR',
    direction: str(row.direction) as Transaction['direction'],
    categoryId: nullableStr(row.category_id),
    categoryName: nullableStr(row.category_name) ?? undefined,
    categoryIcon: nullableStr(row.category_icon) ?? undefined,
    categoryColor: nullableStr(row.category_color) ?? undefined,
    purpose: str(row.purpose),
    payerType: str(row.payer_type) as 'user' | 'person',
    payerPersonId: nullableStr(row.payer_person_id),
    payerName: nullableStr(row.payer_name) ?? undefined,
    paymentMethod: str(row.payment_method) as PaymentMethod,
    sourceApp: str(row.source_app) as SourceApp,
    merchant: nullableStr(row.merchant),
    transactionAt: str(row.transaction_at),
    note: nullableStr(row.note),
    externalReference: nullableStr(row.external_reference),
    detectionStatus: str(row.detection_status) as Transaction['detectionStatus'],
    splitMethod: str(row.split_method) as Transaction['splitMethod'],
    idempotencyKey: nullableStr(row.idempotency_key),
    linkedTransactionId: nullableStr(row.linked_transaction_id),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    deletedAt: nullableStr(row.deleted_at),
    repayableTotalPaise: row.repayable_total_paise !== undefined ? num(row.repayable_total_paise) : 0,
  };
}

function mapReceivable(row: SqlResultRow): Receivable {
  const originalAmountPaise = num(row.original_amount_paise);
  const outstandingAmountPaise = num(row.outstanding_amount_paise);
  const dueDate = nullableStr(row.due_date);
  const storedStatus = str(row.status) as Receivable['status'];
  return {
    id: str(row.id),
    ownerUserId: str(row.owner_user_id),
    transactionId: str(row.transaction_id),
    personId: str(row.person_id),
    personName: nullableStr(row.person_name) ?? undefined,
    purpose: nullableStr(row.purpose) ?? undefined,
    categoryName: nullableStr(row.category_name) ?? undefined,
    categoryColor: nullableStr(row.category_color) ?? undefined,
    sourceApp: (nullableStr(row.source_app) as SourceApp) ?? undefined,
    transactionAt: nullableStr(row.transaction_at) ?? undefined,
    direction: str(row.direction) as ReceivableDirection,
    originalAmountPaise,
    outstandingAmountPaise,
    dueDate,
    status: deriveReceivableStatus({
      originalAmountPaise,
      outstandingAmountPaise,
      dueDate,
      currentStatus: storedStatus,
    }),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

export class RupeeFlowRepository {
  constructor(
    private readonly db: SqlExecutor,
    private readonly ownerUserId: string = DEFAULT_USER_ID,
  ) {}

  // ---- Categories ----
  async listCategories(): Promise<Category[]> {
    const rows = await this.db.all(
      `SELECT * FROM categories
       WHERE owner_user_id IS NULL OR owner_user_id = ?
       ORDER BY is_default DESC, name ASC`,
      [this.ownerUserId],
    );
    return rows.map(mapCategory);
  }

  async createCategory(name: string, icon: string, color: string): Promise<Category> {
    const now = new Date().toISOString();
    const id = `cat-${generateUuid().slice(0, 8)}`;
    await this.db.run(
      `INSERT INTO categories (id, owner_user_id, name, icon, color, is_default, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`,
      [id, this.ownerUserId, name.trim(), icon, color, now],
    );
    return { id, ownerUserId: this.ownerUserId, name: name.trim(), icon, color, isDefault: false, createdAt: now };
  }

  async deleteCategory(id: string): Promise<void> {
    await this.db.run(
      `DELETE FROM categories WHERE id = ? AND owner_user_id = ? AND is_default = 0`,
      [id, this.ownerUserId],
    );
  }

  // ---- People & Groups ----
  async listPeople(includeArchived = false): Promise<Person[]> {
    const rows = await this.db.all(
      includeArchived
        ? `SELECT * FROM people WHERE owner_user_id = ? ORDER BY display_name ASC`
        : `SELECT * FROM people WHERE owner_user_id = ? AND archived_at IS NULL ORDER BY display_name ASC`,
      [this.ownerUserId],
    );
    return rows.map(mapPerson);
  }

  async createPerson(input: {
    displayName: string;
    relationshipType: RelationshipType;
    phone?: string | null;
    notes?: string | null;
  }): Promise<Person> {
    const cleanName = input.displayName.trim();
    if (!cleanName) {
      throw new Error('Person name is required.');
    }
    const now = new Date().toISOString();
    const id = generateUuid();
    await this.db.run(
      `INSERT INTO people (id, owner_user_id, display_name, relationship_type, phone, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, this.ownerUserId, cleanName, input.relationshipType, input.phone ?? null, input.notes ?? null, now, now],
    );
    return {
      id,
      ownerUserId: this.ownerUserId,
      displayName: cleanName,
      relationshipType: input.relationshipType,
      phone: input.phone ?? null,
      notes: input.notes ?? null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  async updatePerson(id: string, input: {
    displayName: string;
    relationshipType: RelationshipType;
    phone?: string | null;
    notes?: string | null;
  }): Promise<void> {
    const now = new Date().toISOString();
    await this.db.run(
      `UPDATE people SET display_name = ?, relationship_type = ?, phone = ?, notes = ?, updated_at = ?
       WHERE id = ? AND owner_user_id = ?`,
      [input.displayName.trim(), input.relationshipType, input.phone ?? null, input.notes ?? null, now, id, this.ownerUserId],
    );
  }

  async archivePerson(id: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db.run(
      `UPDATE people SET archived_at = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?`,
      [now, now, id, this.ownerUserId],
    );
  }

  async listGroups(): Promise<Group[]> {
    const gRows = await this.db.all(
      `SELECT * FROM groups WHERE owner_user_id = ? ORDER BY name ASC`,
      [this.ownerUserId],
    );
    const mRows = await this.db.all(`SELECT group_id, person_id FROM group_members`);
    const map = new Map<string, string[]>();
    for (const r of mRows) {
      const gid = str(r.group_id);
      const list = map.get(gid) ?? [];
      list.push(str(r.person_id));
      map.set(gid, list);
    }
    return gRows.map(r => ({
      id: str(r.id),
      ownerUserId: str(r.owner_user_id),
      name: str(r.name),
      groupType: str(r.group_type),
      memberIds: map.get(str(r.id)) ?? [],
      createdAt: str(r.created_at),
      updatedAt: str(r.updated_at),
    }));
  }

  async createGroup(name: string, groupType: string, memberIds: string[]): Promise<Group> {
    const now = new Date().toISOString();
    const id = `grp-${generateUuid().slice(0, 8)}`;
    const statements: SqlStatement[] = [
      {
        sql: `INSERT INTO groups (id, owner_user_id, name, group_type, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
        params: [id, this.ownerUserId, name.trim(), groupType, now, now],
      },
    ];
    for (const pid of memberIds) {
      statements.push({
        sql: `INSERT OR IGNORE INTO group_members (group_id, person_id, created_at) VALUES (?, ?, ?)`,
        params: [id, pid, now],
      });
    }
    await this.db.batch(statements);
    return {
      id,
      ownerUserId: this.ownerUserId,
      name: name.trim(),
      groupType,
      memberIds,
      createdAt: now,
      updatedAt: now,
    };
  }

  async setGroupMembers(groupId: string, memberIds: string[]): Promise<void> {
    const now = new Date().toISOString();
    const statements: SqlStatement[] = [
      { sql: `DELETE FROM group_members WHERE group_id = ?`, params: [groupId] },
    ];
    for (const pid of memberIds) {
      statements.push({
        sql: `INSERT OR IGNORE INTO group_members (group_id, person_id, created_at) VALUES (?, ?, ?)`,
        params: [groupId, pid, now],
      });
    }
    await this.db.batch(statements);
  }

  // ---- Transactions ----
  async saveTransaction(input: SaveTransactionInput): Promise<string> {
    const splitResult = computeSplit({
      totalPaise: input.amountPaise,
      splitMethod: input.splitMethod,
      payerType: input.payerType,
      payerPersonId: input.payerPersonId,
      expectRepayment: input.expectRepayment,
      participants: input.participants,
    });
    if (!splitResult.isValid) {
      throw new Error(splitResult.error ?? 'Invalid split allocation.');
    }

    const now = new Date().toISOString();
    const isEdit = Boolean(input.id);
    const txId = input.id ?? generateUuid();
    const direction = input.direction ?? 'expense';
    const existing = isEdit ? await this.getTransactionById(txId) : null;
    const isConfirmingDraft = existing?.detectionStatus === 'detected_draft';
    const detectionStatus =
      input.detectionStatus ??
      (isConfirmingDraft ? 'confirmed' : existing?.detectionStatus ?? 'manual');

    // Protect already-repaid receivables on edit
    if (isEdit) {
      const existingRecs = await this.db.all(
        `SELECT original_amount_paise, outstanding_amount_paise FROM receivables WHERE transaction_id = ?`,
        [txId],
      );
      const anyRepaid = existingRecs.some(
        r => num(r.outstanding_amount_paise) < num(r.original_amount_paise),
      );
      if (anyRepaid) {
        throw new Error(
          'This expense already has repayments recorded. Record a refund/adjustment instead of rewriting history.',
        );
      }
    }

    const statements: SqlStatement[] = [];

    if (isEdit && existing) {
      statements.push({
        sql: `UPDATE transactions
              SET amount_paise = ?, direction = ?, category_id = ?, purpose = ?,
                  payer_type = ?, payer_person_id = ?, payment_method = ?, source_app = ?,
                  merchant = ?, transaction_at = ?, note = ?, external_reference = ?,
                  detection_status = ?, split_method = ?, updated_at = ?
              WHERE id = ? AND owner_user_id = ?`,
        params: [
          input.amountPaise,
          direction,
          input.categoryId,
          input.purpose.trim(),
          input.payerType,
          input.payerType === 'person' ? input.payerPersonId : null,
          input.paymentMethod,
          input.sourceApp,
          input.merchant ?? null,
          input.transactionAt,
          input.note ?? null,
          input.externalReference ?? null,
          detectionStatus,
          input.splitMethod,
          now,
          txId,
          this.ownerUserId,
        ],
      });
      statements.push({
        sql: `DELETE FROM transaction_beneficiaries WHERE transaction_id = ?`,
        params: [txId],
      });
      statements.push({
        sql: `DELETE FROM receivables WHERE transaction_id = ?`,
        params: [txId],
      });
    } else {
      statements.push({
        sql: `INSERT INTO transactions
              (id, owner_user_id, amount_paise, currency, direction, category_id, purpose,
               payer_type, payer_person_id, payment_method, source_app, merchant,
               transaction_at, note, external_reference, detection_status, split_method,
               idempotency_key, linked_transaction_id, created_at, updated_at)
              VALUES (?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          txId,
          this.ownerUserId,
          input.amountPaise,
          direction,
          input.categoryId,
          input.purpose.trim(),
          input.payerType,
          input.payerType === 'person' ? input.payerPersonId : null,
          input.paymentMethod,
          input.sourceApp,
          input.merchant ?? null,
          input.transactionAt,
          input.note ?? null,
          input.externalReference ?? null,
          detectionStatus,
          input.splitMethod,
          input.idempotencyKey ?? null,
          input.linkedTransactionId ?? null,
          now,
          now,
        ],
      });
    }

    for (const share of splitResult.shares) {
      statements.push({
        sql: `INSERT INTO transaction_beneficiaries
              (id, transaction_id, beneficiary_type, beneficiary_person_id, beneficiary_group_id,
               allocated_amount_paise, repayable_amount_paise, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          generateUuid(),
          txId,
          share.beneficiaryType,
          share.personId,
          share.groupId,
          share.allocatedAmountPaise,
          share.repayableAmountPaise,
          now,
        ],
      });

      if (direction === 'expense' && share.repayableAmountPaise > 0) {
        const recPersonId =
          input.payerType === 'user' ? share.personId : input.payerPersonId;
        const recDirection: ReceivableDirection =
          input.payerType === 'user' ? 'owed_to_me' : 'i_owe';

        if (recPersonId) {
          const recId = generateUuid();
          const status = deriveReceivableStatus({
            originalAmountPaise: share.repayableAmountPaise,
            outstandingAmountPaise: share.repayableAmountPaise,
            dueDate: input.dueDate ?? null,
            nowIso: now,
          });
          statements.push({
            sql: `INSERT INTO receivables
                  (id, owner_user_id, transaction_id, person_id, direction,
                   original_amount_paise, outstanding_amount_paise, due_date, status, created_at, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            params: [
              recId,
              this.ownerUserId,
              txId,
              recPersonId,
              recDirection,
              share.repayableAmountPaise,
              share.repayableAmountPaise,
              input.dueDate ?? null,
              status,
              now,
              now,
            ],
          });

          if (input.reminderAt && recDirection === 'owed_to_me') {
            statements.push({
              sql: `INSERT INTO reminders
                    (id, owner_user_id, receivable_id, scheduled_at, channel, status, note, created_at, updated_at)
                    VALUES (?, ?, ?, ?, 'local_notification', 'scheduled', ?, ?, ?)`,
              params: [
                generateUuid(),
                this.ownerUserId,
                recId,
                input.reminderAt,
                `Reminder for ${input.purpose.trim()}`,
                now,
                now,
              ],
            });
          }
        }
      }
    }

    if (isConfirmingDraft) {
      statements.push({
        sql: `UPDATE detected_payment_events SET status = 'confirmed' WHERE transaction_id = ?`,
        params: [txId],
      });
    }

    const action: AuditLogEntry['action'] = isConfirmingDraft
      ? 'confirmed'
      : isEdit
        ? 'edited'
        : direction === 'refund'
          ? 'refunded'
          : 'created';
    const summary = isConfirmingDraft
      ? `Confirmed detected ${input.sourceApp} payment: ${input.purpose.trim()}`
      : isEdit
        ? `Updated expense details (${input.purpose.trim()})`
        : `Recorded ${direction}: ${input.purpose.trim()}`;

    statements.push({
      sql: `INSERT INTO transaction_audit_logs (id, transaction_id, action, summary, previous_json, new_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      params: [
        generateUuid(),
        txId,
        action,
        summary,
        existing ? JSON.stringify({ amountPaise: existing.amountPaise, purpose: existing.purpose }) : null,
        JSON.stringify({ amountPaise: input.amountPaise, purpose: input.purpose.trim(), splitMethod: input.splitMethod }),
        now,
      ],
    });

    await this.db.batch(statements);
    return txId;
  }

  async listTransactions(filters: TransactionFilters = {}): Promise<Transaction[]> {
    const clauses: string[] = [`t.owner_user_id = ?`, `t.deleted_at IS NULL`];
    const params: Array<string | number | null> = [this.ownerUserId];

    if (filters.detectionStatus && filters.detectionStatus !== 'all') {
      clauses.push(`t.detection_status = ?`);
      params.push(filters.detectionStatus);
    } else {
      clauses.push(`t.detection_status != 'dismissed'`);
    }

    if (filters.monthKey) {
      clauses.push(`substr(t.transaction_at, 1, 7) = ?`);
      params.push(filters.monthKey);
    }
    if (filters.categoryId) {
      clauses.push(`t.category_id = ?`);
      params.push(filters.categoryId);
    }
    if (filters.sourceApp && filters.sourceApp !== 'all') {
      clauses.push(`t.source_app = ?`);
      params.push(filters.sourceApp);
    }
    if (filters.kind === 'refund') {
      clauses.push(`t.direction = 'refund'`);
    } else if (filters.kind === 'shared') {
      clauses.push(
        `EXISTS (SELECT 1 FROM transaction_beneficiaries tb WHERE tb.transaction_id = t.id AND tb.repayable_amount_paise > 0)`,
      );
    } else if (filters.kind === 'personal') {
      clauses.push(
        `NOT EXISTS (SELECT 1 FROM transaction_beneficiaries tb WHERE tb.transaction_id = t.id AND tb.repayable_amount_paise > 0)`,
      );
    }
    if (filters.personId) {
      clauses.push(
        `(t.payer_person_id = ? OR EXISTS (SELECT 1 FROM transaction_beneficiaries tb WHERE tb.transaction_id = t.id AND tb.beneficiary_person_id = ?))`,
      );
      params.push(filters.personId, filters.personId);
    }

    const rows = await this.db.all(
      `SELECT t.*,
              c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
              p.display_name AS payer_name,
              COALESCE((SELECT SUM(tb.repayable_amount_paise) FROM transaction_beneficiaries tb WHERE tb.transaction_id = t.id), 0) AS repayable_total_paise
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN people p ON p.id = t.payer_person_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY t.transaction_at DESC, t.created_at DESC`,
      params,
    );

    let list = rows.map(mapTransaction);

    // Hydrate beneficiary names for accurate search by person name & quick rendering
    if (list.length > 0) {
      const bRows = await this.db.all(
        `SELECT tb.*,
                COALESCE(p.display_name, g.name, 'Me') AS beneficiary_name
         FROM transaction_beneficiaries tb
         LEFT JOIN people p ON p.id = tb.beneficiary_person_id
         LEFT JOIN groups g ON g.id = tb.beneficiary_group_id`,
      );
      const bMap = new Map<string, TransactionBeneficiary[]>();
      for (const r of bRows) {
        const b = mapBeneficiary(r);
        const arr = bMap.get(b.transactionId) ?? [];
        arr.push(b);
        bMap.set(b.transactionId, arr);
      }
      list = list.map(t => ({ ...t, beneficiaries: bMap.get(t.id) ?? [] }));
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const numericQ = q.replace(/[₹,\s]/g, '');
      list = list.filter(t => {
        if (t.purpose.toLowerCase().includes(q)) return true;
        if ((t.merchant ?? '').toLowerCase().includes(q)) return true;
        if ((t.note ?? '').toLowerCase().includes(q)) return true;
        if ((t.categoryName ?? '').toLowerCase().includes(q)) return true;
        if ((t.payerName ?? '').toLowerCase().includes(q)) return true;
        if (t.sourceApp.toLowerCase().includes(q)) return true;
        if (t.transactionAt.slice(0, 10).includes(q)) return true;
        if (
          (t.beneficiaries ?? []).some(b => (b.beneficiaryName ?? '').toLowerCase().includes(q))
        ) {
          return true;
        }
        if (numericQ && /^[0-9.]+$/.test(numericQ)) {
          const rupeeStr = (t.amountPaise / 100).toFixed(2);
          if (rupeeStr.includes(numericQ) || String(Math.floor(t.amountPaise / 100)).includes(numericQ)) {
            return true;
          }
        }
        return false;
      });
    }

    return list;
  }

  async getTransactionById(id: string): Promise<Transaction | null> {
    const row = await this.db.get(
      `SELECT t.*,
              c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
              p.display_name AS payer_name,
              COALESCE((SELECT SUM(tb.repayable_amount_paise) FROM transaction_beneficiaries tb WHERE tb.transaction_id = t.id), 0) AS repayable_total_paise
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN people p ON p.id = t.payer_person_id
       WHERE t.id = ? AND t.owner_user_id = ?`,
      [id, this.ownerUserId],
    );
    if (!row) {
      return null;
    }
    const bRows = await this.db.all(
      `SELECT tb.*,
              COALESCE(p.display_name, g.name, 'Me') AS beneficiary_name
       FROM transaction_beneficiaries tb
       LEFT JOIN people p ON p.id = tb.beneficiary_person_id
       LEFT JOIN groups g ON g.id = tb.beneficiary_group_id
       WHERE tb.transaction_id = ?`,
      [id],
    );
    return {
      ...mapTransaction(row),
      beneficiaries: bRows.map(mapBeneficiary),
    };
  }

  async getAuditLogs(transactionId: string): Promise<AuditLogEntry[]> {
    const rows = await this.db.all(
      `SELECT * FROM transaction_audit_logs WHERE transaction_id = ? ORDER BY created_at DESC`,
      [transactionId],
    );
    return rows.map(r => ({
      id: str(r.id),
      transactionId: str(r.transaction_id),
      action: str(r.action) as AuditLogEntry['action'],
      summary: str(r.summary),
      previousJson: nullableStr(r.previous_json),
      newJson: nullableStr(r.new_json),
      createdAt: str(r.created_at),
    }));
  }

  async dismissDraft(transactionId: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db.batch([
      {
        sql: `UPDATE transactions SET detection_status = 'dismissed', updated_at = ? WHERE id = ? AND owner_user_id = ?`,
        params: [now, transactionId, this.ownerUserId],
      },
      {
        sql: `UPDATE detected_payment_events SET status = 'dismissed' WHERE transaction_id = ?`,
        params: [transactionId],
      },
      {
        sql: `INSERT INTO transaction_audit_logs (id, transaction_id, action, summary, created_at)
              VALUES (?, ?, 'dismissed', 'Dismissed detected draft without creating a ledger entry', ?)`,
        params: [generateUuid(), transactionId, now],
      },
    ]);
  }

  async mergeDuplicateDraft(duplicateTxId: string, targetTxId: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db.batch([
      {
        sql: `UPDATE transactions SET detection_status = 'dismissed', linked_transaction_id = ?, updated_at = ?
              WHERE id = ? AND owner_user_id = ?`,
        params: [targetTxId, now, duplicateTxId, this.ownerUserId],
      },
      {
        sql: `UPDATE detected_payment_events SET status = 'duplicate' WHERE transaction_id = ?`,
        params: [duplicateTxId],
      },
      {
        sql: `INSERT INTO transaction_audit_logs (id, transaction_id, action, summary, created_at)
              VALUES (?, ?, 'merged', 'Merged duplicate detected draft into existing entry', ?)`,
        params: [generateUuid(), targetTxId, now],
      },
    ]);
  }

  async recordRefund(
    originalTxId: string,
    amountPaise: number,
    note?: string,
    refundAt?: string,
  ): Promise<string> {
    const original = await this.getTransactionById(originalTxId);
    if (!original) {
      throw new Error('Original transaction not found.');
    }
    if (amountPaise <= 0 || amountPaise > original.amountPaise) {
      throw new Error('Refund amount must be between ₹1 and the original expense total.');
    }
    const now = new Date().toISOString();
    const refundAtIso = refundAt ?? now;
    const refundId = generateUuid();
    await this.db.batch([
      {
        sql: `INSERT INTO transactions
              (id, owner_user_id, amount_paise, currency, direction, category_id, purpose,
               payer_type, payment_method, source_app, merchant, transaction_at, note,
               detection_status, split_method, linked_transaction_id, created_at, updated_at)
              VALUES (?, ?, ?, 'INR', 'refund', ?, ?, 'user', ?, ?, ?, ?, ?, 'manual', 'none', ?, ?, ?)`,
        params: [
          refundId,
          this.ownerUserId,
          amountPaise,
          original.categoryId,
          `Refund: ${original.purpose}`,
          original.paymentMethod,
          original.sourceApp,
          original.merchant,
          refundAtIso,
          note ?? 'Linked refund/reversal',
          original.id,
          now,
          now,
        ],
      },
      {
        sql: `INSERT INTO transaction_audit_logs (id, transaction_id, action, summary, created_at)
              VALUES (?, ?, 'refunded', ?, ?)`,
        params: [
          generateUuid(),
          original.id,
          `Recorded linked refund of ₹${(amountPaise / 100).toFixed(amountPaise % 100 === 0 ? 0 : 2)}`,
          now,
        ],
      },
    ]);
    return refundId;
  }

  async deleteTransaction(transactionId: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db.batch([
      {
        sql: `UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?`,
        params: [now, now, transactionId, this.ownerUserId],
      },
      {
        sql: `UPDATE receivables SET status = 'reversed', outstanding_amount_paise = 0, updated_at = ? WHERE transaction_id = ? AND owner_user_id = ?`,
        params: [now, transactionId, this.ownerUserId],
      },
    ]);
  }

  async getAnalysisSummary(
    period: AnalysisPeriod,
    anchorDate: Date,
  ): Promise<AnalysisSummary> {
    const [transactions, receivables, repayments] = await Promise.all([
      this.listTransactions({ detectionStatus: 'all' }),
      this.listReceivables(),
      this.listRepayments(),
    ]);
    return buildAnalysisSummary({
      period,
      anchorDate,
      transactions,
      receivables,
      repayments,
    });
  }

  // ---- Draft Events ----
  async listPendingDrafts(): Promise<Transaction[]> {
    return this.listTransactions({ detectionStatus: 'detected_draft' });
  }

  async listDetectionEvents(): Promise<DetectedPaymentEvent[]> {
    const rows = await this.db.all(
      `SELECT * FROM detected_payment_events WHERE owner_user_id = ? ORDER BY event_at DESC LIMIT 50`,
      [this.ownerUserId],
    );
    return rows.map(r => ({
      id: str(r.id),
      ownerUserId: str(r.owner_user_id),
      sourceApp: str(r.source_app) as SourceApp,
      notificationFingerprint: str(r.notification_fingerprint),
      amountPaise: r.amount_paise === null ? null : num(r.amount_paise),
      eventAt: str(r.event_at),
      merchant: nullableStr(r.merchant),
      externalReference: nullableStr(r.external_reference),
      status: str(r.status) as DetectedPaymentEvent['status'],
      transactionId: nullableStr(r.transaction_id),
      createdAt: str(r.created_at),
    }));
  }

  async createDetectedDraftFromParsed(params: {
    sourceApp: SourceApp;
    amountPaise: number;
    merchant: string | null;
    externalReference: string | null;
    fingerprint: string;
    eventAtIso: string;
    direction?: 'expense' | 'income';
  }): Promise<{ created: boolean; transactionId: string | null }> {
    const existing = await this.db.get(
      `SELECT id FROM detected_payment_events WHERE notification_fingerprint = ?`,
      [params.fingerprint],
    );
    if (existing) {
      return { created: false, transactionId: null };
    }
    const txId = generateUuid();
    const evtId = generateUuid();
    const now = new Date().toISOString();
    const direction = params.direction ?? 'expense';
    const purpose =
      direction === 'income'
        ? params.merchant
          ? `Received from ${params.merchant}`
          : `${params.sourceApp} received`
        : params.merchant
          ? `Payment to ${params.merchant}`
          : `${params.sourceApp} payment`;

    await this.db.batch([
      {
        sql: `INSERT INTO transactions
              (id, owner_user_id, amount_paise, currency, direction, purpose, payer_type,
               payment_method, source_app, merchant, transaction_at, external_reference,
               detection_status, split_method, idempotency_key, created_at, updated_at)
              VALUES (?, ?, ?, 'INR', ?, ?, 'user', 'UPI', ?, ?, ?, ?, 'detected_draft', 'none', ?, ?, ?)`,
        params: [
          txId,
          this.ownerUserId,
          params.amountPaise,
          direction,
          purpose,
          params.sourceApp,
          params.merchant,
          params.eventAtIso,
          params.externalReference,
          params.fingerprint,
          now,
          now,
        ],
      },
      {
        sql: `INSERT INTO detected_payment_events
              (id, owner_user_id, source_app, notification_fingerprint, amount_paise, event_at, merchant, external_reference, status, transaction_id, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`,
        params: [
          evtId,
          this.ownerUserId,
          params.sourceApp,
          params.fingerprint,
          params.amountPaise,
          params.eventAtIso,
          params.merchant,
          params.externalReference,
          txId,
          now,
        ],
      },
    ]);
    return { created: true, transactionId: txId };
  }

  // ---- Receivables & Repayments ----
  async listReceivables(direction?: ReceivableDirection): Promise<Receivable[]> {
    const clauses = [`r.owner_user_id = ?`, `t.deleted_at IS NULL`];
    const params: Array<string | number | null> = [this.ownerUserId];
    if (direction) {
      clauses.push(`r.direction = ?`);
      params.push(direction);
    }
    const rows = await this.db.all(
      `SELECT r.*,
              p.display_name AS person_name,
              t.purpose, t.source_app, t.transaction_at,
              c.name AS category_name, c.color AS category_color
       FROM receivables r
       INNER JOIN people p ON p.id = r.person_id
       INNER JOIN transactions t ON t.id = r.transaction_id
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY (CASE WHEN r.outstanding_amount_paise > 0 THEN 0 ELSE 1 END) ASC,
                t.transaction_at DESC`,
      params,
    );
    return rows.map(mapReceivable);
  }

  async listPersonBalances(): Promise<PersonBalanceSummary[]> {
    const people = await this.listPeople(false);
    const allRecs = await this.listReceivables();
    return people.map(person => {
      const pRecs = allRecs.filter(r => r.personId === person.id && r.outstandingAmountPaise > 0);
      const owedToMePaise = pRecs
        .filter(r => r.direction === 'owed_to_me')
        .reduce((sum, r) => sum + r.outstandingAmountPaise, 0);
      const iOwePaise = pRecs
        .filter(r => r.direction === 'i_owe')
        .reduce((sum, r) => sum + r.outstandingAmountPaise, 0);
      const overdueCount = pRecs.filter(r => r.status === 'overdue' && r.direction === 'owed_to_me').length;
      const oldest = pRecs
        .map(r => r.transactionAt ?? r.createdAt)
        .sort()[0] ?? null;
      return {
        person,
        owedToMePaise,
        iOwePaise,
        netPaise: owedToMePaise - iOwePaise,
        openReceivableCount: pRecs.length,
        overdueCount,
        oldestPendingAt: oldest,
      };
    });
  }

  async recordRepayment(params: {
    personId: string;
    direction: 'received' | 'paid';
    amountPaise: number;
    paymentMethod: PaymentMethod;
    receivedAt: string;
    note?: string | null;
    selectedReceivableIds?: string[];
  }): Promise<string> {
    const recDir: ReceivableDirection = params.direction === 'received' ? 'owed_to_me' : 'i_owe';
    const openRecs = (await this.listReceivables(recDir)).filter(
      r => r.personId === params.personId && r.outstandingAmountPaise > 0,
    );

    const plan = planRepaymentAllocations({
      receivables: openRecs,
      amountPaise: params.amountPaise,
      selectedReceivableIds: params.selectedReceivableIds,
    });
    if (!plan.isValid) {
      throw new Error(plan.error ?? 'Could not allocate repayment.');
    }

    const now = new Date().toISOString();
    const repaymentId = generateUuid();
    const statements: SqlStatement[] = [
      {
        sql: `INSERT INTO repayments
              (id, owner_user_id, person_id, direction, amount_paise, received_at, payment_method, note, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          repaymentId,
          this.ownerUserId,
          params.personId,
          params.direction,
          params.amountPaise,
          params.receivedAt,
          params.paymentMethod,
          params.note ?? null,
          now,
        ],
      },
    ];

    for (const item of plan.items) {
      statements.push(
        {
          sql: `INSERT INTO repayment_allocations (id, repayment_id, receivable_id, amount_paise)
                VALUES (?, ?, ?, ?)`,
          params: [generateUuid(), repaymentId, item.receivableId, item.amountPaise],
        },
        {
          sql: `UPDATE receivables SET outstanding_amount_paise = ?, status = ?, updated_at = ?
                WHERE id = ? AND owner_user_id = ?`,
          params: [item.newOutstandingPaise, item.newStatus, now, item.receivableId, this.ownerUserId],
        },
      );
      if (item.newOutstandingPaise === 0) {
        statements.push({
          sql: `UPDATE reminders SET status = 'dismissed', updated_at = ?
                WHERE receivable_id = ? AND status IN ('scheduled', 'snoozed')`,
          params: [now, item.receivableId],
        });
      }
    }

    await this.db.batch(statements);
    return repaymentId;
  }

  async listRepayments(personId?: string): Promise<Repayment[]> {
    const rows = await this.db.all(
      personId
        ? `SELECT rep.*, p.display_name AS person_name
           FROM repayments rep
           INNER JOIN people p ON p.id = rep.person_id
           WHERE rep.owner_user_id = ? AND rep.person_id = ?
           ORDER BY rep.received_at DESC, rep.created_at DESC`
        : `SELECT rep.*, p.display_name AS person_name
           FROM repayments rep
           INNER JOIN people p ON p.id = rep.person_id
           WHERE rep.owner_user_id = ?
           ORDER BY rep.received_at DESC, rep.created_at DESC`,
      personId ? [this.ownerUserId, personId] : [this.ownerUserId],
    );

    const aRows = await this.db.all(
      `SELECT ra.*, t.purpose AS tx_purpose
       FROM repayment_allocations ra
       INNER JOIN receivables r ON r.id = ra.receivable_id
       INNER JOIN transactions t ON t.id = r.transaction_id`,
    );
    const aMap = new Map<string, NonNullable<Repayment['allocations']>>();
    for (const a of aRows) {
      const repId = str(a.repayment_id);
      const list = aMap.get(repId) ?? [];
      list.push({
        id: str(a.id),
        repaymentId: repId,
        receivableId: str(a.receivable_id),
        amountPaise: num(a.amount_paise),
        transactionPurpose: nullableStr(a.tx_purpose) ?? undefined,
      });
      aMap.set(repId, list);
    }

    return rows.map(r => ({
      id: str(r.id),
      ownerUserId: str(r.owner_user_id),
      personId: str(r.person_id),
      personName: nullableStr(r.person_name) ?? undefined,
      direction: str(r.direction) as 'received' | 'paid',
      amountPaise: num(r.amount_paise),
      receivedAt: str(r.received_at),
      paymentMethod: str(r.payment_method) as PaymentMethod,
      note: nullableStr(r.note),
      createdAt: str(r.created_at),
      allocations: aMap.get(str(r.id)) ?? [],
    }));
  }

  // ---- Reminders ----
  async listReminders(): Promise<Reminder[]> {
    const rows = await this.db.all(
      `SELECT rem.*, p.display_name AS person_name, t.purpose, r.outstanding_amount_paise
       FROM reminders rem
       INNER JOIN receivables r ON r.id = rem.receivable_id
       INNER JOIN people p ON p.id = r.person_id
       INNER JOIN transactions t ON t.id = r.transaction_id
       WHERE rem.owner_user_id = ?
       ORDER BY rem.scheduled_at ASC`,
      [this.ownerUserId],
    );
    return rows.map(r => ({
      id: str(r.id),
      ownerUserId: str(r.owner_user_id),
      receivableId: str(r.receivable_id),
      personName: nullableStr(r.person_name) ?? undefined,
      purpose: nullableStr(r.purpose) ?? undefined,
      outstandingAmountPaise: num(r.outstanding_amount_paise),
      scheduledAt: str(r.scheduled_at),
      channel: 'local_notification',
      status: str(r.status) as ReminderStatus,
      note: nullableStr(r.note),
      createdAt: str(r.created_at),
      updatedAt: str(r.updated_at),
    }));
  }

  async createReminder(receivableId: string, scheduledAt: string, note?: string | null): Promise<Reminder> {
    const now = new Date().toISOString();
    const id = generateUuid();
    await this.db.run(
      `INSERT INTO reminders (id, owner_user_id, receivable_id, scheduled_at, channel, status, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'local_notification', 'scheduled', ?, ?, ?)`,
      [id, this.ownerUserId, receivableId, scheduledAt, note ?? null, now, now],
    );
    return {
      id,
      ownerUserId: this.ownerUserId,
      receivableId,
      scheduledAt,
      channel: 'local_notification',
      status: 'scheduled',
      note: note ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }

  async updateReminderStatus(id: string, status: ReminderStatus, newScheduledAt?: string): Promise<void> {
    const now = new Date().toISOString();
    if (newScheduledAt) {
      await this.db.run(
        `UPDATE reminders SET status = ?, scheduled_at = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?`,
        [status, newScheduledAt, now, id, this.ownerUserId],
      );
    } else {
      await this.db.run(
        `UPDATE reminders SET status = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?`,
        [status, now, id, this.ownerUserId],
      );
    }
  }

  // ---- Dashboard & Reports ----
  async getDashboardSummary(monthKey: string): Promise<DashboardSummary> {
    const allTx = await this.listTransactions({ detectionStatus: 'all' });
    const activeTx = allTx.filter(
      t => t.detectionStatus !== 'dismissed' && t.detectionStatus !== 'detected_draft',
    );
    const pendingDraftCount = allTx.filter(t => t.detectionStatus === 'detected_draft').length;
    const monthTx = activeTx.filter(t => t.transactionAt.slice(0, 7) === monthKey && t.direction === 'expense');
    const monthRefunds = activeTx
      .filter(t => t.transactionAt.slice(0, 7) === monthKey && t.direction === 'refund')
      .reduce((sum, t) => sum + t.amountPaise, 0);

    let totalSpentPaise = 0;
    let sharedPaidPaise = 0;
    let personalSpentPaise = 0;
    const catMap = new Map<string, CategorySpend>();

    for (const t of monthTx) {
      const amt = t.amountPaise;
      const repayable = t.repayableTotalPaise ?? 0;
      const isUserPayer = t.payerType === 'user';
      if (isUserPayer) {
        totalSpentPaise += amt;
      }
      const userShare = (t.beneficiaries ?? [])
        .filter(b => b.beneficiaryType === 'user' || b.beneficiaryType === 'group')
        .reduce((s, b) => s + b.allocatedAmountPaise, 0);
      const nonRepayableOther = (t.beneficiaries ?? [])
        .filter(b => b.beneficiaryType === 'person' && b.repayableAmountPaise === 0)
        .reduce((s, b) => s + b.allocatedAmountPaise, 0);

      const personalForTx = isUserPayer ? userShare + nonRepayableOther : userShare;
      const sharedForTx = isUserPayer ? repayable : 0;

      personalSpentPaise += personalForTx;
      sharedPaidPaise += sharedForTx;

      if (isUserPayer || userShare > 0) {
        const key = t.categoryId ?? 'cat-other';
        const existing = catMap.get(key) ?? {
          categoryId: key,
          categoryName: t.categoryName ?? 'Other',
          categoryIcon: t.categoryIcon ?? 'tag',
          categoryColor: t.categoryColor ?? '#6B7280',
          totalSpentPaise: 0,
          personalSharePaise: 0,
          sharedSharePaise: 0,
          transactionCount: 0,
        };
        existing.totalSpentPaise += isUserPayer ? amt : userShare;
        existing.personalSharePaise += personalForTx;
        existing.sharedSharePaise += sharedForTx;
        existing.transactionCount += 1;
        catMap.set(key, existing);
      }
    }

    totalSpentPaise = Math.max(0, totalSpentPaise - monthRefunds);
    const categoryBreakdown = Array.from(catMap.values()).sort(
      (a, b) => b.totalSpentPaise - a.totalSpentPaise,
    );

    const receivables = await this.listReceivables();
    const owedToMePaise = receivables
      .filter(r => r.direction === 'owed_to_me' && r.outstandingAmountPaise > 0)
      .reduce((s, r) => s + r.outstandingAmountPaise, 0);
    const iOwePaise = receivables
      .filter(r => r.direction === 'i_owe' && r.outstandingAmountPaise > 0)
      .reduce((s, r) => s + r.outstandingAmountPaise, 0);
    const overdueCount = receivables.filter(
      r => r.direction === 'owed_to_me' && r.status === 'overdue',
    ).length;

    // 6-month trend anchored at selected monthKey
    const [yStr, mStr] = monthKey.split('-');
    const anchorDate = new Date(Number.parseInt(yStr, 10), Number.parseInt(mStr, 10) - 1, 1);
    const monthlyTrend: MonthlyTrendPoint[] = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(anchorDate.getFullYear(), anchorDate.getMonth() - i, 1);
      const mk = formatMonthKey(dt);
      const mList = activeTx.filter(t => t.transactionAt.slice(0, 7) === mk && t.direction === 'expense' && t.payerType === 'user');
      const total = mList.reduce((s, t) => s + t.amountPaise, 0);
      const shared = mList.reduce((s, t) => s + (t.repayableTotalPaise ?? 0), 0);
      monthlyTrend.push({
        monthKey: mk,
        label: formatMonthLabel(mk).split(' ')[0],
        totalSpentPaise: total,
        personalSharePaise: Math.max(0, total - shared),
        sharedSharePaise: shared,
      });
    }

    return {
      monthKey,
      totalSpentPaise,
      personalSpentPaise,
      sharedPaidPaise,
      owedToMePaise,
      iOwePaise,
      pendingDraftCount,
      overdueCount,
      topCategory: categoryBreakdown[0] ?? null,
      categoryBreakdown,
      monthlyTrend,
    };
  }

  // ---- Settings & Backup ----
  async getSettings(): Promise<AppSettings> {
    const rows = await this.db.all(`SELECT key, value FROM app_settings`);
    const map = new Map<string, string>();
    for (const r of rows) {
      map.set(str(r.key), str(r.value));
    }
    return {
      theme: map.get('theme') === 'dark' ? 'dark' : 'light',
      onboardingCompleted: map.get('onboarding_completed') === '1',
      overlayEnabled: map.get('overlay_enabled') === '1',
      bankAlertsEnabled: map.get('bank_alerts_enabled') === '1',
      detectionEnabled: map.get('detection_enabled') !== '0',
      defaultSourceApp: (map.get('default_source_app') as SourceApp) || 'GPay',
    };
  }

  async setSetting(key: string, value: string): Promise<void> {
    const now = new Date().toISOString();
    await this.db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, value, now],
    );
  }

  async findByExternalReference(externalReference: string): Promise<Transaction | null> {
    const clean = externalReference.replace(/\s+/g, '').trim().toUpperCase();
    if (!clean || clean.length < 8) {
      return null;
    }
    const row = await this.db.get(
      `SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.owner_user_id = ?
         AND t.deleted_at IS NULL
         AND t.detection_status != 'dismissed'
         AND t.external_reference IS NOT NULL
         AND UPPER(REPLACE(t.external_reference, ' ', '')) = ?
       ORDER BY t.transaction_at DESC
       LIMIT 1`,
      [this.ownerUserId, clean],
    );
    return row ? mapTransaction(row) : null;
  }

  /**
   * Multi-layer smart category & beneficiary engine:
   * 1. Exact UPI ID frequency across past confirmed/manual payments
   * 2. Normalized shop/merchant name frequency (handles "PVT LTD", punctuation, etc.)
   * 3. Friend frequency (most common category paid for this friend)
   * 4. Custom user categories + rich Indian shop/brand/keyword dictionary
   */
  async getSmartHint(params: {
    personId?: string | null;
    merchant?: string | null;
    purpose?: string | null;
    note?: string | null;
    upiId?: string | null;
  }): Promise<{
    categoryId: string | null;
    purpose: string | null;
    whoMode: 'me' | 'home' | 'family' | 'friend' | null;
    personId: string | null;
    matchedLabel: string | null;
  }> {
    const pickTop = (
      rows: Array<{
        category_id: string | null;
        purpose: string | null;
        beneficiary_type?: string | null;
        beneficiary_person_id?: string | null;
        beneficiary_group_id?: string | null;
        transaction_at?: string | null;
      }>,
    ) => {
      const catScore = new Map<string, { score: number; latestPurpose: string | null }>();
      const whoScore = new Map<string, { count: number; mode: 'me' | 'home' | 'family' | 'friend'; personId: string | null }>();
      rows.forEach((r, idx) => {
        // Recency bonus breaks ties cleanly (rows are ordered newest-first)
        const weight = 10 + Math.max(0, 5 - idx);
        if (r.category_id) {
          const prev = catScore.get(r.category_id) ?? { score: 0, latestPurpose: r.purpose };
          catScore.set(r.category_id, {
            score: prev.score + weight,
            latestPurpose: prev.latestPurpose ?? r.purpose,
          });
        }
        const bType = r.beneficiary_type ?? null;
        const bPid = r.beneficiary_person_id ?? null;
        const bGid = r.beneficiary_group_id ?? null;
        const mode: 'me' | 'home' | 'family' | 'friend' | null =
          bType === 'person' && bPid
            ? 'friend'
            : bType === 'group'
              ? bGid === 'grp-family'
                ? 'family'
                : 'home'
              : bType === 'user'
                ? 'me'
                : null;
        if (mode) {
          const wk = mode === 'friend' ? `friend:${bPid}` : mode;
          const prevW = whoScore.get(wk) ?? { count: 0, mode, personId: bPid };
          whoScore.set(wk, { count: prevW.count + weight, mode, personId: bPid });
        }
      });

      let bestCat: string | null = null;
      let bestCatScore = -1;
      let bestPurpose: string | null = null;
      catScore.forEach((val, cid) => {
        if (val.score > bestCatScore) {
          bestCatScore = val.score;
          bestCat = cid;
          bestPurpose = val.latestPurpose;
        }
      });

      let bestWho: 'me' | 'home' | 'family' | 'friend' | null = null;
      let bestPersonId: string | null = null;
      let bestWhoScore = -1;
      whoScore.forEach(val => {
        if (val.count > bestWhoScore) {
          bestWhoScore = val.count;
          bestWho = val.mode;
          bestPersonId = val.personId;
        }
      });

      return { categoryId: bestCat, purpose: bestPurpose, whoMode: bestWho, personId: bestPersonId };
    };

    // 1. Exact UPI ID match across past notes (works even across GPay / PhonePe / Paytm!)
    const cleanUpi = params.upiId?.trim().toLowerCase() ?? '';
    if (cleanUpi.length >= 5 && cleanUpi.includes('@')) {
      const upiRows = await this.db.all(
        `SELECT t.category_id, t.purpose, t.transaction_at,
                tb.beneficiary_type, tb.beneficiary_person_id, tb.beneficiary_group_id
         FROM transactions t
         LEFT JOIN transaction_beneficiaries tb ON tb.transaction_id = t.id
         WHERE t.owner_user_id = ?
           AND t.deleted_at IS NULL
           AND t.direction = 'expense'
           AND t.detection_status IN ('manual', 'confirmed')
           AND LOWER(COALESCE(t.note, '')) LIKE ?
         ORDER BY t.transaction_at DESC
         LIMIT 20`,
        [this.ownerUserId, `%${cleanUpi}%`],
      );
      if (upiRows.length > 0) {
        const mapped = upiRows.map(r => ({
          category_id: nullableStr(r.category_id),
          purpose: nullableStr(r.purpose),
          beneficiary_type: nullableStr(r.beneficiary_type),
          beneficiary_person_id: nullableStr(r.beneficiary_person_id),
          beneficiary_group_id: nullableStr(r.beneficiary_group_id),
          transaction_at: nullableStr(r.transaction_at),
        }));
        const top = pickTop(mapped);
        if (top.categoryId || top.whoMode) {
          return {
            categoryId: top.categoryId,
            purpose: top.purpose,
            whoMode: top.whoMode,
            personId: top.personId,
            matchedLabel: 'Remembered from UPI ID',
          };
        }
      }
    }

    // 2. Normalized shop / merchant / purpose history (most frequent category wins!)
    const normMerch = normalizeMerchantKey(params.merchant);
    const normPurpose = normalizeMerchantKey(params.purpose);
    const shopCandidates = Array.from(
      new Set([normMerch, normPurpose].filter(s => s.length >= 3)),
    );
    if (shopCandidates.length > 0) {
      const recentTx = await this.db.all(
        `SELECT t.category_id, t.purpose, t.merchant, t.transaction_at,
                tb.beneficiary_type, tb.beneficiary_person_id, tb.beneficiary_group_id
         FROM transactions t
         LEFT JOIN transaction_beneficiaries tb ON tb.transaction_id = t.id
         WHERE t.owner_user_id = ?
           AND t.deleted_at IS NULL
           AND t.direction = 'expense'
           AND t.detection_status IN ('manual', 'confirmed')
         ORDER BY t.transaction_at DESC
         LIMIT 250`,
        [this.ownerUserId],
      );
      const matchedRows = recentTx.filter(r => {
        const rm = normalizeMerchantKey(nullableStr(r.merchant));
        const rp = normalizeMerchantKey(nullableStr(r.purpose));
        return shopCandidates.some(
          cand =>
            (rm && (rm === cand || (cand.length >= 4 && (rm.includes(cand) || cand.includes(rm))))) ||
            (rp && (rp === cand || (cand.length >= 4 && (rp.includes(cand) || cand.includes(rp))))),
        );
      });
      if (matchedRows.length > 0) {
        const top = pickTop(
          matchedRows.map(r => ({
            category_id: nullableStr(r.category_id),
            purpose: nullableStr(r.purpose),
            beneficiary_type: nullableStr(r.beneficiary_type),
            beneficiary_person_id: nullableStr(r.beneficiary_person_id),
            beneficiary_group_id: nullableStr(r.beneficiary_group_id),
            transaction_at: nullableStr(r.transaction_at),
          })),
        );
        if (top.categoryId || top.whoMode) {
          return {
            categoryId: top.categoryId,
            purpose: top.purpose,
            whoMode: top.whoMode,
            personId: top.personId,
            matchedLabel:
              matchedRows.length >= 2 ? 'Usually at this shop' : 'Remembered from last time',
          };
        }
      }
    }

    // 3. Friend history (most frequent category paid for this friend)
    if (params.personId) {
      const fRows = await this.db.all(
        `SELECT t.category_id, t.purpose, t.transaction_at
         FROM transaction_beneficiaries tb
         INNER JOIN transactions t ON t.id = tb.transaction_id
         WHERE t.owner_user_id = ?
           AND t.deleted_at IS NULL
           AND t.direction = 'expense'
           AND t.detection_status IN ('manual', 'confirmed')
           AND tb.beneficiary_person_id = ?
           AND t.category_id IS NOT NULL
         ORDER BY t.transaction_at DESC
         LIMIT 20`,
        [this.ownerUserId, params.personId],
      );
      if (fRows.length > 0) {
        const top = pickTop(
          fRows.map(r => ({
            category_id: nullableStr(r.category_id),
            purpose: nullableStr(r.purpose),
            transaction_at: nullableStr(r.transaction_at),
          })),
        );
        if (top.categoryId) {
          return {
            categoryId: top.categoryId,
            purpose: top.purpose,
            whoMode: 'friend',
            personId: params.personId,
            matchedLabel: 'Usually for this friend',
          };
        }
      }
    }

    // 4. Custom user categories + 120+ Indian shop/brand/keyword dictionary
    const allCats = await this.listCategories();
    const predicted = predictCategoryFromSignals({
      merchant: params.merchant,
      purpose: params.purpose,
      note: params.note,
      upiId: params.upiId,
      customCategories: allCats,
    });
    if (predicted.categoryId) {
      return {
        categoryId: predicted.categoryId,
        purpose: null,
        whoMode: predicted.isLikelyMerchant ? 'me' : null,
        personId: null,
        matchedLabel: predicted.reason ?? 'Auto detected',
      };
    }

    return {
      categoryId: null,
      purpose: null,
      whoMode: predicted.isLikelyMerchant ? 'me' : null,
      personId: null,
      matchedLabel: null,
    };
  }

  async exportBackupJson(): Promise<string> {
    const [people, groups, categories, transactions, receivables, repayments, reminders] =
      await Promise.all([
        this.listPeople(true),
        this.listGroups(),
        this.listCategories(),
        this.listTransactions({ detectionStatus: 'all' }),
        this.listReceivables(),
        this.listRepayments(),
        this.listReminders(),
      ]);
    return JSON.stringify(
      {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        app: 'RupeeFlow',
        people,
        groups,
        categories,
        transactions,
        receivables,
        repayments,
        reminders,
      },
      null,
      2,
    );
  }

  async wipeAllUserData(): Promise<void> {
    await this.db.batch([
      { sql: `DELETE FROM reminders` },
      { sql: `DELETE FROM repayment_allocations` },
      { sql: `DELETE FROM repayments` },
      { sql: `DELETE FROM receivables` },
      { sql: `DELETE FROM transaction_audit_logs` },
      { sql: `DELETE FROM transaction_beneficiaries` },
      { sql: `DELETE FROM detected_payment_events` },
      { sql: `DELETE FROM transactions` },
      { sql: `DELETE FROM group_members` },
      { sql: `DELETE FROM people` },
      { sql: `DELETE FROM categories WHERE is_default = 0` },
    ]);
    await initializeDatabase(this.db);
  }
}
