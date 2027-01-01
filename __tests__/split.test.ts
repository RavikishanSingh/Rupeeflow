import { computeEqualSplitShares, computeSplit } from '../src/domain/split';
import { SplitParticipantInput } from '../src/domain/types';

const pUser: SplitParticipantInput = {
  key: 'user',
  beneficiaryType: 'user',
  personId: null,
  groupId: null,
  label: 'Me',
};

const pAarav: SplitParticipantInput = {
  key: 'person:aarav',
  beneficiaryType: 'person',
  personId: 'aarav',
  groupId: null,
  label: 'Aarav',
};

const pRiya: SplitParticipantInput = {
  key: 'person:riya',
  beneficiaryType: 'person',
  personId: 'riya',
  groupId: null,
  label: 'Riya',
};

describe('paise-exact split calculations', () => {
  test('distributes leftover paise deterministically for equal splits', () => {
    // ₹100.00 (10000 paise) across 3 people => 3334, 3333, 3333 (sum === 10000)
    const shares = computeEqualSplitShares(10000, [pAarav, pRiya, pUser]);
    expect(shares).toEqual([3334, 3333, 3333]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(10000);

    // ₹1.01 (101 paise) across 3 => 34, 34, 33
    expect(computeEqualSplitShares(101, [pAarav, pRiya, pUser])).toEqual([34, 34, 33]);
  });

  test('PRD dinner example: ₹1,500 custom split (Aarav ₹700, Riya ₹500, Me ₹300)', () => {
    const result = computeSplit({
      totalPaise: 150000,
      splitMethod: 'custom',
      payerType: 'user',
      payerPersonId: null,
      expectRepayment: true,
      participants: [
        { ...pAarav, customAmountPaise: 70000 },
        { ...pRiya, customAmountPaise: 50000 },
        { ...pUser, customAmountPaise: 30000 },
      ],
    });
    expect(result.isValid).toBe(true);
    expect(result.totalAllocatedPaise).toBe(150000);
    expect(result.totalRepayablePaise).toBe(120000);
    expect(result.userOwnSharePaise).toBe(30000);
    expect(result.shares.find(s => s.personId === 'aarav')?.repayableAmountPaise).toBe(70000);
    expect(result.shares.find(s => s.personId === 'riya')?.repayableAmountPaise).toBe(50000);
    expect(result.shares.find(s => s.beneficiaryType === 'user')?.repayableAmountPaise).toBe(0);
  });

  test('rejects custom split that does not sum to exact total', () => {
    const shortRes = computeSplit({
      totalPaise: 150000,
      splitMethod: 'custom',
      payerType: 'user',
      payerPersonId: null,
      expectRepayment: true,
      participants: [
        { ...pAarav, customAmountPaise: 70000 },
        { ...pRiya, customAmountPaise: 50000 },
      ],
    });
    expect(shortRes.isValid).toBe(false);
    expect(shortRes.error).toContain('short');

    const overRes = computeSplit({
      totalPaise: 100000,
      splitMethod: 'custom',
      payerType: 'user',
      payerPersonId: null,
      expectRepayment: true,
      participants: [
        { ...pAarav, customAmountPaise: 60000 },
        { ...pRiya, customAmountPaise: 50000 },
      ],
    });
    expect(overRes.isValid).toBe(false);
    expect(overRes.error).toContain('exceed');
  });

  test('non-repayable gift/family full assignment has zero repayable amount', () => {
    const res = computeSplit({
      totalPaise: 68000,
      splitMethod: 'full',
      payerType: 'user',
      payerPersonId: null,
      expectRepayment: false,
      participants: [pAarav],
    });
    expect(res.isValid).toBe(true);
    expect(res.totalRepayablePaise).toBe(0);
  });

  test('when someone else paid, only user share is marked repayable (I owe)', () => {
    const res = computeSplit({
      totalPaise: 90000,
      splitMethod: 'equal',
      payerType: 'person',
      payerPersonId: 'riya',
      expectRepayment: true,
      participants: [pUser, pRiya],
    });
    expect(res.isValid).toBe(true);
    expect(res.totalRepayablePaise).toBe(45000);
    expect(res.shares.find(s => s.beneficiaryType === 'user')?.repayableAmountPaise).toBe(45000);
    expect(res.shares.find(s => s.personId === 'riya')?.repayableAmountPaise).toBe(0);
  });
});
