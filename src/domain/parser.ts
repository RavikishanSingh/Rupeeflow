import { parseRupeesToPaise } from './money';
import { SourceApp } from './types';

export interface ParsedPaymentNotification {
  sourceApp: SourceApp;
  amountPaise: number;
  merchant: string | null;
  externalReference: string | null;
  fingerprint: string;
  direction: 'expense' | 'income';
}

const GPAY_PACKAGE = 'com.google.android.apps.nbu.paisa.user';
const BHIM_PACKAGE = 'in.org.npci.upiapp';
const PHONEPE_PACKAGE = 'com.phonepe.app';
const PAYTM_PACKAGE = 'net.one97.paytm';
const AMAZON_PAY_PACKAGE = 'in.amazon.mshop.android.shopping';

const IGNORE_PATTERNS = [
  /\b(otp|one[ -]?time password|verification code|cvv|login code|signin code|cashback|scratch card|coupon|voucher|reward|rewards|you won|you earned|collect request|has requested|requested rs|requested ₹|payment failed|transaction failed|declined|expired|insufficient|mandate created|autopay scheduled|bill due|minimum due|credit limit|pre-approved)\b/i,
];

const EXPLICIT_OUTGOING_PATTERN = /\b(debited|withdrawn|you paid|upi\/dr|spent|charged)\b/i;

const STRONG_CREDIT_PATTERN =
  /\b(credited to your|has been credited to your|is credited to your|received\s+from|paid\s+you|sent\s+you|money\s+received|payment\s+received|upi\/cr|deposited\s+to\s+your|transferred\s+to\s+your|sent\s+to\s+your|refund\s+(?:credited|received))\b/i;

const CREDIT_PATTERNS = [
  STRONG_CREDIT_PATTERN,
  /\b(credited|has been credited|is credited|received\s+(?:₹|rs\.?|inr)|(?:₹|rs\.?|inr|[0-9,.]+)\s+received|you (?:got|received)|deposited|cr\.)\b/i,
];

const DEBIT_PATTERNS = [
  /\b(paid|you paid|sent|debited|debit|withdrawn|payment of|payment successful|transferred|spent|purchased|txn of|transaction of|upi\/dr|dr\.|charged)\b/i,
];

const AMOUNT_REGEX = /(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
const DEBITED_BARE_AMOUNT_REGEX =
  /\b(?:debited|paid|sent|credited|received|deposited)\s+(?:by|for|of|with)\s+(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;

const SENDER_PATTERNS = [
  /^\s*([A-Za-z][A-Za-z0-9 &.'_-]{1,42}?)\s+(?:paid|sent)\s+you\b/i,
  /\b([A-Za-z][A-Za-z0-9 &.'_-]{1,42}?)\s+(?:paid|sent)\s+you\b/i,
  /\btrf\s+from\s+([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:refno|ref|utr|upi|on|if not)|[.,;\n]|$)/i,
  /\b(?:received|credited|deposited|transferred)\b[^\n.;]{0,55}?\bfrom\s+(?:vpa\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:via|using|on|ref|utr|upi|info|into|to|not you|if not|call|avl)|[.,;\n]|$)/i,
  /\bfrom\s+(?:vpa\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:via|using|on|ref|utr|upi|into|to|info|not you|if not|avl)|[.,;\n]|$)/i,
  /\bupi\/cr\/[0-9]{6,16}\/([A-Za-z0-9 ._-]{2,40})/i,
];

const MERCHANT_PATTERNS = [
  /\b(?:trf\s+to|credited\s+to)\s+(?:vpa\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:refno|ref|utr|upi|on|if not)|[.,;\n]|$)/i,
  /\b(?:paid|sent|transferred)\s+(?:(?:₹|rs\.?|inr)?\s*[0-9,.]+\s+)?(?:from\s+[A-Za-z0-9 *xX-]+\s+)?to\s+(?:vpa\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:via|using|on|ref|utr|upi|from|info|not you|if not|call|avl)|[.,;\n]|$)/i,
  /\b(?:to|towards)\s+(?:vpa\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:via|using|on|ref|utr|upi|from|info|is successful|not you|if not|avl)|[.,;\n]|$)/i,
  /\bat\s+([A-Za-z0-9 &.'()_-]{2,48}?)(?:\s+(?:via|using|on|ref|utr|upi|from|avl|not you)|[.,;\n]|$)/i,
  /\bupi\/(?:dr|p2m|p2a)\/[0-9]{6,16}\/([A-Za-z0-9 ._-]{2,40})/i,
];

const UPI_REF_REGEX = /\b(?:upi\s*ref(?:\s*no)?\.?|refno|utr|ref(?:\s*no)?\.?|rrn|upi\/(?:dr|cr|p2m|p2a)\/)\s*[:# -]?\s*([0-9]{10,16})\b/i;

const APP_PREFIX_STRIP =
  /^(?:google\s+pay|gpay|g\s+pay|bhim|phonepe|phone\s+pe|paytm|amazon\s+pay|whatsapp(?:\s+pay)?|cred)\s*[:-•]?\s*/i;

export function mapPackageToSourceApp(packageName: string): SourceApp | null {
  const pkg = packageName.toLowerCase();
  if (pkg === GPAY_PACKAGE) {
    return 'GPay';
  }
  if (pkg === BHIM_PACKAGE) {
    return 'BHIM';
  }
  if (pkg === PHONEPE_PACKAGE || pkg === PAYTM_PACKAGE || pkg === AMAZON_PAY_PACKAGE) {
    return 'other';
  }
  return null;
}

/**
 * Pure TypeScript mirror of Kotlin PaymentNotificationParser.kt.
 * Extracts only the minimal fields required for expense/received capture (never retains raw text).
 */
export function parsePaymentNotification(params: {
  packageName: string;
  title: string;
  text: string;
  eventAtMs: number;
  allowUnknownSource?: boolean;
}): ParsedPaymentNotification | null {
  const mappedSource = mapPackageToSourceApp(params.packageName);
  if (!mappedSource && !params.allowUnknownSource) {
    return null;
  }

  const combined = `${params.title} ${params.text}`.replace(/\s+/g, ' ').trim();
  if (!combined) {
    return null;
  }

  if (IGNORE_PATTERNS.some(rx => rx.test(combined))) {
    return null;
  }

  const isExplicitOutgoing =
    EXPLICIT_OUTGOING_PATTERN.test(combined) && !STRONG_CREDIT_PATTERN.test(combined);
  const isCredit = !isExplicitOutgoing && CREDIT_PATTERNS.some(rx => rx.test(combined));
  const isDebit = !isCredit && DEBIT_PATTERNS.some(rx => rx.test(combined));

  if (!isCredit && !isDebit) {
    return null;
  }
  const direction: 'expense' | 'income' = isCredit ? 'income' : 'expense';

  const amountMatch = AMOUNT_REGEX.exec(combined) ?? DEBITED_BARE_AMOUNT_REGEX.exec(combined);
  if (!amountMatch) {
    return null;
  }
  const amountPaise = parseRupeesToPaise(amountMatch[1]);
  if (amountPaise === null || amountPaise <= 0) {
    return null;
  }

  const lower = combined.toLowerCase();
  const sourceApp: SourceApp =
    mappedSource ??
    (lower.includes('gpay') || lower.includes('google pay')
      ? 'GPay'
      : lower.includes('bhim')
        ? 'BHIM'
        : 'other');

  const patterns = isCredit ? SENDER_PATTERNS : MERCHANT_PATTERNS;
  const searchSlices = [params.title.trim(), params.text.trim(), combined].filter(Boolean);
  let merchant: string | null = null;
  outer: for (const slice of searchSlices) {
    for (const rx of patterns) {
      const m = rx.exec(slice);
      if (m && m[1]) {
        const cleaned = m[1]
          .replace(/\s+/g, ' ')
          .replace(APP_PREFIX_STRIP, '')
          .trim()
          .replace(/[-/.]+$/, '');
        const low = cleaned.toLowerCase();
        if (
          cleaned.length >= 2 &&
          !/^(you|your|your account|your a\/c|account|bank|upi|self|a\/c|ac|merchant|wallet|google pay|gpay|bhim|phonepe|paytm)$/i.test(
            low,
          ) &&
          !low.startsWith('your ') &&
          !low.includes('a/c') &&
          !low.includes('account')
        ) {
          merchant = cleaned;
          break outer;
        }
      }
    }
  }

  const refMatch = UPI_REF_REGEX.exec(combined);
  const externalReference = refMatch ? refMatch[1] : null;

  // Cross-app dedup key (if GPay alert and Bank SMS share the same UPI Ref/UTR)
  const bucket = Math.floor(params.eventAtMs / 120000);
  const normMerchant = (merchant ?? '').toLowerCase().trim();
  const fingerprint = externalReference
    ? `ref:${externalReference}`
    : `${isCredit ? 'cr' : 'dr'}:amt:${amountPaise}:m:${normMerchant}:b:${bucket}`;

  return {
    sourceApp,
    amountPaise,
    merchant,
    externalReference,
    fingerprint,
    direction,
  };
}
