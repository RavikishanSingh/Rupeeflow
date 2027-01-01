import {
  formatPaiseToINR,
  formatPaiseToInput,
  groupIndianDigits,
  parseRupeesToPaise,
} from '../src/domain/money';

describe('integer paise money helpers', () => {
  test('parses rupee inputs accurately into integer paise without floating point errors', () => {
    expect(parseRupeesToPaise('1500')).toBe(150000);
    expect(parseRupeesToPaise('₹1,500.50')).toBe(150050);
    expect(parseRupeesToPaise('125.5')).toBe(12550);
    expect(parseRupeesToPaise('0.01')).toBe(1);
    expect(parseRupeesToPaise('19.99')).toBe(1999);
    expect(parseRupeesToPaise('Rs. 420.25')).toBe(42025);
    expect(parseRupeesToPaise('INR 1,00,000.05')).toBe(10000005);
  });

  test('rejects invalid, negative, or >2-decimal inputs', () => {
    expect(parseRupeesToPaise('')).toBeNull();
    expect(parseRupeesToPaise('-100')).toBeNull();
    expect(parseRupeesToPaise('12.345')).toBeNull();
    expect(parseRupeesToPaise('abc')).toBeNull();
  });

  test('formats Indian grouping correctly', () => {
    expect(groupIndianDigits('999')).toBe('999');
    expect(groupIndianDigits('1500')).toBe('1,500');
    expect(groupIndianDigits('18450')).toBe('18,450');
    expect(groupIndianDigits('1234567')).toBe('12,34,567');
  });

  test('formats paise to INR string and editable input', () => {
    expect(formatPaiseToINR(150000)).toBe('₹1,500');
    expect(formatPaiseToINR(12550)).toBe('₹125.50');
    expect(formatPaiseToINR(150000, { showDecimals: 'always' })).toBe('₹1,500.00');
    expect(formatPaiseToINR(-45000)).toBe('-₹450');
    expect(formatPaiseToINR(70000, { showSign: true })).toBe('+₹700');
    expect(formatPaiseToInput(12550)).toBe('125.50');
    expect(formatPaiseToInput(150000)).toBe('1500');
  });
});
