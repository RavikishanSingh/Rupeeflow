import {
  AnalysisPeriod,
  AnalysisSummary,
  AnalysisTrendPoint,
  CategorySpend,
  FriendSpendSummary,
  Receivable,
  Repayment,
  Transaction,
} from './types';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface PeriodWindow {
  start: Date | null;
  end: Date | null; // exclusive
  prevStart: Date | null;
  prevEnd: Date | null;
  label: string;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Monday-start week window for intuitive Indian weekly expense tracking.
 */
export function getPeriodWindow(period: AnalysisPeriod, anchor: Date): PeriodWindow {
  if (period === 'weekly') {
    const base = startOfDay(anchor);
    const day = base.getDay(); // 0=Sun..6=Sat
    const diffToMon = day === 0 ? -6 : 1 - day;
    const start = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diffToMon);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    const endInclusive = new Date(end.getTime() - 1);
    const prevStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7);
    const prevEnd = start;

    const startLabel = `${start.getDate()} ${SHORT_MONTHS[start.getMonth()]}`;
    const endLabel = `${endInclusive.getDate()} ${SHORT_MONTHS[endInclusive.getMonth()]}`;
    return {
      start,
      end,
      prevStart,
      prevEnd,
      label: `${startLabel} – ${endLabel}`,
    };
  }

  if (period === 'monthly') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1);
    const prevStart = new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1);
    const prevEnd = start;
    return {
      start,
      end,
      prevStart,
      prevEnd,
      label: `${FULL_MONTHS[start.getMonth()]} ${start.getFullYear()}`,
    };
  }

  if (period === 'yearly') {
    const start = new Date(anchor.getFullYear(), 0, 1);
    const end = new Date(anchor.getFullYear() + 1, 0, 1);
    const prevStart = new Date(anchor.getFullYear() - 1, 0, 1);
    const prevEnd = start;
    return {
      start,
      end,
      prevStart,
      prevEnd,
      label: String(start.getFullYear()),
    };
  }

  return {
    start: null,
    end: null,
    prevStart: null,
    prevEnd: null,
    label: 'All Time',
  };
}

export function shiftAnchorDate(period: AnalysisPeriod, anchor: Date, delta: number): Date {
  if (period === 'weekly') {
    return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + delta * 7);
  }
  if (period === 'monthly') {
    return new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1);
  }
  if (period === 'yearly') {
    return new Date(anchor.getFullYear() + delta, 0, 1);
  }
  return anchor;
}

function inWindow(iso: string, start: Date | null, end: Date | null): boolean {
  if (!start || !end) {
    return true;
  }
  const ms = new Date(iso).getTime();
  return !Number.isNaN(ms) && ms >= start.getTime() && ms < end.getTime();
}

function classifyTransaction(tx: Transaction): {
  personalPaise: number;
  homeFamilyPaise: number;
  friendPaise: number;
} {
  const bens = tx.beneficiaries ?? [];
  if (bens.length === 0) {
    return { personalPaise: tx.amountPaise, homeFamilyPaise: 0, friendPaise: 0 };
  }

  let personalPaise = 0;
  let homeFamilyPaise = 0;
  let friendPaise = 0;
  for (const b of bens) {
    if (b.beneficiaryType === 'user') {
      personalPaise += b.allocatedAmountPaise;
    } else if (b.beneficiaryType === 'group') {
      homeFamilyPaise += b.allocatedAmountPaise;
    } else {
      if (b.repayableAmountPaise > 0) {
        friendPaise += b.allocatedAmountPaise;
      } else {
        homeFamilyPaise += b.allocatedAmountPaise;
      }
    }
  }
  return { personalPaise, homeFamilyPaise, friendPaise };
}

/**
 * Pure integer-paise analysis builder for Weekly, Monthly, Yearly, and All-Time views.
 */
export function buildAnalysisSummary(params: {
  period: AnalysisPeriod;
  anchorDate: Date;
  transactions: Transaction[];
  receivables: Receivable[];
  repayments: Repayment[];
}): AnalysisSummary {
  const { period, anchorDate, transactions, receivables, repayments } = params;
  const win = getPeriodWindow(period, anchorDate);

  const confirmed = transactions.filter(
    t =>
      t.detectionStatus !== 'dismissed' &&
      t.detectionStatus !== 'detected_draft' &&
      t.payerType === 'user',
  );

  const periodExpenses = confirmed.filter(
    t => t.direction === 'expense' && inWindow(t.transactionAt, win.start, win.end),
  );
  const periodRefunds = confirmed
    .filter(t => t.direction === 'refund' && inWindow(t.transactionAt, win.start, win.end))
    .reduce((sum, t) => sum + t.amountPaise, 0);
  const totalReceivedPaise = confirmed
    .filter(t => t.direction === 'income' && inWindow(t.transactionAt, win.start, win.end))
    .reduce((sum, t) => sum + t.amountPaise, 0);

  let grossSpentPaise = 0;
  let personalSpentPaise = 0;
  let homeFamilySpentPaise = 0;
  let friendPaidPaise = 0;

  const catMap = new Map<string, CategorySpend>();
  const friendMap = new Map<string, FriendSpendSummary>();

  for (const tx of periodExpenses) {
    grossSpentPaise += tx.amountPaise;
    const split = classifyTransaction(tx);
    personalSpentPaise += split.personalPaise;
    homeFamilySpentPaise += split.homeFamilyPaise;
    friendPaidPaise += split.friendPaise;

    const cKey = tx.categoryId ?? 'cat-other';
    const cat = catMap.get(cKey) ?? {
      categoryId: cKey,
      categoryName: tx.categoryName ?? 'Other',
      categoryIcon: tx.categoryIcon ?? 'tag',
      categoryColor: tx.categoryColor ?? '#6B7280',
      totalSpentPaise: 0,
      personalSharePaise: 0,
      sharedSharePaise: 0,
      transactionCount: 0,
    };
    cat.totalSpentPaise += tx.amountPaise;
    cat.personalSharePaise += split.personalPaise + split.homeFamilyPaise;
    cat.sharedSharePaise += split.friendPaise;
    cat.transactionCount += 1;
    catMap.set(cKey, cat);

    for (const b of tx.beneficiaries ?? []) {
      if (b.beneficiaryType === 'person' && b.beneficiaryPersonId) {
        const fid = b.beneficiaryPersonId;
        const entry = friendMap.get(fid) ?? {
          personId: fid,
          personName: b.beneficiaryName ?? 'Friend',
          totalPaidPaise: 0,
          pendingPaise: 0,
          txCount: 0,
        };
        entry.totalPaidPaise += b.allocatedAmountPaise;
        entry.txCount += 1;
        friendMap.set(fid, entry);
      }
    }
  }

  for (const r of receivables) {
    if (r.direction === 'owed_to_me' && r.outstandingAmountPaise > 0) {
      const entry = friendMap.get(r.personId);
      if (entry) {
        entry.pendingPaise += r.outstandingAmountPaise;
      }
    }
  }

  const totalSpentPaise = Math.max(0, grossSpentPaise - periodRefunds);
  const transactionCount = periodExpenses.length;
  const averageTransactionPaise =
    transactionCount > 0 ? Math.floor(totalSpentPaise / transactionCount) : 0;

  let previousPeriodSpentPaise: number | null = null;
  if (win.prevStart && win.prevEnd) {
    const prevExp = confirmed
      .filter(t => t.direction === 'expense' && inWindow(t.transactionAt, win.prevStart, win.prevEnd))
      .reduce((sum, t) => sum + t.amountPaise, 0);
    const prevRef = confirmed
      .filter(t => t.direction === 'refund' && inWindow(t.transactionAt, win.prevStart, win.prevEnd))
      .reduce((sum, t) => sum + t.amountPaise, 0);
    previousPeriodSpentPaise = Math.max(0, prevExp - prevRef);
  }

  const collectedInPeriodPaise = repayments
    .filter(rep => rep.direction === 'received' && inWindow(rep.receivedAt, win.start, win.end))
    .reduce((sum, rep) => sum + rep.amountPaise, 0);

  const totalStillPendingPaise = receivables
    .filter(r => r.direction === 'owed_to_me' && r.outstandingAmountPaise > 0)
    .reduce((sum, r) => sum + r.outstandingAmountPaise, 0);

  const trend = buildTrendPoints(period, win, periodExpenses);

  const categoryBreakdown = Array.from(catMap.values()).sort(
    (a, b) => b.totalSpentPaise - a.totalSpentPaise,
  );
  const friendBreakdown = Array.from(friendMap.values()).sort(
    (a, b) => b.totalPaidPaise - a.totalPaidPaise,
  );

  return {
    period,
    rangeLabel: win.label,
    startIso: win.start ? win.start.toISOString() : null,
    endIso: win.end ? win.end.toISOString() : null,
    totalSpentPaise,
    personalSpentPaise,
    homeFamilySpentPaise,
    friendPaidPaise,
    collectedInPeriodPaise,
    totalReceivedPaise,
    totalStillPendingPaise,
    previousPeriodSpentPaise,
    transactionCount,
    averageTransactionPaise,
    topCategory: categoryBreakdown[0] ?? null,
    categoryBreakdown,
    friendBreakdown,
    trend,
  };
}

function addTxToBucket(point: AnalysisTrendPoint, tx: Transaction) {
  const split = classifyTransaction(tx);
  point.totalSpentPaise += tx.amountPaise;
  point.personalSharePaise += split.personalPaise + split.homeFamilyPaise;
  point.friendSharePaise += split.friendPaise;
}

function buildTrendPoints(
  period: AnalysisPeriod,
  win: PeriodWindow,
  expenses: Transaction[],
): AnalysisTrendPoint[] {
  if (period === 'weekly' && win.start) {
    const points: AnalysisTrendPoint[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(win.start.getFullYear(), win.start.getMonth(), win.start.getDate() + i);
      points.push({
        key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
        label: SHORT_DAYS[d.getDay()],
        totalSpentPaise: 0,
        personalSharePaise: 0,
        friendSharePaise: 0,
      });
    }
    for (const tx of expenses) {
      const d = new Date(tx.transactionAt);
      const dayIdx = Math.floor(
        (startOfDay(d).getTime() - win.start.getTime()) / 86400000,
      );
      if (dayIdx >= 0 && dayIdx < 7) {
        addTxToBucket(points[dayIdx], tx);
      }
    }
    return points;
  }

  if (period === 'monthly' && win.start && win.end) {
    const daysInMonth = Math.round((win.end.getTime() - win.start.getTime()) / 86400000);
    const numWeeks = Math.ceil(daysInMonth / 7);
    const points: AnalysisTrendPoint[] = Array.from({ length: numWeeks }, (_, idx) => ({
      key: `wk-${idx + 1}`,
      label: `Wk ${idx + 1}`,
      totalSpentPaise: 0,
      personalSharePaise: 0,
      friendSharePaise: 0,
    }));
    for (const tx of expenses) {
      const d = new Date(tx.transactionAt);
      const wkIdx = Math.min(numWeeks - 1, Math.floor((d.getDate() - 1) / 7));
      if (wkIdx >= 0) {
        addTxToBucket(points[wkIdx], tx);
      }
    }
    return points;
  }

  if (period === 'yearly') {
    const points: AnalysisTrendPoint[] = SHORT_MONTHS.map((label, idx) => ({
      key: `m-${idx}`,
      label: label[0],
      totalSpentPaise: 0,
      personalSharePaise: 0,
      friendSharePaise: 0,
    }));
    for (const tx of expenses) {
      const mIdx = new Date(tx.transactionAt).getMonth();
      if (mIdx >= 0 && mIdx < 12) {
        addTxToBucket(points[mIdx], tx);
      }
    }
    return points;
  }

  // All Time: group by YYYY-MM (if <= 12 distinct months) or by YYYY
  const monthKeys = new Set<string>();
  const yearKeys = new Set<string>();
  for (const tx of expenses) {
    const d = new Date(tx.transactionAt);
    if (!Number.isNaN(d.getTime())) {
      monthKeys.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      yearKeys.add(String(d.getFullYear()));
    }
  }
  const map = new Map<string, AnalysisTrendPoint>();
  const groupByMonth = monthKeys.size <= 12;
  for (const tx of expenses) {
    const d = new Date(tx.transactionAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = groupByMonth
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      : String(d.getFullYear());
    const label = groupByMonth ? SHORT_MONTHS[d.getMonth()] : String(d.getFullYear());
    const pt = map.get(key) ?? {
      key,
      label,
      totalSpentPaise: 0,
      personalSharePaise: 0,
      friendSharePaise: 0,
    };
    addTxToBucket(pt, tx);
    map.set(key, pt);
  }
  return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
}
