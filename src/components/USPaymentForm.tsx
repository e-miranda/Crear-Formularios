import React, { useState, useMemo } from 'react';
import {
  CreditCard,
  Building2,
  Smartphone,
  Wallet,
  Lock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  QrCode,
  Landmark,
  Copy,
  Check,
} from 'lucide-react';
import { SavedPaymentMethod, USPaymentMethodType } from '../types';
import { US_STATES } from '../mockData';
import {
  detectCardBrand,
  formatCardNumber,
  formatExpiry,
  getCardBrandDisplayName,
  isValidExpiry,
  isValidLuhn,
  isValidUSRoutingNumber,
  isValidUSZip,
} from '../utils/paymentValidation';
import { CardBrandBadge, USMethodBadge } from './PaymentBrandBadges';

interface USPaymentFormProps {
  amountUsd: number;
  intervalLabel: string;
  acceptedMethods?: USPaymentMethodType[];
  savedMethods?: SavedPaymentMethod[];
  defaultHolderName?: string;
  defaultEmail?: string;
  submitLabel?: string;
  showSaveOption?: boolean;
  isAddingMethodOnly?: boolean;
  onCompletePayment: (result: {
    method: SavedPaymentMethod;
    saveToVault: boolean;
  }) => void;
  onCancel?: () => void;
}

const ALL_US_METHODS: USPaymentMethodType[] = [
  'card',
  'qr_pay',
  'bank_transfer',
  'ach',
  'apple_pay',
  'google_pay',
  'paypal',
  'venmo',
  'cash_app',
];

export const USPaymentForm: React.FC<USPaymentFormProps> = ({
  amountUsd,
  intervalLabel,
  acceptedMethods = ALL_US_METHODS,
  savedMethods = [],
  defaultHolderName = '',
  defaultEmail = '',
  submitLabel,
  showSaveOption = true,
  isAddingMethodOnly = false,
  onCompletePayment,
  onCancel,
}) => {
  const availableSaved = savedMethods.filter((m) => acceptedMethods.includes(m.type));
  const [useSavedId, setUseSavedId] = useState<string>(
    !isAddingMethodOnly && availableSaved.length > 0
      ? (availableSaved.find((m) => m.isDefault) || availableSaved[0]).id
      : 'new'
  );

  const [selectedType, setSelectedType] = useState<USPaymentMethodType>(
    acceptedMethods[0] || 'card'
  );

  // Card fields (never persisted raw)
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [holderName, setHolderName] = useState(defaultHolderName);
  const [billingState, setBillingState] = useState('FL');
  const [billingZip, setBillingZip] = useState('');

  // ACH fields (never persisted raw)
  const [bankName, setBankName] = useState('Bank of America');
  const [routingNumber, setRoutingNumber] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountType, setAccountType] = useState<'checking' | 'savings'>('checking');
  const [achMandateAccepted, setAchMandateAccepted] = useState(false);

  // QR Pay fields
  const [qrNetwork, setQrNetwork] = useState<'Zelle QR' | 'FedNow QR' | 'PayPal QR' | 'Banco QR'>('Zelle QR');
  const [qrReference, setQrReference] = useState('');
  const [qrConfirmed, setQrConfirmed] = useState(false);

  // Bank Deposit / Abono a Cuenta fields
  const [depositSenderBank, setDepositSenderBank] = useState('');
  const [depositReference, setDepositReference] = useState('');
  const [depositDate, setDepositDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [depositConfirmed, setDepositConfirmed] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);

  // US Digital Wallets fields
  const [paypalEmail, setPaypalEmail] = useState(defaultEmail);
  const [venmoHandle, setVenmoHandle] = useState('');
  const [cashAppTag, setCashAppTag] = useState('');
  const [walletAuthorized, setWalletAuthorized] = useState(false);

  const [saveToVault, setSaveToVault] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const qrOrderCode = useMemo(
    () => `QR-FC-${Math.floor(100000 + Math.random() * 900000)}`,
    []
  );

  const detectedBrand = detectCardBrand(cardNumber);

  const clearError = (key: string) => {
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();

    // Case 1: Using an existing tokenized saved payment method
    if (useSavedId !== 'new' && !isAddingMethodOnly) {
      const found = availableSaved.find((m) => m.id === useSavedId);
      if (found) {
        onCompletePayment({ method: found, saveToVault: false });
        return;
      }
    }

    const nextErrors: Record<string, string> = {};

    if (selectedType === 'card') {
      if (!holderName.trim()) nextErrors.holderName = 'Ingresa el nombre tal como aparece en la tarjeta.';
      if (!isValidLuhn(cardNumber)) {
        nextErrors.cardNumber = 'Número de tarjeta inválido (verificación Luhn fallida).';
      }
      const expCheck = isValidExpiry(expiry);
      if (!expCheck.valid) {
        nextErrors.expiry = 'Fecha de vencimiento inválida o expirada (MM/AA).';
      }
      const requiredCvcLen = detectedBrand === 'amex' ? 4 : 3;
      if (cvc.replace(/\D/g, '').length !== requiredCvcLen) {
        nextErrors.cvc = `El código CVC debe tener ${requiredCvcLen} dígitos.`;
      }
      if (!isValidUSZip(billingZip)) {
        nextErrors.billingZip = 'Ingresa un ZIP Code válido de EE. UU. (ej. 33131 o 10001-1234).';
      }

      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }

      const digits = cardNumber.replace(/\D/g, '');
      const last4 = digits.slice(-4);
      const brandName = getCardBrandDisplayName(detectedBrand);

      // Tokenize immediately: discard PAN and CVV
      const tokenized: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'card',
        label: `${brandName} •••• ${last4}`,
        brand: detectedBrand,
        last4,
        expMonth: expCheck.month,
        expYear: expCheck.year,
        holderName: holderName.trim(),
        billingZip: billingZip.trim(),
        billingState,
        isDefault: isAddingMethodOnly,
        createdAt: new Date().toISOString(),
      };

      onCompletePayment({ method: tokenized, saveToVault });
      return;
    }

    if (selectedType === 'ach') {
      if (!holderName.trim()) nextErrors.holderName = 'Ingresa el titular de la cuenta bancaria.';
      if (!bankName.trim()) nextErrors.bankName = 'Indica el nombre del banco en EE. UU.';
      if (!isValidUSRoutingNumber(routingNumber)) {
        nextErrors.routingNumber = 'Routing Number (ABA) de 9 dígitos inválido.';
      }
      const cleanAcct = accountNumber.replace(/\D/g, '');
      if (cleanAcct.length < 6 || cleanAcct.length > 17) {
        nextErrors.accountNumber = 'Número de cuenta inválido (6 a 17 dígitos).';
      }
      if (!isValidUSZip(billingZip)) {
        nextErrors.billingZip = 'Ingresa un ZIP Code válido de EE. UU.';
      }
      if (!achMandateAccepted) {
        nextErrors.achMandate = 'Debes autorizar el débito ACH recurrente (NACHA).';
      }

      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }

      const last4 = cleanAcct.slice(-4);
      const tokenized: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'ach',
        label: `${bankName.trim()} (${accountType === 'checking' ? 'Checking' : 'Savings'}) •••• ${last4}`,
        bankName: bankName.trim(),
        accountType,
        last4,
        holderName: holderName.trim(),
        billingZip: billingZip.trim(),
        billingState,
        isDefault: isAddingMethodOnly,
        createdAt: new Date().toISOString(),
      };

      onCompletePayment({ method: tokenized, saveToVault });
      return;
    }

    if (selectedType === 'paypal') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paypalEmail.trim())) {
        nextErrors.paypalEmail = 'Ingresa un correo válido vinculado a tu cuenta PayPal.';
      }
      if (!walletAuthorized) {
        nextErrors.walletAuth = 'Confirma la autorización de pago con PayPal.';
      }
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }
      const tokenized: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'paypal',
        label: `PayPal (${paypalEmail.trim()})`,
        walletHandle: paypalEmail.trim(),
        holderName: holderName.trim() || paypalEmail.trim(),
        isDefault: isAddingMethodOnly,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: tokenized, saveToVault });
      return;
    }

    if (selectedType === 'venmo') {
      const cleanHandle = venmoHandle.trim().startsWith('@')
        ? venmoHandle.trim()
        : `@${venmoHandle.trim()}`;
      if (cleanHandle.length < 3) {
        nextErrors.venmoHandle = 'Ingresa tu usuario de Venmo (ej. @john-doe).';
      }
      if (!walletAuthorized) {
        nextErrors.walletAuth = 'Confirma la autorización con Venmo.';
      }
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }
      const tokenized: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'venmo',
        label: `Venmo (${cleanHandle})`,
        walletHandle: cleanHandle,
        holderName: holderName.trim() || cleanHandle,
        isDefault: isAddingMethodOnly,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: tokenized, saveToVault });
      return;
    }

    if (selectedType === 'cash_app') {
      const cleanTag = cashAppTag.trim().startsWith('$')
        ? cashAppTag.trim()
        : `$${cashAppTag.trim()}`;
      if (cleanTag.length < 3) {
        nextErrors.cashAppTag = 'Ingresa tu $Cashtag de Cash App (ej. $EmpresaUS).';
      }
      if (!walletAuthorized) {
        nextErrors.walletAuth = 'Confirma la autorización con Cash App Pay.';
      }
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }
      const tokenized: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'cash_app',
        label: `Cash App (${cleanTag})`,
        walletHandle: cleanTag,
        holderName: holderName.trim() || cleanTag,
        isDefault: isAddingMethodOnly,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: tokenized, saveToVault });
      return;
    }

    if (selectedType === 'qr_pay') {
      if (!qrConfirmed && !qrReference.trim()) {
        nextErrors.qrPay = 'Escanea el código QR y confirma el pago o ingresa el código de referencia.';
      }
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }
      const ref = qrReference.trim() || qrOrderCode;
      const tokenized: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'qr_pay',
        label: `Pago QR (${qrNetwork}) • ${ref}`,
        walletHandle: ref,
        holderName: holderName.trim() || defaultHolderName || 'Pagador QR',
        isDefault: isAddingMethodOnly,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: tokenized, saveToVault });
      return;
    }

    if (selectedType === 'bank_transfer') {
      if (!depositSenderBank.trim()) {
        nextErrors.depositSenderBank = 'Indica el banco desde donde realizaste el abono o depósito.';
      }
      if (depositReference.trim().length < 4) {
        nextErrors.depositReference = 'Ingresa el número de boleta o referencia de transferencia (mín. 4 caracteres).';
      }
      if (!depositConfirmed) {
        nextErrors.depositConfirmed = 'Marca la confirmación del abono bancario realizado.';
      }
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }
      const refClean = depositReference.trim();
      const tokenized: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'bank_transfer',
        label: `Abono Bancario (${depositSenderBank.trim()}) • Ref ${refClean}`,
        bankName: depositSenderBank.trim(),
        walletHandle: refClean,
        holderName: holderName.trim() || defaultHolderName || 'Titular Abono',
        isDefault: isAddingMethodOnly,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: tokenized, saveToVault });
      return;
    }

    // Apple Pay or Google Pay express tokenization
    if (!walletAuthorized) {
      setErrors({ walletAuth: 'Presiona el botón de autorización biométrica / Express Checkout para continuar.' });
      return;
    }

    const walletLabel = selectedType === 'apple_pay' ? 'Apple Pay' : 'Google Pay';
    const tokenized: SavedPaymentMethod = {
      id: `pm-${Date.now()}`,
      type: selectedType,
      label: `${walletLabel} Express (${defaultEmail || 'Wallet USA'})`,
      walletHandle: defaultEmail || 'Express Token',
      holderName: holderName.trim() || defaultHolderName || 'Titular Express',
      isDefault: isAddingMethodOnly,
      createdAt: new Date().toISOString(),
    };
    onCompletePayment({ method: tokenized, saveToVault });
  };

  const methodTabs: { id: USPaymentMethodType; label: string; sub: string; icon: React.ReactNode }[] = [
    {
      id: 'card',
      label: 'Tarjeta USA',
      sub: 'Visa, MC, Amex, Discover',
      icon: <CreditCard className="w-4 h-4" />,
    },
    {
      id: 'qr_pay',
      label: 'Pago con QR',
      sub: 'Zelle / FedNow / PayPal QR',
      icon: <QrCode className="w-4 h-4" />,
    },
    {
      id: 'bank_transfer',
      label: 'Abono a Cuenta',
      sub: 'Depósito / Wire Banco',
      icon: <Landmark className="w-4 h-4" />,
    },
    {
      id: 'ach',
      label: 'ACH Banco USA',
      sub: 'Checking / Savings',
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      id: 'apple_pay',
      label: 'Apple Pay',
      sub: 'Express Wallet',
      icon: <Smartphone className="w-4 h-4" />,
    },
    {
      id: 'google_pay',
      label: 'Google Pay',
      sub: 'Express Wallet',
      icon: <Smartphone className="w-4 h-4" />,
    },
    {
      id: 'paypal',
      label: 'PayPal',
      sub: 'Cuenta PayPal USA',
      icon: <Wallet className="w-4 h-4" />,
    },
    {
      id: 'venmo',
      label: 'Venmo',
      sub: 'Popular en EE. UU.',
      icon: <Wallet className="w-4 h-4" />,
    },
    {
      id: 'cash_app',
      label: 'Cash App Pay',
      sub: '$Cashtag USA',
      icon: <Wallet className="w-4 h-4" />,
    },
  ];

  const visibleTabs = methodTabs.filter((t) => acceptedMethods.includes(t.id));

  return (
    <form onSubmit={handleConfirm} className="space-y-4">
      {/* Saved Payment Methods selector (when paying and saved methods exist) */}
      {!isAddingMethodOnly && availableSaved.length > 0 && (
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Métodos Guardados
          </label>
          <div className="grid grid-cols-1 gap-2">
            {availableSaved.map((pm) => {
              const selected = useSavedId === pm.id;
              return (
                <label
                  key={pm.id}
                  onClick={() => setUseSavedId(pm.id)}
                  className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                    selected
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="savedMethod"
                      checked={selected}
                      onChange={() => setUseSavedId(pm.id)}
                      className="w-4 h-4 text-slate-900"
                    />
                    <USMethodBadge type={pm.type} brand={pm.brand} />
                    <div>
                      <div className="text-xs font-bold text-slate-900">{pm.label}</div>
                      <div className="text-[11px] text-slate-500">
                        {pm.holderName}
                        {pm.expMonth && pm.expYear ? ` • Exp. ${pm.expMonth}/${pm.expYear}` : ''}
                        {pm.billingState ? ` • ${pm.billingState} ${pm.billingZip || ''}` : ''}
                      </div>
                    </div>
                  </div>
                  {pm.isDefault && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                      Predeterminado
                    </span>
                  )}
                </label>
              );
            })}

            <label
              onClick={() => setUseSavedId('new')}
              className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                useSavedId === 'new'
                  ? 'border-slate-900 bg-slate-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="savedMethod"
                checked={useSavedId === 'new'}
                onChange={() => setUseSavedId('new')}
                className="w-4 h-4 text-slate-900"
              />
              <span className="text-xs font-bold text-slate-800">
                + Usar otro método de pago (Tarjeta, Pago QR, Abono Banco, ACH, Billeteras USA)
              </span>
            </label>
          </div>
        </div>
      )}

      {/* New Payment Method Form */}
      {(useSavedId === 'new' || isAddingMethodOnly || availableSaved.length === 0) && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-blue-800 uppercase tracking-wider mb-2">
              Selecciona Método de Pago
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {visibleTabs.map((tab) => {
                const active = selectedType === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setSelectedType(tab.id);
                      setErrors({});
                      setWalletAuthorized(false);
                      setQrConfirmed(false);
                    }}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      {tab.icon}
                      <span className="truncate">{tab.label}</span>
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 truncate ${
                        active ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {tab.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card Form: Visa, Mastercard, American Express, Discover */}
          {selectedType === 'card' && (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-800">
                  Tarjeta de Crédito o Débito (Red EE. UU.)
                </span>
                <div className="flex items-center gap-1.5">
                  <CardBrandBadge brand="visa" className={detectedBrand === 'visa' ? 'ring-2 ring-slate-900' : ''} />
                  <CardBrandBadge brand="mastercard" className={detectedBrand === 'mastercard' ? 'ring-2 ring-slate-900' : ''} />
                  <CardBrandBadge brand="amex" className={detectedBrand === 'amex' ? 'ring-2 ring-slate-900' : ''} />
                  <CardBrandBadge brand="discover" className={detectedBrand === 'discover' ? 'ring-2 ring-slate-900' : ''} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre en la Tarjeta
                </label>
                <input
                  type="text"
                  placeholder="Ej. Carlos Mendoza"
                  value={holderName}
                  onChange={(e) => {
                    setHolderName(e.target.value);
                    clearError('holderName');
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
                {errors.holderName && (
                  <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.holderName}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Número de Tarjeta
                  </label>
                  {detectedBrand !== 'unknown' && (
                    <span className="text-[11px] font-bold text-slate-800">
                      Detectada: {getCardBrandDisplayName(detectedBrand)}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    placeholder="4532 •••• •••• ••••"
                    value={cardNumber}
                    onChange={(e) => {
                      setCardNumber(formatCardNumber(e.target.value));
                      clearError('cardNumber');
                    }}
                    className="w-full pl-9 pr-20 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <div className="absolute right-2.5 top-1.5">
                    <CardBrandBadge brand={detectedBrand} />
                  </div>
                </div>
                {errors.cardNumber && (
                  <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.cardNumber}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vencimiento
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="MM/AA"
                    maxLength={5}
                    value={expiry}
                    onChange={(e) => {
                      setExpiry(formatExpiry(e.target.value));
                      clearError('expiry');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.expiry && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.expiry}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CVC / CVV
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    placeholder={detectedBrand === 'amex' ? '4 dígitos' : '3 dígitos'}
                    maxLength={detectedBrand === 'amex' ? 4 : 3}
                    value={cvc}
                    onChange={(e) => {
                      setCvc(e.target.value.replace(/\D/g, ''));
                      clearError('cvc');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.cvc && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.cvc}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estado (USA)
                  </label>
                  <select
                    value={billingState}
                    onChange={(e) => setBillingState(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  >
                    {US_STATES.map((st) => (
                      <option key={st.code} value={st.code}>
                        {st.code} - {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ZIP Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="33131"
                    maxLength={10}
                    value={billingZip}
                    onChange={(e) => {
                      setBillingZip(e.target.value);
                      clearError('billingZip');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.billingZip && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.billingZip}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ACH Direct Debit Form */}
          {selectedType === 'ach' && (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-800">
                  Débito Directo Bancario ACH (Red Bancaria EE. UU.)
                </span>
                <USMethodBadge type="ach" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Titular de la Cuenta (Individual o LLC/Inc.)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. FormCraft Enterprise LLC"
                    value={holderName}
                    onChange={(e) => {
                      setHolderName(e.target.value);
                      clearError('holderName');
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.holderName && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.holderName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Banco en EE. UU.
                  </label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  >
                    <option value="JPMorgan Chase Bank, N.A.">JPMorgan Chase Bank, N.A.</option>
                    <option value="Bank of America">Bank of America</option>
                    <option value="Wells Fargo">Wells Fargo</option>
                    <option value="Citibank">Citibank</option>
                    <option value="Capital One">Capital One</option>
                    <option value="Mercury / Evolve Bank">Mercury / Evolve Bank</option>
                    <option value="U.S. Bank">U.S. Bank</option>
                    <option value="Otro Banco USA (ACH)">Otro Banco USA (ACH)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ABA Routing Number (9 dígitos)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="021000021"
                    maxLength={9}
                    value={routingNumber}
                    onChange={(e) => {
                      setRoutingNumber(e.target.value.replace(/\D/g, ''));
                      clearError('routingNumber');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Ej. válido: 021000021 (Chase)</p>
                  {errors.routingNumber && (
                    <p className="text-[11px] text-red-600 mt-0.5">{errors.routingNumber}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Número de Cuenta
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="1234567890"
                    maxLength={17}
                    value={accountNumber}
                    onChange={(e) => {
                      setAccountNumber(e.target.value.replace(/\D/g, ''));
                      clearError('accountNumber');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.accountNumber && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.accountNumber}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo de Cuenta
                  </label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as 'checking' | 'savings')}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  >
                    <option value="checking">Checking (Corriente)</option>
                    <option value="savings">Savings (Ahorros)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estado (USA)
                  </label>
                  <select
                    value={billingState}
                    onChange={(e) => setBillingState(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  >
                    {US_STATES.map((st) => (
                      <option key={st.code} value={st.code}>
                        {st.code} - {st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ZIP Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="10017"
                    maxLength={10}
                    value={billingZip}
                    onChange={(e) => {
                      setBillingZip(e.target.value);
                      clearError('billingZip');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.billingZip && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.billingZip}</p>
                  )}
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={achMandateAccepted}
                  onChange={(e) => {
                    setAchMandateAccepted(e.target.checked);
                    clearError('achMandate');
                  }}
                  className="mt-0.5 w-4 h-4 text-slate-900 rounded"
                />
                <span className="text-[11px] text-slate-600 leading-relaxed">
                  Autorizo a FormCraft Enterprise LLC a iniciar débitos electrónicos ACH conforme a las reglas NACHA de EE. UU. para esta suscripción y futuras renovaciones según el plan elegido.
                </span>
              </label>
              {errors.achMandate && (
                <p className="text-[11px] text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {errors.achMandate}
                </p>
              )}
            </div>
          )}

          {/* PayPal / Venmo / Cash App / Apple Pay / Google Pay */}
          {(selectedType === 'paypal' ||
            selectedType === 'venmo' ||
            selectedType === 'cash_app' ||
            selectedType === 'apple_pay' ||
            selectedType === 'google_pay') && (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-800">
                  Billetera Digital EE. UU. — Autorización Instantánea
                </span>
                <USMethodBadge type={selectedType} />
              </div>

              {selectedType === 'paypal' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Correo de Cuenta PayPal
                  </label>
                  <input
                    type="email"
                    placeholder="payments@company.com"
                    value={paypalEmail}
                    onChange={(e) => {
                      setPaypalEmail(e.target.value);
                      clearError('paypalEmail');
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.paypalEmail && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.paypalEmail}</p>
                  )}
                </div>
              )}

              {selectedType === 'venmo' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Usuario de Venmo (@handle)
                  </label>
                  <input
                    type="text"
                    placeholder="@carlos-mendoza"
                    value={venmoHandle}
                    onChange={(e) => {
                      setVenmoHandle(e.target.value);
                      clearError('venmoHandle');
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.venmoHandle && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.venmoHandle}</p>
                  )}
                </div>
              )}

              {selectedType === 'cash_app' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    $Cashtag de Cash App Pay
                  </label>
                  <input
                    type="text"
                    placeholder="$EmpresaUSA"
                    value={cashAppTag}
                    onChange={(e) => {
                      setCashAppTag(e.target.value);
                      clearError('cashAppTag');
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                  />
                  {errors.cashAppTag && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.cashAppTag}</p>
                  )}
                </div>
              )}

              <div className="pt-1">
                {!walletAuthorized ? (
                  <button
                    type="button"
                    onClick={() => {
                      setWalletAuthorized(true);
                      clearError('walletAuth');
                    }}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-2 ${
                      selectedType === 'apple_pay'
                        ? 'bg-black text-white border-black hover:bg-slate-800'
                        : selectedType === 'google_pay'
                        ? 'bg-white text-slate-900 border-slate-300 hover:bg-slate-100'
                        : selectedType === 'paypal'
                        ? 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                        : selectedType === 'venmo'
                        ? 'bg-sky-600 text-white border-sky-600 hover:bg-sky-700'
                        : 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {selectedType === 'apple_pay' && 'Autorizar con Apple Pay (Touch/Face ID)'}
                      {selectedType === 'google_pay' && 'Continuar con Google Pay'}
                      {selectedType === 'paypal' && 'Conectar y Autorizar PayPal'}
                      {selectedType === 'venmo' && 'Autorizar Pago Recurrente en Venmo'}
                      {selectedType === 'cash_app' && 'Autorizar con Cash App Pay'}
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Autorización de billetera verificada y tokenizada
                    </span>
                    <button
                      type="button"
                      onClick={() => setWalletAuthorized(false)}
                      className="text-[11px] underline text-emerald-700"
                    >
                      Cambiar
                    </button>
                  </div>
                )}
                {errors.walletAuth && (
                  <p className="text-[11px] text-red-600 mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.walletAuth}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* QR CODE PAYMENT */}
          {selectedType === 'qr_pay' && (
            <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-blue-200">
                <span className="text-xs font-bold text-blue-900">
                  Pago Instantáneo con Código QR
                </span>
                <USMethodBadge type="qr_pay" />
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-4 rounded-xl border border-blue-200">
                {/* Deterministic crisp SVG QR Pattern */}
                <div className="p-3 bg-white border-2 border-blue-600 rounded-xl shrink-0">
                  <svg viewBox="0 0 100 100" className="w-32 h-32 text-slate-900" aria-label="Código QR de Pago">
                    <rect x="0" y="0" width="100" height="100" fill="white" />
                    {/* Top-left finder */}
                    <rect x="6" y="6" width="24" height="24" fill="none" stroke="#1d4ed8" strokeWidth="4" />
                    <rect x="13" y="13" width="10" height="10" fill="#1d4ed8" />
                    {/* Top-right finder */}
                    <rect x="70" y="6" width="24" height="24" fill="none" stroke="#1d4ed8" strokeWidth="4" />
                    <rect x="77" y="13" width="10" height="10" fill="#1d4ed8" />
                    {/* Bottom-left finder */}
                    <rect x="6" y="70" width="24" height="24" fill="none" stroke="#1d4ed8" strokeWidth="4" />
                    <rect x="13" y="77" width="10" height="10" fill="#1d4ed8" />
                    {/* Data modules */}
                    <rect x="38" y="8" width="6" height="6" fill="currentColor" />
                    <rect x="50" y="8" width="12" height="6" fill="currentColor" />
                    <rect x="38" y="20" width="12" height="6" fill="currentColor" />
                    <rect x="56" y="20" width="6" height="12" fill="currentColor" />
                    <rect x="8" y="38" width="6" height="12" fill="currentColor" />
                    <rect x="20" y="44" width="12" height="6" fill="currentColor" />
                    <rect x="38" y="38" width="24" height="24" rx="3" fill="#059669" />
                    <text x="50" y="53" textAnchor="middle" fill="white" fontSize="9" fontWeight="bold">QR</text>
                    <rect x="68" y="38" width="6" height="12" fill="currentColor" />
                    <rect x="80" y="38" width="12" height="6" fill="currentColor" />
                    <rect x="74" y="56" width="18" height="6" fill="currentColor" />
                    <rect x="38" y="68" width="12" height="6" fill="currentColor" />
                    <rect x="56" y="74" width="6" height="18" fill="currentColor" />
                    <rect x="70" y="70" width="10" height="10" fill="#dc2626" />
                    <rect x="86" y="70" width="8" height="14" fill="currentColor" />
                    <rect x="70" y="86" width="18" height="8" fill="currentColor" />
                    <rect x="38" y="82" width="12" height="10" fill="currentColor" />
                  </svg>
                </div>

                <div className="flex-1 space-y-2.5 w-full">
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase">Comercio</span>
                    <div className="text-xs font-bold text-slate-900">FormCraft Enterprise LLC</div>
                  </div>
                  <div className="flex items-center justify-between bg-blue-50 px-3 py-2 rounded-lg border border-blue-200">
                    <span className="text-xs font-semibold text-blue-900">Monto a Pagar:</span>
                    <span className="text-sm font-extrabold text-blue-700">
                      ${isAddingMethodOnly ? '0.00' : amountUsd.toFixed(2)} USD
                    </span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Red QR Compatible
                    </label>
                    <select
                      value={qrNetwork}
                      onChange={(e) => setQrNetwork(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                    >
                      <option value="Zelle QR">Zelle QR (Bancos EE. UU.)</option>
                      <option value="FedNow QR">FedNow Instant QR</option>
                      <option value="PayPal QR">PayPal QR</option>
                      <option value="Banco QR">App Bancaria QR</option>
                    </select>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    ID Orden QR: <strong className="text-slate-900">{qrOrderCode}</strong>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    N.º de Referencia / Operación QR (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder={qrOrderCode}
                    value={qrReference}
                    onChange={(e) => {
                      setQrReference(e.target.value);
                      clearError('qrPay');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => {
                      setQrConfirmed(true);
                      if (!qrReference) setQrReference(qrOrderCode);
                      clearError('qrPay');
                    }}
                    className={`w-full py-2 px-3 rounded-md text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 ${
                      qrConfirmed
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{qrConfirmed ? 'Pago QR Escaneado y Confirmado' : 'Confirmar Escaneo QR'}</span>
                  </button>
                </div>
              </div>
              {errors.qrPay && (
                <p className="text-[11px] text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {errors.qrPay}
                </p>
              )}
            </div>
          )}

          {/* BANK ACCOUNT DEPOSIT / ABONO A CUENTA */}
          {selectedType === 'bank_transfer' && (
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-emerald-200">
                <span className="text-xs font-bold text-emerald-900">
                  Abono o Transferencia Directa a Cuenta Bancaria
                </span>
                <USMethodBadge type="bank_transfer" />
              </div>

              <div className="bg-white p-3.5 rounded-lg border border-emerald-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Datos de la Cuenta Receptora (USD)</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('FormCraft Enterprise LLC | Bank of America | Routing: 021000021 | Cuenta: 4830-9912-8841');
                      setCopiedAccount(true);
                      setTimeout(() => setCopiedAccount(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px] hover:bg-emerald-100"
                  >
                    {copiedAccount ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedAccount ? 'Copiado' : 'Copiar Datos'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Banco Destino:</span>
                    <strong className="text-slate-900">Bank of America, N.A. (USA)</strong>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Beneficiario / Titular:</span>
                    <strong className="text-slate-900">FormCraft Enterprise LLC</strong>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Número de Cuenta (Checking):</span>
                    <strong className="text-slate-900 font-mono">4830-9912-8841</strong>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">ABA Routing / SWIFT Wire:</span>
                    <strong className="text-slate-900 font-mono">021000021 / BOFAUS3N</strong>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Banco Emisor / Ventanilla
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Chase / Wells Fargo / BCP"
                    value={depositSenderBank}
                    onChange={(e) => {
                      setDepositSenderBank(e.target.value);
                      clearError('depositSenderBank');
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-emerald-600"
                  />
                  {errors.depositSenderBank && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.depositSenderBank}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    N.º de Boleta / Referencia de Abono
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. DEP-904821"
                    value={depositReference}
                    onChange={(e) => {
                      setDepositReference(e.target.value);
                      clearError('depositReference');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-emerald-600"
                  />
                  {errors.depositReference && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.depositReference}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha del Abono
                  </label>
                  <input
                    type="date"
                    value={depositDate}
                    onChange={(e) => setDepositDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-emerald-200 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={depositConfirmed}
                  onChange={(e) => {
                    setDepositConfirmed(e.target.checked);
                    clearError('depositConfirmed');
                  }}
                  className="mt-0.5 w-4 h-4 text-emerald-600 rounded"
                />
                <span className="text-[11px] text-slate-700">
                  Confirmo que he realizado el abono / transferencia por <strong>${isAddingMethodOnly ? '0.00' : amountUsd.toFixed(2)} USD</strong> a la cuenta bancaria indicada con la referencia ingresada.
                </span>
              </label>
              {errors.depositConfirmed && (
                <p className="text-[11px] text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {errors.depositConfirmed}
                </p>
              )}
            </div>
          )}

          {showSaveOption && !isAddingMethodOnly && (
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToVault}
                onChange={(e) => setSaveToVault(e.target.checked)}
                className="w-3.5 h-3.5 text-blue-600 rounded"
              />
              <span>Guardar método tokenizado para renovaciones automáticas (sin almacenar CVV)</span>
            </label>
          )}
        </div>
      )}

      {/* Security Notice & Action Bar */}
      <div className="pt-2 border-t border-slate-200 space-y-3">
        <div className="flex items-center justify-between text-[11px] text-slate-600 bg-blue-50/70 px-3 py-2 rounded-md border border-blue-200">
          <span className="flex items-center gap-1.5 font-medium text-blue-900">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Tokenización Segura • Solo se conservan referencias y últimos 4 dígitos
          </span>
          <span className="font-bold text-blue-900">
            {isAddingMethodOnly ? 'Verificación $0.00 USD' : `$${amountUsd.toFixed(2)} USD / ${intervalLabel}`}
          </span>
        </div>

        <div className="flex items-center justify-end gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 transition-colors"
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md border border-emerald-700 transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>
              {submitLabel ||
                (isAddingMethodOnly
                  ? 'Guardar Método de Pago'
                  : `Pagar $${amountUsd.toFixed(2)} USD y Activar`)}
            </span>
          </button>
        </div>
      </div>
    </form>
  );
};
