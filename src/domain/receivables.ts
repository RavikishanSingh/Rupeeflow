import { Receivable, ReceivableStatus } from './types';

export function deriveReceivableStatus(params: {
  originalAmountPaise: number;
  outstandingAmountPaise: number;
  dueDate?: string | null;
  nowIso?: string;
  currentStatus?: ReceivableStatus;
}): ReceivableStatus {
  const { originalAmountPaise, outstandingAmountPaise, dueDate, nowIso, currentStatus } = params;

  if (currentStatus === 'reversed') {
    return 'reversed';
  }
  if (outstandingAmountPaise <= 0) {
    return 'repaid';
  }
  if (dueDate) {
    const due = new Date(dueDate).getTime();
    const now = nowIso ? new Date(nowIso).getTime() : Date.now();
    if (!Number.isNaN(due) && due < now) {
      return 'overdue';
    }
  }
  if (outstandingAmountPaise < originalAmountPaise) {
    return 'partially_repaid';
  }
  return 'pending';
}

export interface AllocationPlanItem {
  receivableId: string;
  amountPaise: number;
  newOutstandingPaise: number;
  newStatus: ReceivableStatus;
}

export interface AllocationPlanResult {
  items: AllocationPlanItem[];
  totalAllocatedPaise: number;
  isValid: boolean;
  error: string | null;
}

/**
 * Allocate a repayment amount strictly across open receivables (oldest first).
 * Never permits overpayment beyond the sum of selected outstanding amounts.
 */
export function planRepaymentAllocations(params: {
  receivables: Receivable[];
  amountPaise: number;
  selectedReceivableIds?: string[];
  nowIso?: string;
}): AllocationPlanResult {
  const { receivables, amountPaise, selectedReceivableIds, nowIso } = params;
  const safeAmount = Math.trunc(amountPaise);
  if (!Number.isSafeInteger(safeAmount) || safeAmount <= 0) {
    return {
      items: [],
      totalAllocatedPaise: 0,
      isValid: false,
      error: 'Enter a repayment amount greater than ₹0.',
    };
  }

  const eligible = receivables
    .filter(
      r =>
        r.outstandingAmountPaise > 0 &&
        r.status !== 'reversed' &&
        (!selectedReceivableIds ||
          selectedReceivableIds.length === 0 ||
          selectedReceivableIds.includes(r.id)),
    )
    .sort((a, b) => {
      const ta = new Date(a.transactionAt ?? a.createdAt).getTime();
      const tb = new Date(b.transactionAt ?? b.createdAt).getTime();
      return ta - tb;
    });

  const maxOutstanding = eligible.reduce((sum, r) => sum + r.outstandingAmountPaise, 0);
  if (eligible.length === 0 || maxOutstanding === 0) {
    return {
      items: [],
      totalAllocatedPaise: 0,
      isValid: false,
      error: 'No outstanding balance selected.',
    };
  }

  if (safeAmount > maxOutstanding) {
    const extra = safeAmount - maxOutstanding;
    return {
      items: [],
      totalAllocatedPaise: 0,
      isValid: false,
      error: `Amount exceeds selected outstanding balance by ₹${(extra / 100).toFixed(
        extra % 100 === 0 ? 0 : 2,
      )}.`,
    };
  }

  let remaining = safeAmount;
  const items: AllocationPlanItem[] = [];
  for (const r of eligible) {
    if (remaining <= 0) {
      break;
    }
    const applied = Math.min(remaining, r.outstandingAmountPaise);
    const newOutstandingPaise = r.outstandingAmountPaise - applied;
    items.push({
      receivableId: r.id,
      amountPaise: applied,
      newOutstandingPaise,
      newStatus: deriveReceivableStatus({
        originalAmountPaise: r.originalAmountPaise,
        outstandingAmountPaise: newOutstandingPaise,
        dueDate: r.dueDate,
        nowIso,
      }),
    });
    remaining -= applied;
  }

  return {
    items,
    totalAllocatedPaise: safeAmount - remaining,
    isValid: true,
    error: null,
  };
}

export function computeAgingBucket(
  createdAtIso: string,
  nowIso?: string,
): '0-7d' | '8-30d' | '31+d' {
  const created = new Date(createdAtIso).getTime();
  const now = nowIso ? new Date(nowIso).getTime() : Date.now();
  const days = Math.max(0, Math.floor((now - created) / 86400000));
  if (days <= 7) {
    return '0-7d';
  }
  if (days <= 30) {
    return '8-30d';
  }
  return '31+d';
}

export function buildPoliteReminderMessage(params: {
  personName: string;
  outstandingPaise: number;
  purpose?: string;
}): string {
  const rupees = Math.floor(params.outstandingPaise / 100);
  const rem = params.outstandingPaise % 100;
  const formatted = rem === 0 ? `₹${rupees}` : `₹${rupees}.${String(rem).padStart(2, '0')}`;
  if (params.purpose) {
    return `Hi ${params.personName}, gentle reminder about ${formatted} for ${params.purpose} when you get a chance. No rush!`;
  }
  return `Hi ${params.personName}, gentle reminder about the pending ${formatted} when you get a chance. No rush!`;
}
