import { parseRupeesToPaise } from './money';
import { SourceApp } from './types';

export type ReceiptPaymentStatus = 'success' | 'pending' | 'failed' | 'received' | 'unknown';

export interface ParsedReceipt {
  amountPaise: number | null;
  sourceApp: SourceApp;
  merchant: string | null;
  isLikelyPerson: boolean;
  upiId: string | null;
  externalReference: string | null;
  transactionAtIso: string | null;
  suggestedCategoryId: string | null;
  purpose: string | null;
  extractedNote: string | null;
  paymentStatus: ReceiptPaymentStatus;
  fromOcr: boolean;
}

const CURRENCY_LINE_REGEX = /(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
const BARE_NUMBER_LINE_REGEX = /^\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)\s*$/;
const OCR_RUPEE_PREFIX_REGEX = /^\s*[?¥₹€£Tt7FfRrZz]\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)\s*$/;
const UPI_ID_REGEX = /\b([a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,24})\b/;

const REF_INLINE_REGEX =
  /\b(?:upi\s*transaction\s*id|upi\s*ref(?:\s*no)?\.?|google\s*transaction\s*id|phonepe\s*transaction\s*id|paytm\s*(?:order|ref|txn)\s*id|ref(?:erence)?\s*(?:no|id)?\.?|utr(?:\s*no)?\.?|rrn|order\s*id|txn\s*(?:id|no)|transaction\s*id)\s*[:#-]?\s*([0-9]{10,20}|[0-9]{4}(?:\s+[0-9]{4}){2,3}|CIC[A-Za-z0-9]{8,24}|T[0-9]{12,24}|PTM[A-Za-z0-9]{8,24}|NX[A-Za-z0-9]{8,24})\b/i;

const REF_HEADER_REGEX =
  /\b(upi\s*transaction\s*id|google\s*transaction\s*id|phonepe\s*transaction\s*id|paytm\s*(?:order|ref|txn)\s*id|ref(?:erence)?\s*(?:no|id)|utr|rrn|order\s*id|transaction\s*id|txn\s*id)\b/i;

const PAID_TO_INLINE_REGEX =
  /\b(?:paid\s+to|sent\s+to|money\s+sent\s+to|transferred\s+to|transfer\s+to|trf\s+to|payment\s+to|you\s+paid|banking\s*name|received\s+from|credited\s+from|trf\s+from|sent\s+by|paid\s+by|to)\s*:?\s+(?:vpa\s+)?([A-Za-z0-9 &.'@_-]{2,48}?)(?:\s+(?:on|via|using|ref|utr|upi|from|completed|successful|at|₹|rs\.?|inr|\?|¥|€)|[.,;\n]|$)/i;
const PAID_YOU_INLINE_REGEX = /^\s*([A-Za-z][A-Za-z0-9 &.'_-]{1,42}?)\s+(?:paid|sent)\s+you\b/i;

const NOTE_INLINE_REGEX = /^\s*(?:note|message|remark|remarks|memo|description|comment|for)\s*[:=-]\s*(.{2,48})$/i;

const NON_MERCHANT_WORDS = new Set([
  'you', 'your', 'me', 'self', 'bank', 'account', 'upi',
  'google pay', 'g pay', 'gpay', 'bhim', 'phonepe', 'phone pe',
  'paytm', 'amazon pay', 'cred', 'whatsapp', 'whatsapp pay',
  'completed', 'successful', 'success', 'paid', 'pay again', 'send again',
  'amount', 'status', 'date', 'details', 'from', 'to', 'debited from',
  'sbi', 'hdfc', 'icici', 'axis', 'kotak', 'receipt', 'share',
  'paid on', 'upi transaction id', 'google transaction id', 'note', 'message',
]);

const SKIP_AMOUNT_LABEL_REGEX =
  /\b(upi\s*id|transaction\s*id|order\s*id|ref|utr|rrn|account|a\/c|phone|mobile|time|date|pm|am|xxxx|cashback|reward|coins|202\d|19\d\d)\b|[•*]|\+91/i;

const BUSINESS_HINT_REGEX =
  /\b(pvt|ltd|llp|limited|store|stores|mart|supermarket|market|cafe|coffee|restaurant|hotel|foods|bakery|sweets|kitchen|dhaba|pharmacy|medical|chemist|hospital|clinic|labs?|motors|fuel|petrol|travels?|agency|traders?|enterprises?|services?|solutions?|broadband|gym|fitness|cinema|books?|fashion|electronics)\b/i;

const MERCHANT_VPA_REGEX =
  /(?:paytmqr|paytm\.s|bharatpe|razorpay|rzp\.|cashfree|billdesk|pinelabs|gpay-\d|pos\.|merchant|store|mart|shop|q\d{6,}|vyapar|okbiz|biz\.|mpos|easypay|juspay|ccavenue|payu)/i;

const MONTH_MAP: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

function isLikelyMerchant(raw: string): boolean {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2 || cleaned.length > 48) return false;
  const lower = cleaned.toLowerCase();
  if (NON_MERCHANT_WORDS.has(lower)) return false;
  if (lower.startsWith('from ') || lower.startsWith('+91') || lower.includes('@')) return false;
  if (/^[0-9\s:./+-]+$/.test(cleaned)) return false;
  return true;
}

export function detectSourceAppFromText(rawText: string, upiId?: string | null): SourceApp {
  const lower = rawText.toLowerCase();
  const upi = (upiId ?? '').toLowerCase();
  if (lower.includes('phonepe') || lower.includes('phone pe') || lower.includes('phonepe transaction')) {
    return 'PhonePe';
  }
  if (
    lower.includes('paytm') ||
    upi.endsWith('@paytm') ||
    upi.endsWith('@ptsbi') ||
    upi.endsWith('@ptaxis') ||
    upi.endsWith('@pthdfc')
  ) {
    return 'Paytm';
  }
  if (lower.includes('amazon pay') || lower.includes('amazonpay') || upi.endsWith('@apl')) {
    return 'AmazonPay';
  }
  if (lower.includes('cred club') || lower.includes('paid via cred') || (/\bcred\b/.test(lower) && /\b(bill|card|coin|upi)\b/.test(lower))) {
    return 'CRED';
  }
  if (lower.includes('whatsapp pay') || (lower.includes('whatsapp') && lower.includes('upi')) || upi.endsWith('@waaxis') || upi.endsWith('@wahdfcbank')) {
    return 'WhatsApp';
  }
  if (
    lower.includes('google pay') ||
    lower.includes('g pay') ||
    lower.includes('gpay') ||
    lower.includes('google transaction id') ||
    upi.endsWith('@okicici') ||
    upi.endsWith('@okhdfcbank') ||
    upi.endsWith('@okaxis') ||
    upi.endsWith('@oksbi')
  ) {
    return 'GPay';
  }
  if (lower.includes('bhim') || lower.includes('npci') || upi.endsWith('@upi')) {
    return 'BHIM';
  }
  return 'other';
}

function detectPaymentStatus(fullText: string): ReceiptPaymentStatus {
  const lower = fullText.toLowerCase();
  const isExplicitOutgoing =
    /\b(debited|withdrawn|you paid|upi\/dr|spent)\b/.test(lower) &&
    !/\b(credited to your|received from|paid you|sent you|money received|payment received)\b/.test(lower);
  if (/\b(payment failed|transaction failed|declined|failed|unsuccessful)\b/.test(lower)) return 'failed';
  if (/\b(payment pending|transaction pending|processing|awaiting|in progress)\b/.test(lower)) return 'pending';
  if (
    !isExplicitOutgoing &&
    /\b(received from|credited to your|credited by|has been credited|is credited|you received|money received|payment received|paid you|sent you|deposited to|refund received|refund processed|upi\/cr)\b/.test(lower)
  ) {
    return 'received';
  }
  if (/\b(completed|successful|paid successfully|money sent|debited|paid to|sent to|transferred)\b/.test(lower)) return 'success';
  return 'unknown';
}

function extractAmountPaise(lines: string[], fullText: string): number | null {
  for (const line of lines) {
    if (/\b(cashback|reward|scratch|earned|coins)\b/i.test(line)) continue;
    const cm = CURRENCY_LINE_REGEX.exec(line);
    if (cm) {
      const val = parseRupeesToPaise(cm[1]);
      if (val !== null && val > 0) return val;
    }
  }
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^\s*(?:amount|total(?:\s+amount)?|amount\s+paid|paid|sent)\s*[:₹]?\s*$/i.test(lines[i])) {
      const next = lines[i + 1];
      const match = BARE_NUMBER_LINE_REGEX.exec(next) ?? OCR_RUPEE_PREFIX_REGEX.exec(next);
      if (match) {
        const val = parseRupeesToPaise(match[1]);
        if (val !== null && val > 0 && val < 100000000) return val;
      }
    }
  }
  const completedIdx = lines.findIndex(l =>
    /\b(completed|payment successful|transaction successful|paid successfully|money sent|pay again|debited)\b/i.test(l),
  );
  const searchUpper = completedIdx > 0 ? Math.min(lines.length, completedIdx + 2) : Math.min(lines.length, 10);
  for (let i = 0; i < searchUpper; i++) {
    const line = lines[i].trim();
    if (!line || SKIP_AMOUNT_LABEL_REGEX.test(line) || line.includes(':')) continue;
    const ocrMatch = OCR_RUPEE_PREFIX_REGEX.exec(line);
    if (ocrMatch) {
      const val = parseRupeesToPaise(ocrMatch[1]);
      if (val !== null && val > 0 && val < 100000000) return val;
    }
    const bareMatch = BARE_NUMBER_LINE_REGEX.exec(line);
    if (bareMatch) {
      const rawNum = bareMatch[1].replace(/,/g, '');
      const intPart = rawNum.split('.')[0];
      if (intPart.length <= 7) {
        const parsedInt = Number.parseInt(intPart, 10);
        if (!(rawNum.indexOf('.') === -1 && parsedInt >= 2020 && parsedInt <= 2035)) {
          const val = parseRupeesToPaise(rawNum);
          if (val !== null && val > 0) return val;
        }
      }
    }
  }
  const debitMatch = /\b(?:debited|paid|sent|transferred)\s+(?:by|for|of|with)\s+(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i.exec(fullText);
  return debitMatch ? parseRupeesToPaise(debitMatch[1]) : null;
}

function extractMerchant(lines: string[], fullText: string): string | null {
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^\s*(?:paid\s+to|sent\s+to|money\s+sent\s+to|transferred\s+to|to|beneficiary|payee|merchant|banking\s*name|received\s+from|from|sender|paid\s+by|sent\s+by)\s*:?\s*$/i.test(lines[i])) {
      const candidate = lines[i + 1].trim().replace(/^vpa\s+/i, '');
      if (isLikelyMerchant(candidate)) return candidate;
    }
  }
  for (const line of lines) {
    const paidYou = PAID_YOU_INLINE_REGEX.exec(line);
    if (paidYou && paidYou[1]) {
      const cleaned = paidYou[1].trim().replace(/[-/.:]+$/, '');
      if (isLikelyMerchant(cleaned)) return cleaned;
    }
    const inline = PAID_TO_INLINE_REGEX.exec(line);
    if (inline && inline[1]) {
      const cleaned = inline[1].trim().replace(/[-/.:]+$/, '');
      if (isLikelyMerchant(cleaned)) return cleaned;
    }
  }
  for (let i = 1; i < lines.length; i++) {
    const cur = lines[i].trim();
    if (UPI_ID_REGEX.test(cur) || cur.startsWith('+91')) {
      const prev = lines[i - 1].trim();
      if (isLikelyMerchant(prev)) return prev;
    }
  }
  const upiNarration = /\bupi\/(?:dr|p2m|p2a|cr)\/[0-9]{6,16}\/([A-Za-z0-9 ._-]{2,40})/i.exec(fullText);
  if (upiNarration && upiNarration[1] && isLikelyMerchant(upiNarration[1])) {
    return upiNarration[1].trim();
  }
  return null;
}

function extractNote(lines: string[]): string | null {
  for (const line of lines) {
    const m = NOTE_INLINE_REGEX.exec(line);
    if (m && m[1]) {
      const cleaned = m[1].trim();
      if (cleaned.length >= 2 && cleaned.length <= 48 && !NON_MERCHANT_WORDS.has(cleaned.toLowerCase())) {
        return cleaned;
      }
    }
  }
  return null;
}

function extractReference(lines: string[], fullText: string): string | null {
  const inline = REF_INLINE_REGEX.exec(fullText);
  if (inline && inline[1]) {
    const cleaned = inline[1].replace(/\s+/g, '');
    if (cleaned.length >= 9 && cleaned.length <= 28 && /\d/.test(cleaned)) {
      return cleaned;
    }
  }
  for (let i = 0; i < lines.length; i++) {
    if (REF_HEADER_REGEX.test(lines[i])) {
      for (let off = 1; off <= 2 && i + off < lines.length; off++) {
        const next = lines[i + off].trim();
        const idMatch = /\b([0-9][0-9 ]{9,19}|CIC[A-Za-z0-9]{8,24}|T[0-9]{14,24}|PTM[A-Za-z0-9]{8,24})\b/i.exec(next);
        if (idMatch) {
          return idMatch[1].replace(/\s+/g, '');
        }
      }
    }
  }
  return null;
}

function buildIso(yearRaw: number, monthZero: number, day: number, hr?: number, min?: number, ap?: string): string | null {
  const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;
  if (monthZero < 0 || monthZero > 11 || day < 1 || day > 31 || year < 2020 || year > 2035) return null;
  let h = hr ?? 12;
  if (hr !== undefined && ap) {
    const low = ap.toLowerCase();
    if (low === 'pm' && h < 12) h += 12;
    if (low === 'am' && h === 12) h = 0;
  }
  return new Date(Date.UTC(year, monthZero, day, h, min ?? 0, 0)).toISOString();
}

function extractDateIso(fullText: string): string | null {
  const tf = /\b([0-2]?[0-9]):([0-5][0-9])\s*(am|pm)?[,\s]+([0-3]?[0-9])[\s-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[,\s'-]*(20[2-3][0-9]|[2-3][0-9])/i.exec(fullText);
  if (tf) {
    return buildIso(Number(tf[6]), MONTH_MAP[tf[5].toLowerCase()], Number(tf[4]), Number(tf[1]), Number(tf[2]), tf[3]);
  }
  const dmy = /\b([0-3]?[0-9])[\s-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[,\s'-]*(20[2-3][0-9]|[2-3][0-9])(?:(?:[,\s]+|\s+at\s+)([0-2]?[0-9]):([0-5][0-9])\s*(am|pm)?)?/i.exec(fullText);
  if (dmy) {
    return buildIso(Number(dmy[3]), MONTH_MAP[dmy[2].toLowerCase()], Number(dmy[1]), dmy[4] ? Number(dmy[4]) : undefined, dmy[5] ? Number(dmy[5]) : undefined, dmy[6]);
  }
  const num = /\b([0-3]?[0-9])[/-]([0-1]?[0-9])[/-](20[2-3][0-9]|[2-3][0-9])(?:(?:[,\s]+|\s+at\s+)([0-2]?[0-9]):([0-5][0-9])\s*(am|pm)?)?/i.exec(fullText);
  if (num) {
    return buildIso(Number(num[3]), Number(num[2]) - 1, Number(num[1]), num[4] ? Number(num[4]) : undefined, num[5] ? Number(num[5]) : undefined, num[6]);
  }
  return null;
}

function inferCategory(merchant: string | null, note: string | null, fullText: string): string | null {
  const hay = `${merchant ?? ''} ${note ?? ''} ${fullText}`.toLowerCase();
  if (/\b(zomato|swiggy|restaurant|cafe|coffee|starbucks|chai|tea|lunch|dinner|breakfast|biryani|pizza|burger|bakery|sweet|hotel|dine|food|spice|kitchen|dhaba)\b/.test(hay)) return 'cat-food';
  if (/\b(bigbasket|blinkit|zepto|instamart|dmart|reliance\s*smart|grocery|groceries|supermarket|kirana|mart|fresh|vegetable|dairy|milk)\b/.test(hay)) return 'cat-groceries';
  if (/\b(uber|ola|rapido|cab|auto|taxi|metro|irctc|train|indigo|flight|redbus|petrol|diesel|fuel|hpcl|bpcl|indianoil|shell|fastag)\b/.test(hay)) return 'cat-travel';
  if (/\b(apollo|pharmacy|medplus|medical|chemist|hospital|clinic|doctor|1mg|pharmeasy|diagnostic|medicine|gym|fitness)\b/.test(hay)) return 'cat-health';
  if (/\b(electricity|bescom|recharge|jio|airtel|vodafone|broadband|fibernet|wifi|water|gas|bill|dth|credit\s*card\s*bill|cred)\b/.test(hay)) return 'cat-bills';
  if (/\b(rent|maintenance|society|maid|cook|plumber|electrician|urban\s*company)\b/.test(hay)) return 'cat-household';
  if (/\b(amazon|flipkart|myntra|meesho|ajio|nykaa|zudio|westside|decathlon|croma|store|shop)\b/.test(hay)) return 'cat-shopping';
  if (/\b(bookmyshow|pvr|inox|cinema|movie|netflix|spotify|hotstar|prime\s*video)\b/.test(hay)) return 'cat-entertainment';
  if (/\b(school|college|tuition|course|udemy|books?|fees?)\b/.test(hay)) return 'cat-education';
  if (/\b(gift|birthday|flowers?|cake)\b/.test(hay)) return 'cat-gifts';
  return null;
}

/**
 * Pure TypeScript mirror of Kotlin ReceiptTextParser.kt.
 * Handles Google Pay, BHIM, PhonePe, Paytm, Amazon Pay, CRED, WhatsApp Pay, and bank SMS receipts.
 */
export function parseSharedReceiptText(rawText: string, fromOcr = false): ParsedReceipt {
  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const fullText = lines.join(' ').replace(/\s+/g, ' ').trim();

  const upiMatch = UPI_ID_REGEX.exec(fullText);
  const upiId = upiMatch ? upiMatch[1] : null;
  const sourceApp = detectSourceAppFromText(fullText, upiId);
  const amountPaise = extractAmountPaise(lines, fullText);
  const merchant = extractMerchant(lines, fullText);
  const extractedNote = extractNote(lines);
  const externalReference = extractReference(lines, fullText);
  const transactionAtIso = extractDateIso(fullText);
  const suggestedCategoryId = inferCategory(merchant, extractedNote, fullText);
  const paymentStatus = detectPaymentStatus(fullText);
  const hasBusinessWord = merchant !== null && BUSINESS_HINT_REGEX.test(merchant);
  const hasMerchantVpa = upiId !== null && MERCHANT_VPA_REGEX.test(upiId);
  const isLikelyPerson = merchant !== null && suggestedCategoryId === null && !hasBusinessWord && !hasMerchantVpa;
  const purpose = extractedNote ?? (merchant !== null && !isLikelyPerson ? merchant : null);

  return {
    amountPaise,
    sourceApp,
    merchant,
    isLikelyPerson,
    upiId,
    externalReference,
    transactionAtIso,
    suggestedCategoryId,
    purpose,
    extractedNote,
    paymentStatus,
    fromOcr,
  };
}
