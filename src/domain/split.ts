import { SplitMethod, SplitParticipantInput } from './types';

export interface ComputedSplitShare {
  key: string;
  beneficiaryType: SplitParticipantInput['beneficiaryType'];
  personId: string | null;
  groupId: string | null;
  label: string;
  allocatedAmountPaise: number;
  repayableAmountPaise: number;
}

export interface SplitComputationResult {
  shares: ComputedSplitShare[];
  totalAllocatedPaise: number;
  totalRepayablePaise: number;
  userOwnSharePaise: number;
  isValid: boolean;
  error: string | null;
}

/**
 * Equal split across participants using integer paise arithmetic.
 * Any remainder (totalPaise % count) is distributed 1 paisa each to the first `remainder` participants
 * so that sum(allocated) === totalPaise deterministically.
 */
export function computeEqualSplitShares(
  totalPaise: number,
  participants: SplitParticipantInput[],
): number[] {
  const safeTotal = Math.trunc(totalPaise);
  const count = participants.length;
  if (count === 0 || safeTotal <= 0) {
    return participants.map(() => 0);
  }
  const base = Math.floor(safeTotal / count);
  const remainder = safeTotal % count;
  return participants.map((_, index) => base + (index < remainder ? 1 : 0));
}

/**
 * Compute full split allocations AND keep user's own share distinct from repayable amounts.
 *
 * Rules:
 * - When payer is 'user' and expectRepayment is true:
 *   - Every 'person' share is repayable (owed to me).
 *   - 'user' share is personal (repayable = 0).
 *   - 'group' share is tracked as household/group allocation (repayable = 0 unless expanded to people).
 * - When payer is 'person' (someone else paid):
 *   - Only the 'user' beneficiary share is repayable (I owe the payer).
 *   - All other shares have repayable = 0 from the user's perspective.
 * - When expectRepayment is false (e.g. gift, household contribution, personal):
 *   - All shares have repayable = 0.
 */
export function computeSplit(params: {
  totalPaise: number;
  splitMethod: SplitMethod;
  payerType: 'user' | 'person';
  payerPersonId: string | null;
  expectRepayment: boolean;
  participants: SplitParticipantInput[];
}): SplitComputationResult {
  const { totalPaise, splitMethod, payerType, payerPersonId, expectRepayment, participants } =
    params;

  const safeTotal = Math.trunc(totalPaise);
  if (!Number.isSafeInteger(safeTotal) || safeTotal <= 0) {
    return {
      shares: [],
      totalAllocatedPaise: 0,
      totalRepayablePaise: 0,
      userOwnSharePaise: 0,
      isValid: false,
      error: 'Enter an amount greater than ₹0.',
    };
  }

  if (participants.length === 0) {
    return {
      shares: [],
      totalAllocatedPaise: 0,
      totalRepayablePaise: 0,
      userOwnSharePaise: 0,
      isValid: false,
      error: 'Select at least one beneficiary.',
    };
  }

  let allocatedList: number[] = [];
  if (splitMethod === 'none' || splitMethod === 'full') {
    allocatedList = participants.map((_, idx) => (idx === 0 ? safeTotal : 0));
  } else if (splitMethod === 'equal') {
    allocatedList = computeEqualSplitShares(safeTotal, participants);
  } else {
    // custom
    allocatedList = participants.map(p => Math.trunc(p.customAmountPaise ?? 0));
    if (allocatedList.some(v => v < 0)) {
      return {
        shares: [],
        totalAllocatedPaise: allocatedList.reduce((a, b) => a + b, 0),
        totalRepayablePaise: 0,
        userOwnSharePaise: 0,
        isValid: false,
        error: 'Share amounts cannot be negative.',
      };
    }
  }

  const effectiveParticipants =
    splitMethod === 'none' || splitMethod === 'full' ? [participants[0]] : participants;
  const effectiveAmounts =
    splitMethod === 'none' || splitMethod === 'full' ? [safeTotal] : allocatedList;

  const shares: ComputedSplitShare[] = effectiveParticipants.map((p, idx) => {
    const allocated = effectiveAmounts[idx];
    let repayable = 0;

    if (expectRepayment && allocated > 0) {
      if (payerType === 'user') {
        if (p.beneficiaryType === 'person' && p.personId) {
          repayable = allocated;
        }
      } else if (payerType === 'person' && payerPersonId) {
        if (p.beneficiaryType === 'user') {
          repayable = allocated;
        }
      }
    }

    return {
      key: p.key,
      beneficiaryType: p.beneficiaryType,
      personId: p.personId,
      groupId: p.groupId,
      label: p.label,
      allocatedAmountPaise: allocated,
      repayableAmountPaise: repayable,
    };
  });

  const totalAllocatedPaise = shares.reduce((sum, s) => sum + s.allocatedAmountPaise, 0);
  const totalRepayablePaise = shares.reduce((sum, s) => sum + s.repayableAmountPaise, 0);
  const userOwnSharePaise = shares
    .filter(s => s.beneficiaryType === 'user')
    .reduce((sum, s) => sum + s.allocatedAmountPaise, 0);

  if (totalAllocatedPaise !== safeTotal) {
    const diff = safeTotal - totalAllocatedPaise;
    return {
      shares,
      totalAllocatedPaise,
      totalRepayablePaise,
      userOwnSharePaise,
      isValid: false,
      error:
        diff > 0
          ? `Allocated shares are short by ₹${(diff / 100).toFixed(diff % 100 === 0 ? 0 : 2)}.`
          : `Allocated shares exceed total by ₹${(Math.abs(diff) / 100).toFixed(
              Math.abs(diff) % 100 === 0 ? 0 : 2,
            )}.`,
    };
  }

  return {
    shares,
    totalAllocatedPaise,
    totalRepayablePaise,
    userOwnSharePaise,
    isValid: true,
    error: null,
  };
}
