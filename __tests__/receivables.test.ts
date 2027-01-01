import {
  buildPoliteReminderMessage,
  computeAgingBucket,
  deriveReceivableStatus,
  planRepaymentAllocations,
} from '../src/domain/receivables';
import { Receivable } from '../src/domain/types';

function makeRec(overrides: Partial<Receivable>): Receivable {
  return {
    id: overrides.id ?? 'r1',
    ownerUserId: 'u1',
    transactionId: overrides.transactionId ?? 't1',
    personId: overrides.personId ?? 'aarav',
    direction: 'owed_to_me',
    originalAmountPaise: 70000,
    outstandingAmountPaise: 70000,
    dueDate: null,
    status: 'pending',
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

describe('receivable statuses and repayment allocations', () => {
  test('PRD partial + full repayment flow on ₹700 receivable', () => {
    const r = makeRec({ id: 'r-aarav', originalAmountPaise: 70000, outstandingAmountPaise: 70000 });

    const partial = planRepaymentAllocations({
      receivables: [r],
      amountPaise: 30000,
    });
    expect(partial.isValid).toBe(true);
    expect(partial.items).toEqual([
      {
        receivableId: 'r-aarav',
        amountPaise: 30000,
        newOutstandingPaise: 40000,
        newStatus: 'partially_repaid',
      },
    ]);

    const afterPartial = makeRec({
      ...r,
      outstandingAmountPaise: 40000,
      status: 'partially_repaid',
    });
    const final = planRepaymentAllocations({
      receivables: [afterPartial],
      amountPaise: 40000,
    });
    expect(final.isValid).toBe(true);
    expect(final.items[0].newOutstandingPaise).toBe(0);
    expect(final.items[0].newStatus).toBe('repaid');
  });

  test('blocks overpayment beyond selected outstanding balance', () => {
    const r = makeRec({ originalAmountPaise: 50000, outstandingAmountPaise: 50000 });
    const res = planRepaymentAllocations({ receivables: [r], amountPaise: 60000 });
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('exceeds');
  });

  test('allocates oldest receivable first across multiple items', () => {
    const older = makeRec({
      id: 'older',
      transactionAt: '2026-12-01T10:00:00.000Z',
      originalAmountPaise: 40000,
      outstandingAmountPaise: 40000,
    });
    const newer = makeRec({
      id: 'newer',
      transactionAt: '2026-12-25T10:00:00.000Z',
      originalAmountPaise: 60000,
      outstandingAmountPaise: 60000,
    });
    const plan = planRepaymentAllocations({
      receivables: [newer, older],
      amountPaise: 55000,
    });
    expect(plan.isValid).toBe(true);
    expect(plan.items).toEqual([
      {
        receivableId: 'older',
        amountPaise: 40000,
        newOutstandingPaise: 0,
        newStatus: 'repaid',
      },
      {
        receivableId: 'newer',
        amountPaise: 15000,
        newOutstandingPaise: 45000,
        newStatus: 'partially_repaid',
      },
    ]);
  });

  test('derives overdue and aging buckets accurately', () => {
    expect(
      deriveReceivableStatus({
        originalAmountPaise: 50000,
        outstandingAmountPaise: 50000,
        dueDate: '2026-12-10T00:00:00.000Z',
        nowIso: '2026-12-20T00:00:00.000Z',
      }),
    ).toBe('overdue');

    expect(computeAgingBucket('2026-12-25T00:00:00.000Z', '2026-12-31T00:00:00.000Z')).toBe('0-7d');
    expect(computeAgingBucket('2026-12-10T00:00:00.000Z', '2026-12-31T00:00:00.000Z')).toBe('8-30d');
    expect(computeAgingBucket('2026-11-01T00:00:00.000Z', '2026-12-31T00:00:00.000Z')).toBe('31+d');
  });

  test('builds polite non-automatic reminder text', () => {
    expect(
      buildPoliteReminderMessage({
        personName: 'Aarav',
        outstandingPaise: 40000,
        purpose: 'Dinner',
      }),
    ).toContain('Aarav');
    expect(
      buildPoliteReminderMessage({
        personName: 'Aarav',
        outstandingPaise: 40050,
      }),
    ).toContain('₹400.50');
  });
});
