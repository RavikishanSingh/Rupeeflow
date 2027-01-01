import {
  isMerchantLikeVpa,
  normalizeMerchantKey,
  predictCategoryFromSignals,
} from '../src/domain/categoryMatcher';
import { Category } from '../src/domain/types';

describe('smart auto-category engine', () => {
  test('normalizes noisy shop names consistently', () => {
    expect(normalizeMerchantKey('DMart Retail Pvt. Ltd.')).toBe('dmart retail');
    expect(normalizeMerchantKey('PAYTMQR Spice Route!')).toBe('spice route');
  });

  test('identifies merchant QR VPAs so shops are not treated as friends', () => {
    expect(isMerchantLikeVpa('paytmqr281005@paytm')).toBe(true);
    expect(isMerchantLikeVpa('bharatpe.900123456@fbpe')).toBe(true);
    expect(isMerchantLikeVpa('q12345678@ybl')).toBe(true);
    expect(isMerchantLikeVpa('rahul.verma@okicici')).toBe(false);
  });

  test('matches Indian shops, everyday words, and UPI handles', () => {
    expect(predictCategoryFromSignals({ merchant: 'Third Wave Coffee' }).categoryId).toBe('cat-food');
    expect(predictCategoryFromSignals({ purpose: 'Morning chai' }).categoryId).toBe('cat-food');
    expect(predictCategoryFromSignals({ merchant: 'Blinkit' }).categoryId).toBe('cat-groceries');
    expect(predictCategoryFromSignals({ purpose: 'Auto to station' }).categoryId).toBe('cat-travel');
    expect(predictCategoryFromSignals({ merchant: 'HPCL Fuel Point' }).categoryId).toBe('cat-travel');
    expect(predictCategoryFromSignals({ merchant: 'MedPlus Pharmacy' }).categoryId).toBe('cat-health');
    expect(predictCategoryFromSignals({ purpose: 'Jio Fiber recharge' }).categoryId).toBe('cat-bills');
    expect(predictCategoryFromSignals({ purpose: 'Flat rent' }).categoryId).toBe('cat-household');
    expect(predictCategoryFromSignals({ merchant: 'BookMyShow' }).categoryId).toBe('cat-entertainment');
    expect(predictCategoryFromSignals({ merchant: 'Zudio' }).categoryId).toBe('cat-shopping');
  });

  test('prioritizes user-created custom categories', () => {
    const custom: Category[] = [
      {
        id: 'cat-pets',
        ownerUserId: 'u1',
        name: 'Pets',
        icon: 'heart',
        color: '#0F766E',
        isDefault: false,
        createdAt: '2027-01-01T00:00:00.000Z',
      },
    ];
    const pred = predictCategoryFromSignals({
      purpose: 'Bought pets food',
      customCategories: custom,
    });
    expect(pred.categoryId).toBe('cat-pets');
    expect(pred.source).toBe('custom_category');
  });
});
