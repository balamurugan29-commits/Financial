import { CURRENCIES } from './constants.js';

/**
 * Convert major currency amount (number or numeric string with up to 2 decimals)
 * to integer minor units (e.g. paise / cents) without floating-point precision loss.
 */
export function majorToMinor(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Invalid monetary amount');
    }
    const str = value.toFixed(2);
    return majorToMinor(str);
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^-?\d+(\.\d{1,2})?$/.test(trimmed)) {
      throw new Error('Amount must have at most 2 decimal places');
    }
    const negative = trimmed.startsWith('-');
    const unsigned = negative ? trimmed.slice(1) : trimmed;
    const [whole, frac = ''] = unsigned.split('.');
    const paddedFrac = frac.padEnd(2, '0');
    const minor = Number(whole) * 100 + Number(paddedFrac);
    if (!Number.isSafeInteger(minor)) {
      throw new Error('Monetary amount out of safe range');
    }
    return negative ? -minor : minor;
  }

  throw new Error('Invalid monetary amount');
}

/**
 * Convert integer minor units to major currency number rounded to 2 decimals.
 */
export function minorToMajor(minor) {
  if (typeof minor !== 'number' || !Number.isFinite(minor)) {
    return 0;
  }
  return Number((minor / 100).toFixed(2));
}

/**
 * Format integer minor units into a localized currency string.
 */
export function formatMinorCurrency(minor, currencyCode = 'INR') {
  const cfg = CURRENCIES[currencyCode] || CURRENCIES.INR;
  const major = minorToMajor(minor);
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(major);
}
