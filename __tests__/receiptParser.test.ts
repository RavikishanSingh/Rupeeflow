import { parseSharedReceiptText } from '../src/domain/receiptParser';

describe('multi-app shared receipt parser', () => {
  test('parses Google Pay OCR receipt with merchant, category, date, ref, and bare amount', () => {
    const ocr = `
      Paid to
      Spice Route Restaurant
      1,500.00
      Completed
      31 Dec 2026, 9:45 pm
      UPI transaction ID
      421988123456
      Google Pay
    `;
    const res = parseSharedReceiptText(ocr, true);
    expect(res.sourceApp).toBe('GPay');
    expect(res.amountPaise).toBe(150000);
    expect(res.merchant).toBe('Spice Route Restaurant');
    expect(res.isLikelyPerson).toBe(false);
    expect(res.suggestedCategoryId).toBe('cat-food');
    expect(res.externalReference).toBe('421988123456');
    expect(res.purpose).toBe('Spice Route Restaurant');
    expect(res.paymentStatus).toBe('success');
    expect(res.fromOcr).toBe(true);
  });

  test('handles OCR misread rupee prefix and detects likely person name', () => {
    const ocr = `
      To Rohan Verma
      ?420.50
      Completed
      UPI Ref No 998877665544
      Google Pay
    `;
    const res = parseSharedReceiptText(ocr, true);
    expect(res.amountPaise).toBe(42050);
    expect(res.merchant).toBe('Rohan Verma');
    expect(res.isLikelyPerson).toBe(true);
    expect(res.purpose).toBeNull();
    expect(res.externalReference).toBe('998877665544');
  });

  test('parses PhonePe receipt with time-first date, note, and T-prefixed ref ID', () => {
    const text = `
      Transaction Successful
      01 Jan 2027 at 12:05 am
      Paid to
      Reliance Smart Store
      ₹845
      PhonePe Transaction ID
      T27010100051234567890
      Note: Weekly groceries
      PhonePe
    `;
    const res = parseSharedReceiptText(text, true);
    expect(res.sourceApp).toBe('PhonePe');
    expect(res.amountPaise).toBe(84500);
    expect(res.merchant).toBe('Reliance Smart Store');
    expect(res.suggestedCategoryId).toBe('cat-groceries');
    expect(res.extractedNote).toBe('Weekly groceries');
    expect(res.purpose).toBe('Weekly groceries');
    expect(res.externalReference).toBe('T27010100051234567890');
    expect(res.transactionAtIso).toBe('2027-01-01T00:05:00.000Z');
  });

  test('parses Paytm receipt and skips cashback line', () => {
    const text = `
      Money Sent Successfully
      Cashback earned ₹15
      ₹320.00
      Money sent to: Aarav Gupta
      12:30 PM, 01 Jan 2027
      Paytm
      UPI Ref No: 712345678901
    `;
    const res = parseSharedReceiptText(text, true);
    expect(res.sourceApp).toBe('Paytm');
    expect(res.amountPaise).toBe(32000);
    expect(res.merchant).toBe('Aarav Gupta');
    expect(res.isLikelyPerson).toBe(true);
    expect(res.externalReference).toBe('712345678901');
  });

  test('parses Amazon Pay, CRED, WhatsApp Pay, and BHIM receipts', () => {
    const bhim = parseSharedReceiptText(
      'BHIM Transaction Successful\nAmount: ₹960\nPaid to: Kabir Sharma\nUTR: 601234567890',
    );
    expect(bhim.sourceApp).toBe('BHIM');
    expect(bhim.amountPaise).toBe(96000);

    const cred = parseSharedReceiptText(
      'Paid via CRED\nCredit card bill\n₹12,500\nRef No: 551122334455',
    );
    expect(cred.sourceApp).toBe('CRED');
    expect(cred.amountPaise).toBe(1250000);
    expect(cred.suggestedCategoryId).toBe('cat-bills');

    const amz = parseSharedReceiptText(
      'Amazon Pay UPI\nPaid to Blinkit\n₹499\nRef: 441122334455',
    );
    expect(amz.sourceApp).toBe('AmazonPay');
    expect(amz.suggestedCategoryId).toBe('cat-groceries');

    const wa = parseSharedReceiptText(
      'WhatsApp Pay\nYou paid Neha Rao\n₹250\nrohan@waaxis\nRef: 331122334455',
    );
    expect(wa.sourceApp).toBe('WhatsApp');
    expect(wa.amountPaise).toBe(25000);
  });

  test('detects failed and received statuses and avoids confusing year/ref for amount', () => {
    const failed = parseSharedReceiptText(
      'Payment Failed\nPaid to Chai Point\n31 Dec 2026\nUPI transaction ID\n421988123456',
      true,
    );
    expect(failed.paymentStatus).toBe('failed');
    expect(failed.amountPaise).toBeNull();
    expect(failed.merchant).toBe('Chai Point');
    expect(failed.externalReference).toBe('421988123456');

    const received = parseSharedReceiptText(
      'Money received from Rahul\n₹500\nCompleted',
      true,
    );
    expect(received.paymentStatus).toBe('received');
    expect(received.amountPaise).toBe(50000);
    expect(received.merchant).toBe('Rahul');

    const paidYou = parseSharedReceiptText(
      'Aarav Gupta paid you\n₹1,200\nCompleted\nUPI Ref No 912345678901',
      true,
    );
    expect(paidYou.paymentStatus).toBe('received');
    expect(paidYou.amountPaise).toBe(120000);
    expect(paidYou.merchant).toBe('Aarav Gupta');
  });

  test('parses shared bank SMS text with bare amount', () => {
    const sms =
      'Dear UPI user A/C X1234 debited by 250.00 on date 31Dec26 trf to RAHUL SHARMA Refno 601234567890';
    const res = parseSharedReceiptText(sms, false);
    expect(res.amountPaise).toBe(25000);
    expect(res.merchant).toBe('RAHUL SHARMA');
    expect(res.externalReference).toBe('601234567890');
  });
});
