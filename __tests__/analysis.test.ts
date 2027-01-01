import {
  buildAnalysisSummary,
  getPeriodWindow,
  shiftAnchorDate,
} from '../src/domain/analysis';
import { Receivable, Repayment, Transaction } from '../src/domain/types';

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: overrides.id ?? 'tx-1',
    ownerUserId: 'u1',
    amountPaise: 50000,
    currency: 'INR',
    direction: 'expense',
    categoryId: 'cat-food',
    categoryName: 'Food & dining',
    categoryIcon: 'utensils',
    categoryColor: '#D97706',
    purpose: 'Dinner',
    payerType: 'user',
    payerPersonId: null,
    paymentMethod: 'UPI',
    sourceApp: 'GPay',
    merchant: null,
    transactionAt: '2026-12-30T12:00:00.000Z',
    note: null,
    externalReference: null,
    detectionStatus: 'confirmed',
    splitMethod: 'full',
    idempotencyKey: null,
    linkedTransactionId: null,
    createdAt: '2026-12-30T12:00:00.000Z',
    updatedAt: '2026-12-30T12:00:00.000Z',
    deletedAt: null,
    beneficiaries: [
      {
        id: 'b1',
        transactionId: overrides.id ?? 'tx-1',
        beneficiaryType: 'user',
        beneficiaryPersonId: null,
        beneficiaryGroupId: null,
        beneficiaryName: 'Me',
        allocatedAmountPaise: overrides.amountPaise ?? 50000,
        repayableAmountPaise: 0,
        createdAt: '2026-12-30T12:00:00.000Z',
      },
    ],
    repayableTotalPaise: 0,
    ...overrides,
  };
}

describe('weekly, monthly, yearly, and all-time analysis', () => {
  const anchor = new Date(2026, 11, 31, 12, 0, 0); // Thu 31 Dec 2026

  const txs: Transaction[] = [
    // This week (Mon 28 Dec 2026 – Sun 3 Jan 2027)
    makeTx({ id: 't1', amountPaise: 30000, transactionAt: new Date(2026, 11, 29, 10, 0).toISOString() }),
    makeTx({
      id: 't2',
      amountPaise: 70000,
      transactionAt: new Date(2026, 11, 30, 18, 0).toISOString(),
      beneficiaries: [
        {
          id: 'b2',
          transactionId: 't2',
          beneficiaryType: 'person',
          beneficiaryPersonId: 'aarav',
          beneficiaryGroupId: null,
          beneficiaryName: 'Aarav',
          allocatedAmountPaise: 70000,
          repayableAmountPaise: 70000,
          createdAt: '2026-12-30T18:00:00.000Z',
        },
      ],
      repayableTotalPaise: 70000,
    }),
    // Earlier in December 2026 (home)
    makeTx({
      id: 't3',
      amountPaise: 200000,
      categoryId: 'cat-groceries',
      categoryName: 'Groceries',
      transactionAt: new Date(2026, 11, 10, 11, 0).toISOString(),
      beneficiaries: [
        {
          id: 'b3',
          transactionId: 't3',
          beneficiaryType: 'group',
          beneficiaryPersonId: null,
          beneficiaryGroupId: 'grp-home',
          beneficiaryName: 'Home',
          allocatedAmountPaise: 200000,
          repayableAmountPaise: 0,
          createdAt: '2026-12-10T11:00:00.000Z',
        },
      ],
    }),
    // November 2026 (previous month)
    makeTx({
      id: 't4',
      amountPaise: 150000,
      transactionAt: new Date(2026, 10, 15, 11, 0).toISOString(),
    }),
    // 2025 (previous year)
    makeTx({
      id: 't5',
      amountPaise: 400000,
      transactionAt: new Date(2025, 5, 20, 11, 0).toISOString(),
    }),
    // Draft (must be excluded)
    makeTx({
      id: 't6',
      amountPaise: 99900,
      detectionStatus: 'detected_draft',
      transactionAt: new Date(2026, 11, 31, 9, 0).toISOString(),
    }),
    // Received money / income (must be excluded from spent, included in totalReceivedPaise)
    makeTx({
      id: 't7',
      amountPaise: 250000,
      direction: 'income',
      purpose: 'Received for me',
      transactionAt: new Date(2026, 11, 31, 10, 0).toISOString(),
    }),
  ];

  const recs: Receivable[] = [
    {
      id: 'r1',
      ownerUserId: 'u1',
      transactionId: 't2',
      personId: 'aarav',
      personName: 'Aarav',
      direction: 'owed_to_me',
      originalAmountPaise: 70000,
      outstandingAmountPaise: 40000,
      dueDate: null,
      status: 'partially_repaid',
      createdAt: '2026-12-30T18:00:00.000Z',
      updatedAt: '2026-12-31T08:00:00.000Z',
    },
  ];

  const reps: Repayment[] = [
    {
      id: 'rep1',
      ownerUserId: 'u1',
      personId: 'aarav',
      personName: 'Aarav',
      direction: 'received',
      amountPaise: 30000,
      receivedAt: new Date(2026, 11, 31, 8, 0).toISOString(),
      paymentMethod: 'UPI',
      note: null,
      createdAt: new Date(2026, 11, 31, 8, 0).toISOString(),
    },
  ];

  test('computes weekly Monday-Sunday summary and 7 daily bars', () => {
    const res = buildAnalysisSummary({
      period: 'weekly',
      anchorDate: anchor,
      transactions: txs,
      receivables: recs,
      repayments: reps,
    });
    expect(res.totalSpentPaise).toBe(100000);
    expect(res.totalReceivedPaise).toBe(250000);
    expect(res.personalSpentPaise).toBe(30000);
    expect(res.friendPaidPaise).toBe(70000);
    expect(res.collectedInPeriodPaise).toBe(30000);
    expect(res.trend.length).toBe(7);
    expect(res.trend[0].label).toBe('Mon');
    expect(res.friendBreakdown[0].pendingPaise).toBe(40000);
  });

  test('computes monthly summary with previous-month comparison and weekly buckets', () => {
    const res = buildAnalysisSummary({
      period: 'monthly',
      anchorDate: anchor,
      transactions: txs,
      receivables: recs,
      repayments: reps,
    });
    expect(res.totalSpentPaise).toBe(300000);
    expect(res.homeFamilySpentPaise).toBe(200000);
    expect(res.previousPeriodSpentPaise).toBe(150000);
    expect(res.trend.length).toBe(5);
    expect(res.topCategory?.categoryId).toBe('cat-groceries');
  });

  test('computes yearly summary across 12 months and previous year', () => {
    const res = buildAnalysisSummary({
      period: 'yearly',
      anchorDate: anchor,
      transactions: txs,
      receivables: recs,
      repayments: reps,
    });
    expect(res.totalSpentPaise).toBe(450000);
    expect(res.previousPeriodSpentPaise).toBe(400000);
    expect(res.trend.length).toBe(12);
  });

  test('computes all-time summary excluding drafts', () => {
    const res = buildAnalysisSummary({
      period: 'all',
      anchorDate: anchor,
      transactions: txs,
      receivables: recs,
      repayments: reps,
    });
    expect(res.totalSpentPaise).toBe(850000);
    expect(res.previousPeriodSpentPaise).toBeNull();
    expect(res.transactionCount).toBe(5);
  });

  test('shifts period anchors cleanly', () => {
    const prevWeek = shiftAnchorDate('weekly', anchor, -1);
    expect(getPeriodWindow('weekly', prevWeek).label).toContain('21 Dec');
    const prevYear = shiftAnchorDate('yearly', anchor, -1);
    expect(getPeriodWindow('yearly', prevYear).label).toBe('2025');
  });
});
