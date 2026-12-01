import { CardBrand, USPaymentMethodType } from '../types';

/**
 * Detects US credit/debit card network based on BIN / IIN prefix.
 */
export function detectCardBrand(rawNumber: string): CardBrand {
  const digits = rawNumber.replace(/\D/g, '');
  if (!digits) return 'unknown';

  // Visa: starts with 4
  if (/^4/.test(digits)) return 'visa';

  // American Express: starts with 34 or 37
  if (/^3[47]/.test(digits)) return 'amex';

  // Mastercard: 51-55 or 2221-2720
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)) {
    return 'mastercard';
  }

  // Discover: 6011, 65, 644-649, 622126-622925
  if (/^(6011|65|64[4-9]|622)/.test(digits)) {
    return 'discover';
  }

  return 'unknown';
}

/**
 * Formats a card number with proper spacing (4-6-5 for Amex, 4-4-4-4 for others).
 */
export function formatCardNumber(rawNumber: string): string {
  const digits = rawNumber.replace(/\D/g, '');
  const brand = detectCardBrand(digits);

  if (brand === 'amex') {
    const trimmed = digits.slice(0, 15);
    const p1 = trimmed.slice(0, 4);
    const p2 = trimmed.slice(4, 10);
    const p3 = trimmed.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(' ');
  }

  const trimmed = digits.slice(0, 16);
  return trimmed.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/**
 * Luhn algorithm check for credit/debit card numbers.
 */
export function isValidLuhn(rawNumber: string): boolean {
  const digits = rawNumber.replace(/\D/g, '');
  const brand = detectCardBrand(digits);

  if (brand === 'amex') {
    if (digits.length !== 15) return false;
  } else if (digits.length < 13 || digits.length > 19) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits[i], 10);
    if (Number.isNaN(digit)) return false;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Formats MM/YY expiration input.
 */
export function formatExpiry(rawExpiry: string): string {
  const digits = rawExpiry.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

/**
 * Validates MM/YY expiration date against current date.
 */
export function isValidExpiry(expiry: string): { valid: boolean; month: string; year: string } {
  const match = expiry.match(/^(\d{2})\/(\d{2})$/);
  if (!match) return { valid: false, month: '', year: '' };

  const month = parseInt(match[1], 10);
  const year = parseInt(match[2], 10);

  if (month < 1 || month > 12) return { valid: false, month: '', year: '' };

  const now = new Date();
  const currentYear = now.getFullYear() % 100;
  const currentMonth = now.getMonth() + 1;

  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { valid: false, month: '', year: '' };
  }

  return { valid: true, month: match[1], year: match[2] };
}

/**
 * Validates US ABA 9-digit bank routing number using the official checksum.
 */
export function isValidUSRoutingNumber(routing: string): boolean {
  const digits = routing.replace(/\D/g, '');
  if (digits.length !== 9) return false;

  const d = digits.split('').map((n) => parseInt(n, 10));
  const checksum =
    3 * (d[0] + d[3] + d[6]) +
    7 * (d[1] + d[4] + d[7]) +
    (d[2] + d[5] + d[8]);

  return checksum !== 0 && checksum % 10 === 0;
}

/**
 * Validates US 5-digit or ZIP+4 postal code.
 */
export function isValidUSZip(zip: string): boolean {
  return /^\d{5}(-\d{4})?$/.test(zip.trim());
}

export function getCardBrandDisplayName(brand?: CardBrand): string {
  switch (brand) {
    case 'visa':
      return 'Visa';
    case 'mastercard':
      return 'Mastercard';
    case 'amex':
      return 'American Express';
    case 'discover':
      return 'Discover';
    default:
      return 'Tarjeta';
  }
}

export function getUSPaymentMethodLabel(type: USPaymentMethodType): string {
  switch (type) {
    case 'card':
      return 'Tarjeta (Visa / MC / Amex / Discover)';
    case 'ach':
      return 'ACH Direct Debit (Banco USA)';
    case 'qr_pay':
      return 'Pago con Código QR (Zelle / FedNow / PayPal QR)';
    case 'bank_transfer':
      return 'Abono / Depósito a Cuenta Bancaria';
    case 'apple_pay':
      return 'Apple Pay';
    case 'google_pay':
      return 'Google Pay';
    case 'paypal':
      return 'PayPal';
    case 'venmo':
      return 'Venmo';
    case 'cash_app':
      return 'Cash App Pay';
  }
}
