import { CardBrand, USPaymentMethodType } from '../types';

export function detectCardBrand(rawNumber: string): CardBrand {
  const digits = rawNumber.replace(/\D/g, '');
  if (!digits) return 'unknown';
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2(2[2-9][1-9]|2[3-9]|[3-6]|7[0-1]|720))/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  if (/^(6011|65|64[4-9]|622(12[6-9]|1[3-9]\d|[2-8]\d\d|9[01]\d|92[0-5]))/.test(digits)) return 'discover';
  return 'unknown';
}

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  const brand = detectCardBrand(digits);
  if (brand === 'amex') {
    const p1 = digits.slice(0, 4);
    const p2 = digits.slice(4, 10);
    const p3 = digits.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(' ');
  }
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function validateLuhn(rawNumber: string): boolean {
  const digits = rawNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 16) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function validateCardExpiry(monthStr: string, yearStr: string): boolean {
  const mm = parseInt(monthStr, 10);
  const yy = parseInt(yearStr, 10);
  if (Number.isNaN(mm) || Number.isNaN(yy) || mm < 1 || mm > 12) return false;
  const fullYear = yy < 100 ? 2000 + yy : yy;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return fullYear > currentYear || (fullYear === currentYear && mm >= currentMonth);
}

export function validateUSRoutingNumber(routing: string): boolean {
  const d = routing.replace(/\D/g, '');
  if (d.length !== 9) return false;
  const n = d.split('').map(Number);
  const checksum =
    3 * (n[0] + n[3] + n[6]) +
    7 * (n[1] + n[4] + n[7]) +
    1 * (n[2] + n[5] + n[8]);
  return checksum % 10 === 0;
}

export function validateUSZip(zip: string): boolean {
  return /^\d{5}(-\d{4})?$/.test(zip.trim());
}

export function getUSPaymentMethodLabel(type: USPaymentMethodType): string {
  switch (type) {
    case 'card':
      return 'Tarjeta (Visa / MC / Amex / Discover)';
    case 'ach':
      return 'Cuenta Bancaria ACH (EE. UU.)';
    case 'qr_pay':
      return 'Pago con Código QR';
    case 'bank_transfer':
      return 'Abono / Depósito Bancario';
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
    default:
      return type;
  }
}
