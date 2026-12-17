import React, { useState } from 'react';
import {
  CreditCard,
  Building2,
  QrCode,
  Landmark,
  Wallet,
  Lock,
  CheckCircle2,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import { SavedPaymentMethod, USPaymentMethodType } from '../types';
import { US_STATES } from '../mockData';
import {
  detectCardBrand,
  formatCardNumber,
  validateLuhn,
  validateCardExpiry,
  validateUSRoutingNumber,
  validateUSZip,
} from '../utils/paymentValidation';
import { CardBrandBadge, USMethodBadge } from './PaymentBrandBadges';
import { useI18n } from '../i18n/I18nContext';

interface USPaymentFormProps {
  amountUsd: number;
  intervalLabel: string;
  savedMethods?: SavedPaymentMethod[];
  isAddingMethodOnly?: boolean;
  defaultHolderName?: string;
  defaultEmail?: string;
  onCompletePayment: (payload: {
    method: SavedPaymentMethod;
    saveToVault: boolean;
  }) => void;
  onCancel?: () => void;
}

export const USPaymentForm: React.FC<USPaymentFormProps> = ({
  amountUsd,
  intervalLabel,
  savedMethods = [],
  isAddingMethodOnly = false,
  defaultHolderName = '',
  defaultEmail = '',
  onCompletePayment,
  onCancel,
}) => {
  const { tr } = useI18n();
  const [selectedMode, setSelectedMode] = useState<'saved' | 'new'>(
    !isAddingMethodOnly && savedMethods.length > 0 ? 'saved' : 'new'
  );
  const [selectedSavedId, setSelectedSavedId] = useState<string>(
    savedMethods.find((m) => m.isDefault)?.id || savedMethods[0]?.id || ''
  );

  const [methodType, setMethodType] = useState<USPaymentMethodType>('card');

  // Card Fields
  const [cardNumber, setCardNumber] = useState('');
  const [expMonth, setExpMonth] = useState('09');
  const [expYear, setExpYear] = useState('29');
  const [cvv, setCvv] = useState('');
  const [holderName, setHolderName] = useState(defaultHolderName);
  const [billingState, setBillingState] = useState('FL');
  const [billingZip, setBillingZip] = useState('33131');

  // ACH Fields
  const [bankName, setBankName] = useState('JPMorgan Chase Bank, N.A.');
  const [routingNumber, setRoutingNumber] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountType, setAccountType] = useState<'checking' | 'savings'>('checking');

  // QR Payment Fields
  const [qrProvider, setQrProvider] = useState<'Zelle QR' | 'FedNow QR' | 'PayPal QR' | 'Banco QR'>('Zelle QR');
  const [qrReference, setQrReference] = useState('');
  const [qrScannedConfirmed, setQrScannedConfirmed] = useState(false);

  // Bank Deposit / Transfer Fields
  const [senderBankName, setSenderBankName] = useState('');
  const [depositReference, setDepositReference] = useState('');
  const [depositDate, setDepositDate] = useState(new Date().toISOString().slice(0, 10));
  const [depositConfirmed, setDepositConfirmed] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);

  // Wallet Fields
  const [walletType, setWalletType] = useState<'apple_pay' | 'google_pay' | 'paypal' | 'venmo' | 'cash_app'>('apple_pay');
  const [walletHandle, setWalletHandle] = useState(defaultEmail);

  const [saveToVault, setSaveToVault] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const detectedBrand = detectCardBrand(cardNumber);

  const copyBankAccount = () => {
    navigator.clipboard?.writeText('4830-9912-8841');
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedMode === 'saved' && !isAddingMethodOnly) {
      const found = savedMethods.find((m) => m.id === selectedSavedId);
      if (!found) {
        setErrorMsg(tr('Selecciona un método de pago guardado.', 'Please select a saved payment method.'));
        return;
      }
      onCompletePayment({ method: found, saveToVault: false });
      return;
    }

    if (!holderName.trim()) {
      setErrorMsg(tr('Ingresa el nombre del titular.', 'Please enter the account holder name.'));
      return;
    }

    if (methodType === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (!validateLuhn(digits)) {
        setErrorMsg(tr('El número de tarjeta ingresado no es válido.', 'The card number entered is invalid.'));
        return;
      }
      if (!validateCardExpiry(expMonth, expYear)) {
        setErrorMsg(tr('La fecha de expiración está vencida o es inválida.', 'The expiration date is expired or invalid.'));
        return;
      }
      if (cvv.trim().length < 3 || cvv.trim().length > 4) {
        setErrorMsg(tr('Ingresa un código CVV/CVC válido (3 o 4 dígitos).', 'Enter a valid CVV/CVC code (3 or 4 digits).'));
        return;
      }
      if (!validateUSZip(billingZip)) {
        setErrorMsg(tr('Ingresa un código postal (ZIP) válido de EE. UU. (ej. 33131).', 'Enter a valid US ZIP code (e.g. 33131).'));
        return;
      }
      const last4 = digits.slice(-4);
      const brandLabel =
        detectedBrand === 'visa'
          ? 'Visa'
          : detectedBrand === 'mastercard'
          ? 'Mastercard'
          : detectedBrand === 'amex'
          ? 'Amex'
          : detectedBrand === 'discover'
          ? 'Discover'
          : tr('Tarjeta', 'Card');

      const newMethod: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'card',
        label: `${brandLabel} •••• ${last4}`,
        brand: detectedBrand,
        last4,
        expMonth,
        expYear,
        holderName: holderName.trim(),
        billingState,
        billingZip,
        isDefault: true,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: newMethod, saveToVault });
      return;
    }

    if (methodType === 'ach') {
      if (!validateUSRoutingNumber(routingNumber)) {
        setErrorMsg(tr('El Routing Number ABA debe tener 9 dígitos válidos.', 'The ABA routing number must be 9 valid digits.'));
        return;
      }
      const accDigits = accountNumber.replace(/\D/g, '');
      if (accDigits.length < 4) {
        setErrorMsg(tr('Ingresa un número de cuenta bancaria válido.', 'Enter a valid bank account number.'));
        return;
      }
      const last4 = accDigits.slice(-4);
      const newMethod: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'ach',
        label: `${bankName} (${accountType === 'checking' ? 'Checking' : 'Savings'}) •••• ${last4}`,
        bankName,
        accountType,
        last4,
        holderName: holderName.trim(),
        billingState,
        billingZip,
        isDefault: true,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: newMethod, saveToVault });
      return;
    }

    if (methodType === 'qr_pay') {
      if (!qrScannedConfirmed && !isAddingMethodOnly) {
        setErrorMsg(tr('Confirma que escaneaste el código QR antes de continuar.', 'Please confirm you scanned the QR code before continuing.'));
        return;
      }
      const refCode = qrReference.trim() || `QR-${Math.floor(100000 + Math.random() * 900000)}`;
      const newMethod: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'qr_pay',
        label: `${qrProvider} • Ref ${refCode}`,
        walletHandle: refCode,
        holderName: holderName.trim(),
        isDefault: true,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: newMethod, saveToVault });
      return;
    }

    if (methodType === 'bank_transfer') {
      if (!senderBankName.trim() || !depositReference.trim()) {
        setErrorMsg(
          tr(
            'Ingresa el banco emisor y el número de comprobante / referencia del abono.',
            'Enter the sending bank and deposit receipt / reference number.'
          )
        );
        return;
      }
      if (!depositConfirmed && !isAddingMethodOnly) {
        setErrorMsg(tr('Marca la confirmación de abono bancario realizado.', 'Please check the bank deposit confirmation box.'));
        return;
      }
      const newMethod: SavedPaymentMethod = {
        id: `pm-${Date.now()}`,
        type: 'bank_transfer',
        label: `${tr('Abono', 'Deposit')} ${senderBankName.trim()} • Ref. ${depositReference.trim()}`,
        bankName: senderBankName.trim(),
        walletHandle: `${depositReference.trim()} (${depositDate})`,
        holderName: holderName.trim(),
        isDefault: true,
        createdAt: new Date().toISOString(),
      };
      onCompletePayment({ method: newMethod, saveToVault });
      return;
    }

    // Digital Wallets
    if (!walletHandle.trim()) {
      setErrorMsg(tr('Ingresa el correo o @usuario de tu billetera digital.', 'Enter your digital wallet email or @username.'));
      return;
    }
    const walletLabelMap: Record<typeof walletType, string> = {
      apple_pay: 'Apple Pay',
      google_pay: 'Google Pay',
      paypal: 'PayPal',
      venmo: 'Venmo',
      cash_app: 'Cash App Pay',
    };
    const newMethod: SavedPaymentMethod = {
      id: `pm-${Date.now()}`,
      type: walletType,
      label: `${walletLabelMap[walletType]} (${walletHandle.trim()})`,
      walletHandle: walletHandle.trim(),
      holderName: holderName.trim(),
      isDefault: true,
      createdAt: new Date().toISOString(),
    };
    onCompletePayment({ method: newMethod, saveToVault });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 text-xs">
      {errorMsg && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-300 text-red-800 font-bold">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Mode Switch: Saved vs New */}
      {!isAddingMethodOnly && savedMethods.length > 0 && (
        <div className="flex gap-2 p-1 rounded-lg bg-blue-50 border border-blue-200">
          <button
            type="button"
            onClick={() => setSelectedMode('saved')}
            className={`flex-1 py-2 px-3 rounded-md font-bold transition-colors ${
              selectedMode === 'saved'
                ? 'bg-blue-600 text-white'
                : 'text-blue-800 hover:bg-blue-100'
            }`}
          >
            {tr('Usar Método Guardado', 'Use Saved Method')} ({savedMethods.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedMode('new')}
            className={`flex-1 py-2 px-3 rounded-md font-bold transition-colors ${
              selectedMode === 'new'
                ? 'bg-blue-600 text-white'
                : 'text-blue-800 hover:bg-blue-100'
            }`}
          >
            {tr('Tarjeta / QR / Abono Bancario / Billetera', 'Card / QR / Bank Deposit / Wallet')}
          </button>
        </div>
      )}

      {selectedMode === 'saved' && !isAddingMethodOnly ? (
        <div className="space-y-2.5">
          {savedMethods.map((pm) => (
            <label
              key={pm.id}
              className={`flex items-center justify-between p-3.5 rounded-xl border-2 cursor-pointer transition-colors ${
                selectedSavedId === pm.id
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-200 hover:border-blue-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <input
                  type="radio"
                  name="savedPm"
                  checked={selectedSavedId === pm.id}
                  onChange={() => setSelectedSavedId(pm.id)}
                  className="text-blue-600"
                />
                <USMethodBadge type={pm.type} brand={pm.brand} />
                <div>
                  <div className="font-bold text-slate-900">{pm.label}</div>
                  <div className="text-[11px] text-slate-500">{pm.holderName}</div>
                </div>
              </div>
              {pm.isDefault && (
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  {tr('Predeterminado', 'Default')}
                </span>
              )}
            </label>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Payment Type Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { id: 'card' as const, label: tr('Tarjeta USA', 'US Card'), icon: CreditCard },
              { id: 'qr_pay' as const, label: tr('Pago QR', 'QR Pay'), icon: QrCode },
              { id: 'bank_transfer' as const, label: tr('Abono Banco', 'Bank Deposit'), icon: Landmark },
              { id: 'ach' as const, label: tr('ACH Banco', 'US ACH'), icon: Building2 },
              { id: 'apple_pay' as const, label: tr('Billeteras', 'Wallets'), icon: Wallet },
            ].map((tab) => {
              const Icon = tab.icon;
              const isSelected =
                tab.id === 'apple_pay'
                  ? ['apple_pay', 'google_pay', 'paypal', 'venmo', 'cash_app'].includes(methodType)
                  : methodType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMethodType(tab.id)}
                  className={`p-2.5 rounded-lg border-2 flex flex-col items-center justify-center gap-1 font-bold transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[11px]">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Holder Name */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">{tr('Nombre del Titular / Empresa', 'Holder / Company Name')}</label>
            <input
              type="text"
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder={tr('Ej. Carlos Mendoza', 'e.g. Carlos Mendoza')}
              className="w-full px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* CARD FORM */}
          {methodType === 'card' && (
            <div className="space-y-3 p-4 rounded-xl bg-blue-50/40 border border-blue-200">
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-900">{tr('Tarjetas de EE. UU. (Tokenizadas)', 'US Cards (Tokenized)')}</span>
                <div className="flex items-center gap-1">
                  <CardBrandBadge brand="visa" />
                  <CardBrandBadge brand="mastercard" />
                  <CardBrandBadge brand="amex" />
                  <CardBrandBadge brand="discover" />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{tr('Número de Tarjeta', 'Card Number')}</label>
                <div className="relative">
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                    placeholder="4532 •••• •••• ••••"
                    className="w-full px-3 py-2 pr-20 border border-blue-200 rounded-md bg-white focus:outline-none focus:border-blue-600 font-mono"
                  />
                  <div className="absolute right-2 top-1.5">
                    <CardBrandBadge brand={detectedBrand} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Mes (MM)', 'Month (MM)')}</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={expMonth}
                    onChange={(e) => setExpMonth(e.target.value.replace(/\D/g, ''))}
                    placeholder="09"
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Año (AA)', 'Year (YY)')}</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={expYear}
                    onChange={(e) => setExpYear(e.target.value.replace(/\D/g, ''))}
                    placeholder="29"
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">CVV / CVC</label>
                  <input
                    type="password"
                    maxLength={4}
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value.replace(/\D/g, ''))}
                    placeholder="•••"
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Estado (EE. UU.)', 'US State')}</label>
                  <select
                    value={billingState}
                    onChange={(e) => setBillingState(e.target.value)}
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                  >
                    {US_STATES.map((st) => (
                      <option key={st.code} value={st.code}>
                        {st.code} — {st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Código Postal (ZIP)', 'ZIP Code')}</label>
                  <input
                    type="text"
                    value={billingZip}
                    onChange={(e) => setBillingZip(e.target.value)}
                    placeholder="33131"
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* QR PAYMENT */}
          {methodType === 'qr_pay' && (
            <div className="space-y-4 p-4 rounded-xl bg-blue-50/50 border border-blue-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-blue-900">{tr('Pago Instantáneo con Código QR', 'Instant QR Code Payment')}</span>
                <div className="flex gap-1.5 flex-wrap">
                  {(['Zelle QR', 'FedNow QR', 'PayPal QR', 'Banco QR'] as const).map((prov) => (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => setQrProvider(prov)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
                        qrProvider === prov
                          ? 'bg-blue-600 text-white border-blue-700'
                          : 'bg-white text-blue-800 border-blue-200'
                      }`}
                    >
                      {prov}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-4 rounded-xl border border-blue-200">
                <svg
                  viewBox="0 0 100 100"
                  className="w-28 h-28 shrink-0 border-2 border-blue-600 rounded-lg p-1.5 bg-white"
                  aria-label={tr('Código QR de pago', 'Payment QR code')}
                >
                  <rect x="6" y="6" width="24" height="24" fill="#1d4ed8" />
                  <rect x="11" y="11" width="14" height="14" fill="#ffffff" />
                  <rect x="15" y="15" width="6" height="6" fill="#1d4ed8" />
                  <rect x="70" y="6" width="24" height="24" fill="#1d4ed8" />
                  <rect x="75" y="11" width="14" height="14" fill="#ffffff" />
                  <rect x="79" y="15" width="6" height="6" fill="#1d4ed8" />
                  <rect x="6" y="70" width="24" height="24" fill="#1d4ed8" />
                  <rect x="11" y="75" width="14" height="14" fill="#ffffff" />
                  <rect x="15" y="79" width="6" height="6" fill="#1d4ed8" />
                  <rect x="38" y="10" width="8" height="8" fill="#0f172a" />
                  <rect x="52" y="14" width="10" height="8" fill="#0f172a" />
                  <rect x="40" y="38" width="20" height="20" fill="#059669" />
                  <rect x="45" y="43" width="10" height="10" fill="#ffffff" />
                  <rect x="10" y="42" width="12" height="10" fill="#0f172a" />
                  <rect x="72" y="42" width="16" height="10" fill="#0f172a" />
                  <rect x="40" y="70" width="14" height="10" fill="#0f172a" />
                  <rect x="64" y="68" width="24" height="24" fill="#0f172a" />
                </svg>
                <div className="space-y-1.5 text-slate-700">
                  <div className="font-extrabold text-blue-950 text-sm">
                    {tr('Escanea desde tu app', 'Scan from your app')} ({qrProvider})
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    {tr('Monto autorizado:', 'Authorized amount:')} <strong className="text-emerald-700">${amountUsd.toFixed(2)} USD</strong> • {tr('Titular:', 'Recipient:')} <strong>FormCraft Enterprise LLC</strong>.
                  </p>
                  <input
                    type="text"
                    value={qrReference}
                    onChange={(e) => setQrReference(e.target.value)}
                    placeholder={tr('Código de operación QR (opcional)', 'QR transaction reference (optional)')}
                    className="w-full px-3 py-1.5 border border-blue-200 rounded-md text-xs"
                  />
                </div>
              </div>

              {!isAddingMethodOnly && (
                <label className="flex items-center gap-2 font-bold text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={qrScannedConfirmed}
                    onChange={(e) => setQrScannedConfirmed(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>{tr('Confirmo que escaneé y autoricé el pago mediante código QR', 'I confirm I scanned and authorized the QR code payment')}</span>
                </label>
              )}
            </div>
          )}

          {/* BANK DEPOSIT / TRANSFER */}
          {methodType === 'bank_transfer' && (
            <div className="space-y-4 p-4 rounded-xl bg-emerald-50/50 border border-emerald-200">
              <div className="bg-white p-4 rounded-xl border border-emerald-300 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-emerald-900">{tr('Datos para Abono / Depósito Bancario', 'Bank Deposit / Wire Instructions')}</span>
                  <button
                    type="button"
                    onClick={copyBankAccount}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold"
                  >
                    {copiedAccount ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedAccount ? tr('Copiada', 'Copied') : tr('Copiar Cuenta', 'Copy Account')}</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700 pt-1">
                  <div><strong>{tr('Banco:', 'Bank:')}</strong> Bank of America, N.A.</div>
                  <div><strong>{tr('Titular:', 'Beneficiary:')}</strong> FormCraft Enterprise LLC</div>
                  <div><strong>{tr('Cuenta Corriente:', 'Checking Account:')}</strong> <span className="font-mono font-bold">4830-9912-8841</span></div>
                  <div><strong>Routing / SWIFT:</strong> <span className="font-mono font-bold">026009593 / BOFAUS3N</span></div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Banco Emisor', 'Sending Bank')}</label>
                  <input
                    type="text"
                    value={senderBankName}
                    onChange={(e) => setSenderBankName(e.target.value)}
                    placeholder={tr('Ej. Chase / Pichincha / BBVA', 'e.g. Chase / Citibank')}
                    className="w-full px-3 py-2 border border-emerald-200 rounded-md bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('N° Comprobante / Voucher', 'Receipt / Voucher #')}</label>
                  <input
                    type="text"
                    value={depositReference}
                    onChange={(e) => setDepositReference(e.target.value)}
                    placeholder={tr('Ej. DEP-884210', 'e.g. DEP-884210')}
                    className="w-full px-3 py-2 border border-emerald-200 rounded-md bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Fecha de Abono', 'Deposit Date')}</label>
                  <input
                    type="date"
                    value={depositDate}
                    onChange={(e) => setDepositDate(e.target.value)}
                    className="w-full px-3 py-2 border border-emerald-200 rounded-md bg-white"
                  />
                </div>
              </div>

              {!isAddingMethodOnly && (
                <label className="flex items-center gap-2 font-bold text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={depositConfirmed}
                    onChange={(e) => setDepositConfirmed(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>{tr('Confirmo que realicé el abono / transferencia a la cuenta indicada', 'I confirm I sent the bank deposit / wire transfer to the account above')}</span>
                </label>
              )}
            </div>
          )}

          {/* ACH BANK */}
          {methodType === 'ach' && (
            <div className="space-y-3 p-4 rounded-xl bg-blue-50/40 border border-blue-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Nombre del Banco (EE. UU.)', 'US Bank Name')}</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Tipo de Cuenta', 'Account Type')}</label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as 'checking' | 'savings')}
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                  >
                    <option value="checking">{tr('Checking (Corriente)', 'Checking')}</option>
                    <option value="savings">{tr('Savings (Ahorros)', 'Savings')}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Routing Number (ABA 9 dígitos)', 'ABA Routing Number (9 digits)')}</label>
                  <input
                    type="text"
                    maxLength={9}
                    value={routingNumber}
                    onChange={(e) => setRoutingNumber(e.target.value.replace(/\D/g, ''))}
                    placeholder="021000021"
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Número de Cuenta', 'Account Number')}</label>
                  <input
                    type="password"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••••6789"
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* WALLETS */}
          {['apple_pay', 'google_pay', 'paypal', 'venmo', 'cash_app'].includes(methodType) && (
            <div className="space-y-3 p-4 rounded-xl bg-blue-50/40 border border-blue-200">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'apple_pay' as const, label: 'Apple Pay' },
                  { id: 'google_pay' as const, label: 'Google Pay' },
                  { id: 'paypal' as const, label: 'PayPal' },
                  { id: 'venmo' as const, label: 'Venmo' },
                  { id: 'cash_app' as const, label: 'Cash App Pay' },
                ].map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      setWalletType(w.id);
                      setMethodType(w.id);
                    }}
                    className={`px-3 py-1.5 rounded-md font-bold border ${
                      walletType === w.id
                        ? 'bg-blue-600 text-white border-blue-700'
                        : 'bg-white text-slate-700 border-blue-200'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {tr('Correo o Usuario de Billetera', 'Wallet Email or Username')}
                </label>
                <input
                  type="text"
                  value={walletHandle}
                  onChange={(e) => setWalletHandle(e.target.value)}
                  placeholder={tr('usuario@email.com o @cashtag', 'user@email.com or @cashtag')}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                />
              </div>
            </div>
          )}

          {!isAddingMethodOnly && (
            <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={saveToVault}
                onChange={(e) => setSaveToVault(e.target.checked)}
                className="rounded text-blue-600"
              />
              <span>{tr('Guardar método tokenizado para próximas renovaciones', 'Save tokenized method for upcoming renewals')}</span>
            </label>
          )}
        </div>
      )}

      <div className="flex items-center justify-between pt-3 border-t border-blue-100">
        <span className="text-[11px] text-slate-500 flex items-center gap-1">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          {tr('Tokenización segura sin almacenar CVV', 'Secure tokenization without storing CVV')}
        </span>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold"
            >
              {tr('Cancelar', 'Cancel')}
            </button>
          )}
          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold border border-emerald-700"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isAddingMethodOnly
                ? tr('Guardar Método', 'Save Method')
                : `${tr('Confirmar Pago', 'Confirm Payment')} $${amountUsd.toFixed(2)} USD / ${intervalLabel}`}
            </span>
          </button>
        </div>
      </div>
    </form>
  );
};
