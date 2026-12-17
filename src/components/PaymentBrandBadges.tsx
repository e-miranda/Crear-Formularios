import React from 'react';
import { CardBrand, USPaymentMethodType } from '../types';
import { useI18n } from '../i18n/I18nContext';

export const CardBrandBadge: React.FC<{ brand: CardBrand }> = ({ brand }) => {
  switch (brand) {
    case 'visa':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-900 text-white text-[10px] font-extrabold tracking-wider">
          VISA
        </span>
      );
    case 'mastercard':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold">
          MC
        </span>
      );
    case 'amex':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-extrabold tracking-wide">
          AMEX
        </span>
      );
    case 'discover':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold tracking-wide">
          DISCOVER
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
          CARD
        </span>
      );
  }
};

export const USMethodBadge: React.FC<{
  type: USPaymentMethodType;
  brand?: CardBrand;
}> = ({ type, brand }) => {
  const { tr } = useI18n();
  if (type === 'card' && brand) {
    return <CardBrandBadge brand={brand} />;
  }

  const badgeMap: Record<USPaymentMethodType, { label: string; cls: string }> = {
    card: { label: 'CARD', cls: 'bg-blue-700 text-white' },
    ach: { label: 'ACH BANK', cls: 'bg-emerald-700 text-white' },
    qr_pay: { label: tr('PAGO QR', 'QR PAY'), cls: 'bg-blue-600 text-white' },
    bank_transfer: { label: tr('ABONO BANCO', 'BANK DEPOSIT'), cls: 'bg-emerald-600 text-white' },
    apple_pay: { label: 'Apple Pay', cls: 'bg-slate-900 text-white' },
    google_pay: { label: 'Google Pay', cls: 'bg-blue-700 text-white' },
    paypal: { label: 'PayPal', cls: 'bg-blue-800 text-white' },
    venmo: { label: 'Venmo', cls: 'bg-blue-500 text-white' },
    cash_app: { label: 'Cash App', cls: 'bg-emerald-600 text-white' },
  };

  const meta = badgeMap[type] || { label: type, cls: 'bg-slate-700 text-white' };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${meta.cls}`}>
      {meta.label}
    </span>
  );
};
