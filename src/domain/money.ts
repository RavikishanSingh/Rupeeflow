/**
 * Strictly integer-paise monetary helpers.
 * Never performs floating-point arithmetic on balances or splits.
 */

const RUPEE_PATTERN = /^[₹\s,]*([0-9]+)(?:\.([0-9]{0,2}))?\s*$/;

/**
 * Parse a user-entered rupee string (e.g. "1,500.50", "₹700", "125.5") into integer paise.
 * Returns null for invalid, negative, or >2-decimal inputs.
 */
export function parseRupeesToPaise(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, '').replace(/^Rs\.?/i, '').replace(/^INR/i, '');
  if (!cleaned) {
    return null;
  }
  const match = RUPEE_PATTERN.exec(cleaned);
  if (!match) {
    return null;
  }
  const wholePart = Number.parseInt(match[1], 10);
  if (!Number.isSafeInteger(wholePart)) {
    return null;
  }
  const fracRaw = match[2] ?? '';
  const fracPadded = fracRaw.padEnd(2, '0');
  const fracPart = fracPadded ? Number.parseInt(fracPadded, 10) : 0;
  const total = wholePart * 100 + fracPart;
  if (!Number.isSafeInteger(total) || total < 0) {
    return null;
  }
  return total;
}

/**
 * Format integer digits using Indian grouping (12,34,567).
 */
export function groupIndianDigits(digits: string): string {
  if (digits.length <= 3) {
    return digits;
  }
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}`;
}

export interface FormatINROptions {
  showDecimals?: 'auto' | 'always' | 'never';
  showSign?: boolean;
  includeSymbol?: boolean;
}

export function formatPaiseToINR(paise: number, options: FormatINROptions = {}): string {
  const { showDecimals = 'auto', showSign = false, includeSymbol = true } = options;
  const safe = Math.trunc(paise);
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const remPaise = abs % 100;

  const grouped = groupIndianDigits(String(rupees));
  const shouldShowDecimals =
    showDecimals === 'always' || (showDecimals === 'auto' && remPaise !== 0);
  const decimalStr = shouldShowDecimals ? `.${String(remPaise).padStart(2, '0')}` : '';

  const sign = negative ? '-' : showSign && safe > 0 ? '+' : '';
  const symbol = includeSymbol ? '₹' : '';
  return `${sign}${symbol}${grouped}${decimalStr}`;
}

export function formatPaiseToInput(paise: number): string {
  const safe = Math.max(0, Math.trunc(paise));
  const rupees = Math.floor(safe / 100);
  const rem = safe % 100;
  if (rem === 0) {
    return String(rupees);
  }
  return `${rupees}.${String(rem).padStart(2, '0')}`;
}

export function formatMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number.parseInt(yStr, 10);
  const m = Number.parseInt(mStr, 10) - 1;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[m] ?? ''} ${String(y).slice(-2)}`;
}

export function formatFullMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number.parseInt(yStr, 10);
  const m = Number.parseInt(mStr, 10) - 1;
  const months = [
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
  return `${months[m] ?? ''} ${y}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  const now = new Date();
  const startOfDay = (dt: Date) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  if (diffDays === 0) {
    return 'Today';
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }
  if (diffDays === -1) {
    return 'Tomorrow';
  }
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const base = `${d.getDate()} ${months[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  const datePart = formatShortDate(iso);
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${datePart}, ${h12}:${mins} ${suffix}`;
}

export function generateUuid(): string {
  // Deterministic-format RFC 4122 v4 UUID suitable for React Native Hermes without crypto polyfill
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) {
      out += '-';
    } else if (i === 14) {
      out += '4';
    } else if (i === 19) {
      out += hex[(Math.floor(Math.random() * 16) & 0x3) | 0x8];
    } else {
      out += hex[Math.floor(Math.random() * 16)];
    }
  }
  return out;
}
