import React, { useState } from 'react';
import {
  CreditCard,
  CheckCircle2,
  ShieldCheck,
  Receipt,
  Plus,
  Trash2,
  Star,
  Calendar,
  RefreshCw,
  X,
  Printer,
  AlertTriangle,
  Building2,
  Lock,
  QrCode,
  Landmark,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  AppUser,
  BillingCycle,
  SavedPaymentMethod,
  SubscriptionInvoice,
  SubscriptionPlan,
  SubscriptionState,
} from '../types';
import { SUBSCRIPTION_PLANS } from '../mockData';
import { USPaymentForm } from './USPaymentForm';
import { CardBrandBadge, USMethodBadge } from './PaymentBrandBadges';
import { useI18n } from '../i18n/I18nContext';

interface SubscriptionManagerProps {
  subscription: SubscriptionState;
  paymentMethods: SavedPaymentMethod[];
  invoices: SubscriptionInvoice[];
  currentUser: AppUser;
  formsCount: number;
  usersCount: number;
  canManageBilling: boolean;
  onChangeSubscription: (
    nextPlan: SubscriptionPlan,
    cycle: BillingCycle,
    paymentMethod: SavedPaymentMethod,
    saveMethodToVault: boolean
  ) => void;
  onToggleAutoRenew: () => void;
  onCancelSubscription: () => void;
  onAddPaymentMethod: (method: SavedPaymentMethod) => void;
  onSetDefaultPaymentMethod: (methodId: string) => void;
  onDeletePaymentMethod: (methodId: string) => void;
}

export const SubscriptionManager: React.FC<SubscriptionManagerProps> = ({
  subscription,
  paymentMethods,
  invoices,
  currentUser,
  formsCount,
  usersCount,
  canManageBilling,
  onChangeSubscription,
  onToggleAutoRenew,
  onCancelSubscription,
  onAddPaymentMethod,
  onSetDefaultPaymentMethod,
  onDeletePaymentMethod,
}) => {
  const { tr, locale, getPlanText } = useI18n();
  const [activeSubtab, setActiveSubtab] = useState<'plans' | 'methods' | 'invoices'>('plans');
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(subscription.billingCycle);
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);
  const [isAddMethodModalOpen, setIsAddMethodModalOpen] = useState(false);
  const [viewingInvoice, setViewingInvoice] = useState<SubscriptionInvoice | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const currentPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === subscription.planId) || SUBSCRIPTION_PLANS[0];

  const getPlanPrice = (plan: SubscriptionPlan, cycle: BillingCycle) => {
    return cycle === 'annual' ? plan.annualMonthlyPriceUsd * 12 : plan.monthlyPriceUsd;
  };

  const getDisplayMonthlyPrice = (plan: SubscriptionPlan, cycle: BillingCycle) => {
    return cycle === 'annual' ? plan.annualMonthlyPriceUsd : plan.monthlyPriceUsd;
  };

  const handleCompletePlanCheckout = ({
    method,
    saveToVault,
  }: {
    method: SavedPaymentMethod;
    saveToVault: boolean;
  }) => {
    if (!checkoutPlan) return;
    onChangeSubscription(checkoutPlan, selectedCycle, method, saveToVault);
    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.6 },
    });
    setSuccessBanner(
      tr(
        `Suscripción actualizada al plan ${checkoutPlan.name} (${
          selectedCycle === 'annual' ? 'Anual' : 'Mensual'
        }) usando ${method.label}.`,
        `Subscription updated to ${checkoutPlan.name} plan (${
          selectedCycle === 'annual' ? 'Annual' : 'Monthly'
        }) using ${method.label}.`
      )
    );
    setCheckoutPlan(null);
  };

  const handleAddVaultMethod = ({ method }: { method: SavedPaymentMethod }) => {
    onAddPaymentMethod(method);
    setSuccessBanner(
      tr(
        `Método de pago ${method.label} agregado y tokenizado correctamente.`,
        `Payment method ${method.label} added and tokenized successfully.`
      )
    );
    setIsAddMethodModalOpen(false);
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-blue-700 text-white rounded-xl p-6 sm:p-7 border-2 border-blue-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-blue-800 border border-blue-500 text-xs text-white font-bold">
              <CreditCard className="w-3.5 h-3.5 text-emerald-300" />
              <span>{tr('Suscripción Corporativa • Tarjetas USA, QR y Abono Bancario', 'Enterprise Subscription • US Cards, QR & Bank Deposit')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {tr('Plan Actual:', 'Current Plan:')} {currentPlan.name}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-bold border ${
                  subscription.status === 'active'
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-red-600 text-white border-red-400'
                }`}
              >
                {subscription.status === 'active'
                  ? tr('Suscripción Activa', 'Active Subscription')
                  : tr('Cancelación Programada', 'Scheduled Cancellation')}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              {tr(
                'Acepta tarjetas principales de EE. UU. (Visa, Mastercard, American Express, Discover), débito ACH, billeteras digitales,',
                'Supports major US cards (Visa, Mastercard, American Express, Discover), ACH debit, digital wallets,'
              )}{' '}
              <strong>{tr('Pago con QR', 'QR Code Payment')}</strong> {tr('y', 'and')}{' '}
              <strong>{tr('Abono / Depósito a Cuenta Bancaria', 'Bank Account Deposit / Wire')}</strong>.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
            <div className="bg-blue-800/90 border border-blue-500 rounded-lg p-3">
              <div className="text-[11px] text-blue-200 font-semibold">{tr('Ciclo de Cobro', 'Billing Cycle')}</div>
              <div className="text-sm font-extrabold text-white mt-0.5">
                {subscription.billingCycle === 'annual' ? tr('Anual (-20%)', 'Annual (-20%)') : tr('Mensual', 'Monthly')}
              </div>
              <div className="text-[11px] text-emerald-300 font-bold mt-0.5">
                ${getDisplayMonthlyPrice(currentPlan, subscription.billingCycle)} USD/{tr('mes', 'mo')}
              </div>
            </div>

            <div className="bg-blue-800/90 border border-blue-500 rounded-lg p-3">
              <div className="text-[11px] text-blue-200 font-semibold">{tr('Formularios', 'Forms')}</div>
              <div className="text-sm font-extrabold text-white mt-0.5">
                {formsCount} /{' '}
                {currentPlan.maxForms === 'unlimited' ? tr('Ilimitados', 'Unlimited') : currentPlan.maxForms}
              </div>
              <div className="text-[11px] text-blue-200 mt-0.5">
                {usersCount} /{' '}
                {currentPlan.maxSeats === 'unlimited' ? '∞' : currentPlan.maxSeats} {tr('usuarios', 'users')}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 bg-blue-800/90 border border-blue-500 rounded-lg p-3">
              <div className="text-[11px] text-blue-200 font-semibold">{tr('Próxima Renovación', 'Next Renewal')}</div>
              <div className="text-sm font-extrabold text-white mt-0.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-300" />
                {formatDate(subscription.currentPeriodEnd)}
              </div>
              <div className="text-[11px] text-blue-200 mt-0.5">
                {subscription.autoRenew ? tr('Renovación automática', 'Auto-renewal enabled') : tr('No se renovará', 'Will not auto-renew')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {successBanner && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border-2 border-emerald-400 bg-emerald-50 text-emerald-900 text-xs font-bold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button
            onClick={() => setSuccessBanner(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!canManageBilling && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl border-2 border-red-300 bg-red-50 text-red-900 text-xs font-bold">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>
            {tr('Tu rol actual es de solo lectura en Facturación.', 'Your current role has read-only access to Billing.')}
          </span>
        </div>
      )}

      <div className="flex border-b border-blue-200 bg-white rounded-t-xl px-4 pt-1 overflow-x-auto">
        <button
          onClick={() => setActiveSubtab('plans')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeSubtab === 'plans'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-blue-700'
          }`}
        >
          <Star className="w-4 h-4" />
          {tr('Planes de Suscripción', 'Subscription Plans')}
        </button>

        <button
          onClick={() => setActiveSubtab('methods')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeSubtab === 'methods'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-emerald-700'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          {tr('Métodos de Pago, QR y Bancos', 'Payment Methods, QR & Banks')} ({paymentMethods.length})
        </button>

        <button
          onClick={() => setActiveSubtab('invoices')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeSubtab === 'invoices'
              ? 'border-red-600 text-red-700'
              : 'border-transparent text-slate-500 hover:text-red-700'
          }`}
        >
          <Receipt className="w-4 h-4" />
          {tr('Historial de Facturas', 'Invoice History')} ({invoices.length})
        </button>
      </div>

      {activeSubtab === 'plans' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-blue-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-blue-900">
                {tr('Métodos Aceptados en EE. UU. (USD), Pago QR y Abono Bancario', 'Accepted US Methods (USD), QR Payment & Bank Deposit')}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <CardBrandBadge brand="visa" />
                <CardBrandBadge brand="mastercard" />
                <CardBrandBadge brand="amex" />
                <CardBrandBadge brand="discover" />
                <USMethodBadge type="ach" />
                <USMethodBadge type="apple_pay" />
                <USMethodBadge type="google_pay" />
                <USMethodBadge type="paypal" />
                <USMethodBadge type="venmo" />
                <USMethodBadge type="cash_app" />
                <USMethodBadge type="qr_pay" />
                <USMethodBadge type="bank_transfer" />
              </div>
            </div>

            <div className="flex items-center gap-2 bg-blue-50 p-1 rounded-lg border border-blue-200 self-start md:self-center">
              <button
                onClick={() => setSelectedCycle('monthly')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  selectedCycle === 'monthly'
                    ? 'bg-blue-600 text-white'
                    : 'text-blue-800 hover:bg-blue-100'
                }`}
              >
                {tr('Facturación Mensual', 'Monthly Billing')}
              </button>
              <button
                onClick={() => setSelectedCycle('annual')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center gap-1.5 ${
                  selectedCycle === 'annual'
                    ? 'bg-blue-600 text-white'
                    : 'text-blue-800 hover:bg-blue-100'
                }`}
              >
                <span>{tr('Facturación Anual', 'Annual Billing')}</span>
                <span className="px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[10px]">
                  {tr('Ahorra ~20%', 'Save ~20%')}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {SUBSCRIPTION_PLANS.map((plan) => {
              const isCurrent =
                plan.id === subscription.planId && selectedCycle === subscription.billingCycle;
              const monthlyEquivalent = getDisplayMonthlyPrice(plan, selectedCycle);
              const totalDue = getPlanPrice(plan, selectedCycle);
              const planText = getPlanText(plan);

              return (
                <div
                  key={plan.id}
                  className={`bg-white rounded-xl border p-5 flex flex-col justify-between transition-colors ${
                    plan.popular
                      ? 'border-2 border-blue-600 ring-1 ring-blue-600'
                      : 'border-blue-200'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-extrabold text-blue-950">{plan.name}</h3>
                        <p className="text-xs text-slate-500 mt-1 min-h-[32px]">{planText.tagline}</p>
                      </div>
                      {plan.popular && (
                        <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                          Popular
                        </span>
                      )}
                    </div>

                    <div className="pb-4 border-b border-blue-100">
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold text-blue-700">
                          ${monthlyEquivalent}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">USD / {tr('mes', 'mo')}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {plan.monthlyPriceUsd === 0
                          ? tr('Gratis para siempre sin tarjeta', 'Free forever, no card required')
                          : selectedCycle === 'annual'
                          ? tr(`Cobro anual de $${totalDue} USD/año`, `Billed annually at $${totalDue} USD/yr`)
                          : tr('Facturación mensual flexible', 'Flexible monthly billing')}
                      </p>
                    </div>

                    <ul className="space-y-2">
                      {planText.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-5 border-t border-blue-100">
                    {isCurrent ? (
                      <button
                        disabled
                        className="w-full py-2 px-3 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 cursor-default"
                      >
                        {tr('Plan Activo Actual', 'Current Active Plan')}
                      </button>
                    ) : (
                      <button
                        disabled={!canManageBilling}
                        onClick={() => {
                          if (plan.monthlyPriceUsd === 0 && paymentMethods[0]) {
                            onChangeSubscription(plan, selectedCycle, paymentMethods[0], false);
                            setSuccessBanner(
                              tr(
                                `Plan cambiado a ${plan.name} (Gratuito).`,
                                `Switched to ${plan.name} plan (Free).`
                              )
                            );
                          } else {
                            setCheckoutPlan(plan);
                          }
                        }}
                        className={`w-full py-2 px-3 rounded-md text-xs font-bold border transition-colors ${
                          !canManageBilling
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                            : plan.popular
                            ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-700'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                        }`}
                      >
                        {plan.monthlyPriceUsd === 0
                          ? tr('Cambiar a Starter Gratis', 'Switch to Free Starter')
                          : `${tr('Suscribirse a', 'Subscribe to')} ${plan.name}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {canManageBilling && currentPlan.monthlyPriceUsd > 0 && (
            <div className="bg-white rounded-xl border border-blue-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-blue-900">
                  {tr('Control de Renovación Automática', 'Auto-Renewal Controls')}
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  {tr(
                    `Administra si tu suscripción ${currentPlan.name} se renueva automáticamente el ${formatDate(subscription.currentPeriodEnd)}.`,
                    `Manage whether your ${currentPlan.name} subscription automatically renews on ${formatDate(subscription.currentPeriodEnd)}.`
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onToggleAutoRenew}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold border border-blue-300 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-800 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {subscription.autoRenew
                      ? tr('Pausar Renovación', 'Pause Renewal')
                      : tr('Activar Renovación', 'Enable Renewal')}
                  </span>
                </button>
                {subscription.status !== 'canceled' && (
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          tr(
                            '¿Deseas cancelar la renovación al finalizar el período actual? Al vencer el plazo las cuentas dependientes serán bloqueadas automáticamente.',
                            'Cancel renewal at the end of the current billing period? Dependent accounts will be automatically locked when the term expires.'
                          )
                        )
                      ) {
                        onCancelSubscription();
                        setSuccessBanner(
                          tr(
                            'Se programó la cancelación al final del período de facturación actual.',
                            'Cancellation scheduled for the end of the current billing period.'
                          )
                        );
                      }
                    }}
                    className="px-3 py-2 text-xs font-bold border border-red-300 rounded-md bg-red-600 hover:bg-red-700 text-white transition-colors"
                  >
                    {tr('Cancelar Suscripción', 'Cancel Subscription')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeSubtab === 'methods' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-blue-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-blue-900">
                {tr('Bóveda de Métodos de Pago (Tarjetas USA, QR y Cuenta Bancaria)', 'Payment Methods Vault (US Cards, QR & Bank Account)')}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {tr(
                  'Registra tarjetas Visa, Mastercard, American Express, Discover, cuentas ACH, billeteras digitales, Pago QR o Abono Bancario.',
                  'Register Visa, Mastercard, American Express, Discover cards, ACH accounts, digital wallets, QR Pay, or Bank Deposit.'
                )}
              </p>
            </div>

            {canManageBilling && (
              <button
                onClick={() => setIsAddMethodModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold border border-emerald-700 shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr('Agregar Método', 'Add Method')}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paymentMethods.map((pm) => (
              <div
                key={pm.id}
                className={`bg-white rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                  pm.isDefault ? 'border-2 border-blue-600' : 'border-blue-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                      {pm.type === 'ach' ? (
                        <Building2 className="w-5 h-5 text-blue-700" />
                      ) : pm.type === 'qr_pay' ? (
                        <QrCode className="w-5 h-5 text-blue-700" />
                      ) : pm.type === 'bank_transfer' ? (
                        <Landmark className="w-5 h-5 text-emerald-700" />
                      ) : (
                        <CreditCard className="w-5 h-5 text-blue-700" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <USMethodBadge type={pm.type} brand={pm.brand} />
                        <span className="text-sm font-bold text-slate-900">{pm.label}</span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        {tr('Titular:', 'Holder:')} <span className="font-medium">{pm.holderName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {pm.expMonth && pm.expYear && `${tr('Expira:', 'Expires:')} ${pm.expMonth}/${pm.expYear} • `}
                        {pm.billingState && `${tr('Facturación:', 'Billing:')} ${pm.billingState} ${pm.billingZip || ''}`}
                        {!pm.expMonth && !pm.billingState && `${tr('Registrado el', 'Added on')} ${formatDate(pm.createdAt)}`}
                      </div>
                    </div>
                  </div>

                  {pm.isDefault && (
                    <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold shrink-0">
                      {tr('Predeterminado', 'Default')}
                    </span>
                  )}
                </div>

                {canManageBilling && (
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    {!pm.isDefault ? (
                      <button
                        onClick={() => onSetDefaultPaymentMethod(pm.id)}
                        className="text-xs font-bold text-blue-700 hover:text-blue-900 underline"
                      >
                        {tr('Establecer como predeterminado', 'Set as default')}
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {tr('Activo para renovaciones', 'Active for renewals')}
                      </span>
                    )}

                    <button
                      onClick={() => {
                        if (paymentMethods.length <= 1) return;
                        onDeletePaymentMethod(pm.id);
                      }}
                      className="flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{tr('Eliminar', 'Delete')}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubtab === 'invoices' && (
        <div className="bg-white rounded-xl border border-blue-200 overflow-hidden">
          <div className="p-5 border-b border-blue-200 flex items-center justify-between bg-blue-50/40">
            <div>
              <h3 className="text-sm font-bold text-blue-900">
                {tr('Historial de Facturación y Comprobantes (USD)', 'Billing History & Receipts (USD)')}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {tr(
                  'Registro fiscal de cargos realizados con tarjetas USA, ACH, billeteras digitales, QR o Abono Bancario.',
                  'Billing log of charges processed via US cards, ACH, digital wallets, QR, or Bank Deposit.'
                )}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-blue-50 border-b border-blue-200 text-[11px] font-bold text-blue-900 uppercase tracking-wider">
                  <th className="py-3 px-4">{tr('Factura #', 'Invoice #')}</th>
                  <th className="py-3 px-4">{tr('Fecha', 'Date')}</th>
                  <th className="py-3 px-4">{tr('Plan', 'Plan')}</th>
                  <th className="py-3 px-4">{tr('Método de Pago', 'Payment Method')}</th>
                  <th className="py-3 px-4">{tr('Monto', 'Amount')}</th>
                  <th className="py-3 px-4">{tr('Estado', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{tr('Comprobante', 'Receipt')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-blue-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{formatDate(inv.date)}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{inv.planName}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <USMethodBadge type={inv.paymentType} />
                        <span className="text-slate-700">{inv.paymentMethodSummary}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      ${inv.amountUsd.toFixed(2)} USD
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300 text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        {tr('Pagada', 'Paid')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setViewingInvoice(inv)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-blue-300 bg-white hover:bg-blue-50 text-blue-700 font-bold text-[11px]"
                      >
                        <Receipt className="w-3 h-3" />
                        {tr('Ver Recibo', 'View Receipt')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {checkoutPlan && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-blue-200 uppercase font-bold tracking-wider">
                  {tr('Checkout Seguro — Tarjeta, QR o Abono Bancario', 'Secure Checkout — Card, QR or Bank Deposit')}
                </div>
                <h3 className="text-base font-bold">
                  {tr('Suscripción al Plan', 'Subscribe to Plan')} {checkoutPlan.name} (
                  {selectedCycle === 'annual' ? tr('Anual', 'Annual') : tr('Mensual', 'Monthly')})
                </h3>
              </div>
              <button
                onClick={() => setCheckoutPlan(null)}
                className="p-1.5 rounded hover:bg-blue-800 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-blue-950">
                    FormCraft {checkoutPlan.name} —{' '}
                    {selectedCycle === 'annual'
                      ? tr('Ciclo Anual (12 meses)', 'Annual Cycle (12 months)')
                      : tr('Ciclo Mensual', 'Monthly Cycle')}
                  </div>
                  <div className="text-[11px] text-blue-700 mt-0.5">
                    {tr('Facturado a:', 'Billed to:')} {currentUser.name} ({currentUser.email})
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-extrabold text-emerald-700">
                    ${getPlanPrice(checkoutPlan, selectedCycle).toFixed(2)} USD
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {selectedCycle === 'annual' ? tr('por año', 'per year') : tr('por mes', 'per month')}
                  </div>
                </div>
              </div>

              <USPaymentForm
                amountUsd={getPlanPrice(checkoutPlan, selectedCycle)}
                intervalLabel={selectedCycle === 'annual' ? tr('año', 'year') : tr('mes', 'month')}
                savedMethods={paymentMethods}
                defaultHolderName={currentUser.name}
                defaultEmail={currentUser.email}
                onCompletePayment={handleCompletePlanCheckout}
                onCancel={() => setCheckoutPlan(null)}
              />
            </div>
          </div>
        </div>
      )}

      {isAddMethodModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-300" />
                <h3 className="text-base font-bold">
                  {tr('Agregar Método (Tarjeta USA, QR o Cuenta Bancaria)', 'Add Method (US Card, QR or Bank Account)')}
                </h3>
              </div>
              <button
                onClick={() => setIsAddMethodModalOpen(false)}
                className="p-1.5 rounded hover:bg-blue-800 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 max-h-[80vh] overflow-y-auto">
              <USPaymentForm
                amountUsd={0}
                intervalLabel={tr('verificación', 'verification')}
                isAddingMethodOnly={true}
                defaultHolderName={currentUser.name}
                defaultEmail={currentUser.email}
                onCompletePayment={handleAddVaultMethod}
                onCancel={() => setIsAddMethodModalOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {viewingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-blue-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-300" />
                <span className="text-sm font-bold">
                  {tr('Comprobante de Pago', 'Payment Receipt')} — {viewingInvoice.invoiceNumber}
                </span>
              </div>
              <button
                onClick={() => setViewingInvoice(null)}
                className="p-1 rounded hover:bg-blue-800 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="flex justify-between items-start border-b border-blue-100 pb-4">
                <div>
                  <div className="font-bold text-blue-950 text-sm">FormCraft Enterprise LLC</div>
                  <div className="text-slate-500 mt-0.5">1200 Brickell Ave, Suite 1950</div>
                  <div className="text-slate-500">Miami, FL 33131, United States</div>
                </div>
                <div className="text-right">
                  <span className="inline-block px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">
                    {tr('PAGADA (USD)', 'PAID (USD)')}
                  </span>
                  <div className="text-slate-500 mt-1">{formatDate(viewingInvoice.date)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">{tr('Facturado a:', 'Billed to:')}</span>
                  <span className="font-semibold text-slate-900">{viewingInvoice.billingEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{tr('Concepto:', 'Description:')}</span>
                  <span className="font-semibold text-slate-900">
                    {tr('Suscripción FormCraft', 'FormCraft Subscription')} — {viewingInvoice.planName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{tr('Método de pago:', 'Payment method:')}</span>
                  <span className="font-semibold text-slate-900">{viewingInvoice.paymentMethodSummary}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <span className="font-bold text-emerald-900">{tr('Total Pagado', 'Total Paid')}</span>
                <span className="text-lg font-extrabold text-emerald-700">
                  ${viewingInvoice.amountUsd.toFixed(2)} USD
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-bold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{tr('Imprimir Recibo', 'Print Receipt')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
