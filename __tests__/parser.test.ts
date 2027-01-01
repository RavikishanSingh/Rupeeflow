import { parsePaymentNotification } from '../src/domain/parser';
import { buildReceivablesCsv, buildTransactionsCsv } from '../src/domain/csv';
import { Receivable, Repayment, Transaction } from '../src/domain/types';

const GPAY_PKG = 'com.google.android.apps.nbu.paisa.user';
const BHIM_PKG = 'in.org.npci.upiapp';

describe('payment notification parser & CSV export', () => {
  test('parses outgoing Google Pay payment with merchant and UPI ref', () => {
    const parsed = parsePaymentNotification({
      packageName: GPAY_PKG,
      title: 'Paid ₹1,500 to Spice Route',
      text: 'UPI payment successful. Ref no 421988123456',
      eventAtMs: 1700000000000,
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.sourceApp).toBe('GPay');
    expect(parsed?.amountPaise).toBe(150000);
    expect(parsed?.merchant).toBe('Spice Route');
    expect(parsed?.externalReference).toBe('421988123456');
    expect(parsed?.fingerprint).toBe('ref:421988123456');
  });

  test('parses real Indian bank SMS debit formats (SBI bare amount, HDFC, ICICI, Axis)', () => {
    // SBI UPI SMS (no Rs/₹ before 250.00!)
    const sbi = parsePaymentNotification({
      packageName: 'com.google.android.apps.messaging',
      title: 'VM-SBIUPI-S',
      text: 'Dear UPI user A/C X1234 debited by 250.00 on date 31Dec26 trf to RAHUL SHARMA Refno 601234567890. If not u call 1800111109',
      eventAtMs: 1700000000000,
      allowUnknownSource: true,
    });
    expect(sbi?.amountPaise).toBe(25000);
    expect(sbi?.merchant).toBe('RAHUL SHARMA');
    expect(sbi?.externalReference).toBe('601234567890');

    // HDFC SMS
    const hdfc = parsePaymentNotification({
      packageName: 'com.google.android.apps.messaging',
      title: 'AD-HDFCBK',
      text: 'Sent Rs.500.00 from HDFC Bank A/C *4321 to Zomato on 31-12-26. Ref 556677889900',
      eventAtMs: 1700000000000,
      allowUnknownSource: true,
    });
    expect(hdfc?.amountPaise).toBe(50000);
    expect(hdfc?.merchant).toBe('Zomato');
    expect(hdfc?.externalReference).toBe('556677889900');

    // ICICI / Axis UPI narration
    const icici = parsePaymentNotification({
      packageName: 'com.samsung.android.messaging',
      title: 'ICICIB',
      text: 'Acct XX987 debited with Rs 120.50 on 31-Dec-26. Info: UPI/DR/112233445566/CHAI POINT.',
      eventAtMs: 1700000000000,
      allowUnknownSource: true,
    });
    expect(icici?.amountPaise).toBe(12050);
    expect(icici?.externalReference).toBe('112233445566');

    // Cross-app dedup: same ref in GPay alert and Bank SMS produces identical fingerprint
    const gpay = parsePaymentNotification({
      packageName: GPAY_PKG,
      title: 'Paid ₹500 to Zomato',
      text: 'UPI Ref 556677889900',
      eventAtMs: 1700000000000,
    });
    expect(gpay?.fingerprint).toBe(hdfc?.fingerprint);
  });

  test('parses outgoing BHIM payment with decimals', () => {
    const parsed = parsePaymentNotification({
      packageName: BHIM_PKG,
      title: 'BHIM Payment Successful',
      text: 'You paid Rs. 420.50 to Fresh Mart. UTR 991122334455',
      eventAtMs: 1700000000000,
    });
    expect(parsed?.sourceApp).toBe('BHIM');
    expect(parsed?.amountPaise).toBe(42050);
    expect(parsed?.merchant).toBe('Fresh Mart');
    expect(parsed?.externalReference).toBe('991122334455');
  });

  test('parses received payments as income with sender extracted and keeps outgoing debited-credited as expense', () => {
    const gpayRec = parsePaymentNotification({
      packageName: GPAY_PKG,
      title: 'Received ₹500 from Aarav',
      text: 'Credited via UPI',
      eventAtMs: 1700000000000,
    });
    expect(gpayRec?.direction).toBe('income');
    expect(gpayRec?.amountPaise).toBe(50000);
    expect(gpayRec?.merchant).toBe('Aarav');

    const paidYou = parsePaymentNotification({
      packageName: GPAY_PKG,
      title: 'Google Pay',
      text: 'Rahul paid you ₹750.50',
      eventAtMs: 1700000000000,
    });
    expect(paidYou?.direction).toBe('income');
    expect(paidYou?.amountPaise).toBe(75050);
    expect(paidYou?.merchant).toBe('Rahul');

    const sbiCredit = parsePaymentNotification({
      packageName: 'com.google.android.apps.messaging',
      title: 'VM-SBIUPI-S',
      text: 'Dear UPI user A/C X1234 credited by 1500.00 on date 01Jan27 trf from MOM Refno 701234567890.',
      eventAtMs: 1700000000000,
      allowUnknownSource: true,
    });
    expect(sbiCredit?.direction).toBe('income');
    expect(sbiCredit?.amountPaise).toBe(150000);
    expect(sbiCredit?.merchant).toBe('MOM');
    expect(sbiCredit?.externalReference).toBe('701234567890');

    // Outgoing bank SMS phrasing containing both "debited" and "credited to RAHUL" must stay expense!
    const debitWithCreditedTo = parsePaymentNotification({
      packageName: 'com.google.android.apps.messaging',
      title: 'AD-HDFCBK',
      text: 'Your A/C X1234 is debited by Rs.500 and credited to RAHUL SHARMA. Ref 801234567890',
      eventAtMs: 1700000000000,
      allowUnknownSource: true,
    });
    expect(debitWithCreditedTo?.direction).toBe('expense');
    expect(debitWithCreditedTo?.amountPaise).toBe(50000);
    expect(debitWithCreditedTo?.merchant).toBe('RAHUL SHARMA');
  });

  test('ignores cashback, rewards, OTPs, failed alerts, collect requests, and credit limit alerts', () => {
    const base = { packageName: GPAY_PKG, eventAtMs: 1700000000000 };
    expect(parsePaymentNotification({ ...base, title: 'You got a scratch card!', text: 'Paid ₹10 cashback offer' })).toBeNull();
    expect(parsePaymentNotification({ ...base, title: 'Cashback ₹15', text: '₹15 cashback credited to your account' })).toBeNull();
    expect(parsePaymentNotification({ ...base, title: 'Payment failed', text: 'Paid ₹250 declined' })).toBeNull();
    expect(parsePaymentNotification({ ...base, title: 'OTP 123456', text: 'Your verification code for ₹100' })).toBeNull();
    expect(parsePaymentNotification({ ...base, title: 'Collect request', text: 'Riya requested ₹300' })).toBeNull();
    expect(parsePaymentNotification({ ...base, title: 'Credit limit', text: 'Pre-approved limit ₹50,000' })).toBeNull();
  });

  test('ignores unknown packages unless bank alert fallback is enabled', () => {
    expect(
      parsePaymentNotification({
        packageName: 'com.whatsapp',
        title: 'Paid ₹500 to Bob',
        text: 'Sent via UPI',
        eventAtMs: 1700000000000,
      }),
    ).toBeNull();
    expect(
      parsePaymentNotification({
        packageName: 'com.example.bank',
        title: 'Rs 750 debited',
        text: 'Paid at Cafe Coffee Day',
        eventAtMs: 1700000000000,
        allowUnknownSource: true,
      })?.amountPaise,
    ).toBe(75000);
  });

  test('generates deterministic dedup fingerprint within 2-minute bucket when no ref exists', () => {
    const a = parsePaymentNotification({
      packageName: GPAY_PKG,
      title: 'Paid ₹300 to Chai Point',
      text: 'Payment successful',
      eventAtMs: 120000 * 100 + 5000,
    });
    const b = parsePaymentNotification({
      packageName: GPAY_PKG,
      title: 'Paid ₹300 to Chai Point',
      text: 'Payment successful',
      eventAtMs: 120000 * 100 + 45000,
    });
    expect(a?.fingerprint).toBe(b?.fingerprint);
  });

  test('exports properly escaped CSV rows', () => {
    const tx: Transaction = {
      id: 't1',
      ownerUserId: 'u1',
      amountPaise: 150000,
      currency: 'INR',
      direction: 'expense',
      categoryId: 'cat-food',
      categoryName: 'Food & dining',
      purpose: 'Dinner, "Spice Route"',
      payerType: 'user',
      payerPersonId: null,
      paymentMethod: 'UPI',
      sourceApp: 'GPay',
      merchant: 'Spice Route',
      transactionAt: '2026-12-30T15:00:00.000Z',
      note: 'Split with friends',
      externalReference: null,
      detectionStatus: 'confirmed',
      splitMethod: 'custom',
      idempotencyKey: null,
      linkedTransactionId: null,
      createdAt: '2026-12-30T15:00:00.000Z',
      updatedAt: '2026-12-30T15:00:00.000Z',
      deletedAt: null,
      repayableTotalPaise: 120000,
    };
    const csv = buildTransactionsCsv([tx]);
    expect(csv).toContain('"Dinner, ""Spice Route"""');
    expect(csv).toContain('150000');
    expect(csv).toContain('120000');

    const rec: Receivable = {
      id: 'r1',
      ownerUserId: 'u1',
      transactionId: 't1',
      personId: 'p1',
      personName: 'Aarav',
      purpose: 'Dinner',
      direction: 'owed_to_me',
      originalAmountPaise: 70000,
      outstandingAmountPaise: 40000,
      dueDate: null,
      status: 'partially_repaid',
      createdAt: '2026-12-30T15:00:00.000Z',
      updatedAt: '2026-12-30T15:00:00.000Z',
    };
    const rep: Repayment = {
      id: 'rep1',
      ownerUserId: 'u1',
      personId: 'p1',
      personName: 'Aarav',
      direction: 'received',
      amountPaise: 30000,
      receivedAt: '2026-12-31T10:00:00.000Z',
      paymentMethod: 'UPI',
      note: 'Partial GPay',
      createdAt: '2026-12-31T10:00:00.000Z',
    };
    const rCsv = buildReceivablesCsv([rec], [rep]);
    expect(rCsv).toContain('receivable,r1,Aarav');
    expect(rCsv).toContain('repayment,rep1,Aarav');
  });
});
