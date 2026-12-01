import React from 'react';
import { CardBrand, USPaymentMethodType } from '../types';

export const CardBrandBadge: React.FC<{ brand?: CardBrand; className?: string }> = ({
  brand = 'unknown',
  className = '',
}) => {
  switch (brand) {
    case 'visa':
      return (
        <span
          className={`inline-flex items-center justify-center px-2 py-0.5 rounded border border-slate-200 bg-white text-[10px] font-black tracking-tight text-blue-900 ${className}`}
        >
          VISA
        </span>
      );
    case 'mastercard':
      return (
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-200 bg-white text-[10px] font-bold text-slate-800 ${className}`}
        >
          <span className="flex items-center -space-x-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block opacity-90" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block opacity-90" />
          </span>
          <span>MC</span>
        </span>
      );
    case 'amex':
      return (
        <span
          className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded border border-sky-700 bg-sky-700 text-[10px] font-extrabold tracking-tight text-white ${className}`}
        >
          AMEX
        </span>
      );
    case 'discover':
      return (
        <span
          className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded border border-orange-300 bg-orange-50 text-[10px] font-extrabold tracking-tight text-orange-700 ${className}`}
        >
          DISCOVER
        </span>
      );
    default:
      return (
        <span
          className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded border border-slate-200 bg-slate-100 text-[10px] font-bold text-slate-600 ${className}`}
        >
          CARD
        </span>
      );
  }
};

export const USMethodBadge: React.FC<{ type: USPaymentMethodType; brand?: CardBrand }> = ({
  type,
  brand,
}) => {
  if (type === 'card') {
    return <CardBrandBadge brand={brand} />;
  }

  const badgeMap: Record<Exclude<USPaymentMethodType, 'card'>, { label: string; classes: string }> = {
    ach: {
      label: 'ACH BANK',
      classes: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    },
    qr_pay: {
      label: 'PAGO QR',
      classes: 'border-blue-300 bg-blue-600 text-white',
    },
    bank_transfer: {
      label: 'ABONO BANCO',
      classes: 'border-emerald-600 bg-emerald-600 text-white',
    },
    apple_pay: {
      label: 'Apple Pay',
      classes: 'border-slate-900 bg-slate-900 text-white',
    },
    google_pay: {
      label: 'G Pay',
      classes: 'border-blue-300 bg-white text-blue-700',
    },
    paypal: {
      label: 'PayPal',
      classes: 'border-blue-300 bg-blue-50 text-blue-800',
    },
    venmo: {
      label: 'venmo',
      classes: 'border-sky-300 bg-sky-50 text-sky-700',
    },
    cash_app: {
      label: '$ Cash App',
      classes: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    },
  };

  const info = badgeMap[type];
  return (
    <span
      className={`inline-flex items-center justify-center px-2 py-0.5 rounded border text-[10px] font-bold tracking-tight ${info.classes}`}
    >
      {info.label}
    </span>
  );
};
