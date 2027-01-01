import { parseRupeesToPaise } from './money';
import { SourceApp } from './types';

export interface ParsedPaymentNotification {
  sourceApp: SourceApp;
  amountPaise: number;
  merchant: string | null;
  externalReference: string | null;
  fingerprint: string;
}

const GPAY_PACKAGE = 'com.google.android.apps.nbu.paisa.user';
const BHIM_PACKAGE = 'in.org.npci.upiapp';
const PHONEPE_PACKAGE = 'com.phonepe.app';
const PAYTM_PACKAGE = 'net.one97.paytm';
const AMAZON_PAY_PACKAGE = 'in.amazon.mshop.android.shopping';

const IGNORE_PATTERNS = [
  /\b(otp|one[ -]?time password|verification code|cvv|login code|signin code|cashback|scratch card|coupon|voucher|collect request|has requested|requested rs|requested ₹|payment failed|transaction failed|declined|expired|insufficient|mandate created|autopay scheduled|bill due|minimum due)\b/i,
  /\b(credited|has been credited|is credited|received\s+(?:₹|rs\.?|inr)|you (?:got|won|earned|received)|deposited)\b/i,
];

const DEBIT_PATTERNS = [
  /\b(paid|you paid|sent|debited|debit|withdrawn|payment of|payment successful|transferred|spent|purchased|txn of|transaction of|upi\/dr|dr\.|charged)\b/i,
];

const AMOUNT_REGEX = /(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
const DEBITED_BARE_AMOUNT_REGEX =
  /\b(?:debited|paid|sent)\s+(?:by|for|of|with)\s+(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;

const MERCHANT_PATTERNS = [
  /\btrf\s+to\s+([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:refno|ref|utr|upi|on|if not)|[.,;\n]|$)/i,
  /\b(?:paid|sent|transferred)\s+(?:(?:₹|rs\.?|inr)?\s*[0-9,.]+\s+)?(?:from\s+[A-Za-z0-9 *xX-]+\s+)?to\s+(?:vpa\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:via|using|on|ref|utr|upi|from|info|not you|if not|call|avl)|[.,;\n]|$)/i,
  /\b(?:to|towards)\s+(?:vpa\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:via|using|on|ref|utr|upi|from|info|is successful|not you|if not|avl)|[.,;\n]|$)/i,
  /\bat\s+([A-Za-z0-9 &.'()_-]{2,48}?)(?:\s+(?:via|using|on|ref|utr|upi|from|avl|not you)|[.,;\n]|$)/i,
  /\bupi\/(?:dr|p2m|p2a)\/[0-9]{6,16}\/([A-Za-z0-9 ._-]{2,40})/i,
];

const UPI_REF_REGEX = /\b(?:upi\s*ref(?:\s*no)?\.?|refno|utr|ref(?:\s*no)?\.?|rrn|upi\/(?:dr|p2m|p2a)\/)\s*[:# -]?\s*([0-9]{10,16})\b/i;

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
 * Extracts only the minimal fields required for expense capture (never retains raw text).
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
  if (!DEBIT_PATTERNS.some(rx => rx.test(combined))) {
    return null;
  }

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

  let merchant: string | null = null;
  for (const rx of MERCHANT_PATTERNS) {
    const m = rx.exec(combined);
    if (m && m[1]) {
      const cleaned = m[1].trim().replace(/\s+/g, ' ').replace(/[-/.]+$/, '');
      if (cleaned.length >= 2 && !/^(you|your|account|bank|upi|self|a\/c|ac|merchant|wallet)$/i.test(cleaned)) {
        merchant = cleaned;
        break;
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
    : `amt:${amountPaise}:m:${normMerchant}:b:${bucket}`;

  return {
    sourceApp,
    amountPaise,
    merchant,
    externalReference,
    fingerprint,
  };
}
