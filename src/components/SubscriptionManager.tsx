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
  const [activeSubtab, setActiveSubtab] = useState<'plans' | 'methods' | 'invoices'>('plans');
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(subscription.billingCycle);

  // Checkout Modal State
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
      `Suscripción actualizada al plan ${checkoutPlan.name} (${
        selectedCycle === 'annual' ? 'Anual' : 'Mensual'
      }) usando ${method.label}.`
    );
    setCheckoutPlan(null);
  };

  const handleAddVaultMethod = ({ method }: { method: SavedPaymentMethod }) => {
    onAddPaymentMethod(method);
    setSuccessBanner(`Método de pago ${method.label} agregado y tokenizado correctamente.`);
    setIsAddMethodModalOpen(false);
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('es-ES', {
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
      {/* Executive Subscription Status Header - Vibrant Blue/White/Green/Red */}
      <div className="bg-blue-700 text-white rounded-xl p-6 sm:p-7 border-2 border-blue-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-blue-800 border border-blue-500 text-xs text-white font-bold">
              <CreditCard className="w-3.5 h-3.5 text-emerald-300" />
              <span>Suscripción Corporativa • Tarjetas USA, QR y Abono Bancario</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                Plan Actual: {currentPlan.name}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-bold border ${
                  subscription.status === 'active'
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-red-600 text-white border-red-400'
                }`}
              >
                {subscription.status === 'active' ? 'Suscripción Activa' : 'Cancelación Programada'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              Acepta tarjetas principales de EE. UU. (Visa, Mastercard, American Express, Discover), débito ACH, billeteras digitales (Apple Pay, Google Pay, PayPal, Venmo, Cash App Pay), <strong>Pago con QR</strong> y <strong>Abono / Depósito a Cuenta Bancaria</strong>.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
            <div className="bg-blue-800/90 border border-blue-500 rounded-lg p-3">
              <div className="text-[11px] text-blue-200 font-semibold">Ciclo de Cobro</div>
              <div className="text-sm font-extrabold text-white mt-0.5">
                {subscription.billingCycle === 'annual' ? 'Anual (-20%)' : 'Mensual'}
              </div>
              <div className="text-[11px] text-emerald-300 font-bold mt-0.5">
                ${getDisplayMonthlyPrice(currentPlan, subscription.billingCycle)} USD/mes
              </div>
            </div>

            <div className="bg-blue-800/90 border border-blue-500 rounded-lg p-3">
              <div className="text-[11px] text-blue-200 font-semibold">Formularios</div>
              <div className="text-sm font-extrabold text-white mt-0.5">
                {formsCount} /{' '}
                {currentPlan.maxForms === 'unlimited' ? 'Ilimitados' : currentPlan.maxForms}
              </div>
              <div className="text-[11px] text-blue-200 mt-0.5">
                {usersCount} /{' '}
                {currentPlan.maxSeats === 'unlimited' ? '∞' : currentPlan.maxSeats} usuarios
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 bg-blue-800/90 border border-blue-500 rounded-lg p-3">
              <div className="text-[11px] text-blue-200 font-semibold">Próxima Renovación</div>
              <div className="text-sm font-extrabold text-white mt-0.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-300" />
                {formatDate(subscription.currentPeriodEnd)}
              </div>
              <div className="text-[11px] text-blue-200 mt-0.5">
                {subscription.autoRenew ? 'Renovación automática' : 'No se renovará'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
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
            Tu rol actual es de solo lectura en Facturación. Cambia al rol Superadmin o Administrador para modificar planes o métodos de pago.
          </span>
        </div>
      )}

      {/* Navigation Subtabs */}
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
          Planes de Suscripción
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
          Métodos de Pago, QR y Bancos ({paymentMethods.length})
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
          Historial de Facturas ({invoices.length})
        </button>
      </div>

      {/* TAB 1: PLANS */}
      {activeSubtab === 'plans' && (
        <div className="space-y-6">
          {/* Accepted US Networks Bar + Billing Cycle Switch */}
          <div className="bg-white rounded-xl border border-blue-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-blue-900">
                Métodos Aceptados en EE. UU. (USD), Pago QR y Abono Bancario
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
                Facturación Mensual
              </button>
              <button
                onClick={() => setSelectedCycle('annual')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center gap-1.5 ${
                  selectedCycle === 'annual'
                    ? 'bg-blue-600 text-white'
                    : 'text-blue-800 hover:bg-blue-100'
                }`}
              >
                <span>Facturación Anual</span>
                <span className="px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[10px]">
                  Ahorra ~20%
                </span>
              </button>
            </div>
          </div>

          {/* Pricing Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {SUBSCRIPTION_PLANS.map((plan) => {
              const isCurrent =
                plan.id === subscription.planId && selectedCycle === subscription.billingCycle;
              const monthlyEquivalent = getDisplayMonthlyPrice(plan, selectedCycle);
              const totalDue = getPlanPrice(plan, selectedCycle);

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
                        <p className="text-xs text-slate-500 mt-1 min-h-[32px]">{plan.tagline}</p>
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
                        <span className="text-xs font-semibold text-slate-500">USD / mes</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {plan.monthlyPriceUsd === 0
                          ? 'Gratis para siempre sin tarjeta'
                          : selectedCycle === 'annual'
                          ? `Cobro anual de $${totalDue} USD/año`
                          : 'Facturación mensual flexible'}
                      </p>
                    </div>

                    <ul className="space-y-2">
                      {plan.features.map((feat, idx) => (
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
                        Plan Activo Actual
                      </button>
                    ) : (
                      <button
                        disabled={!canManageBilling}
                        onClick={() => {
                          if (plan.monthlyPriceUsd === 0 && paymentMethods[0]) {
                            onChangeSubscription(plan, selectedCycle, paymentMethods[0], false);
                            setSuccessBanner(`Plan cambiado a ${plan.name} (Gratuito).`);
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
                          ? 'Cambiar a Starter Gratis'
                          : `Suscribirse a ${plan.name}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Subscription Controls Footer */}
          {canManageBilling && currentPlan.monthlyPriceUsd > 0 && (
            <div className="bg-white rounded-xl border border-blue-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-blue-900">
                  Control de Renovación Automática
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Administra si tu suscripción {currentPlan.name} se renueva automáticamente el{' '}
                  {formatDate(subscription.currentPeriodEnd)}.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onToggleAutoRenew}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold border border-blue-300 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-800 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {subscription.autoRenew ? 'Pausar Renovación' : 'Activar Renovación'}
                  </span>
                </button>
                {subscription.status !== 'canceled' && (
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          '¿Deseas cancelar la renovación al finalizar el período actual? Al vencer el plazo las cuentas dependientes serán bloqueadas automáticamente.'
                        )
                      ) {
                        onCancelSubscription();
                        setSuccessBanner(
                          'Se programó la cancelación al final del período de facturación actual.'
                        );
                      }
                    }}
                    className="px-3 py-2 text-xs font-bold border border-red-300 rounded-md bg-red-600 hover:bg-red-700 text-white transition-colors"
                  >
                    Cancelar Suscripción
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SAVED PAYMENT METHODS (USA + QR + BANK) */}
      {activeSubtab === 'methods' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-blue-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-blue-900">
                Bóveda de Métodos de Pago (Tarjetas USA, QR y Cuenta Bancaria)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Registra tarjetas Visa, Mastercard, American Express, Discover, cuentas ACH, billeteras digitales, Pago QR o Abono Bancario. Nunca almacenamos CVV ni números completos.
              </p>
            </div>

            {canManageBilling && (
              <button
                onClick={() => setIsAddMethodModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold border border-emerald-700 shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar Método</span>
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
                        Titular: <span className="font-medium">{pm.holderName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {pm.expMonth && pm.expYear && `Expira: ${pm.expMonth}/${pm.expYear} • `}
                        {pm.billingState && `Facturación: ${pm.billingState} ${pm.billingZip || ''}`}
                        {!pm.expMonth && !pm.billingState && `Registrado el ${formatDate(pm.createdAt)}`}
                      </div>
                    </div>
                  </div>

                  {pm.isDefault && (
                    <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold shrink-0">
                      Predeterminado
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
                        Establecer como predeterminado
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Activo para renovaciones
                      </span>
                    )}

                    <button
                      onClick={() => {
                        if (paymentMethods.length <= 1) {
                          return;
                        }
                        onDeletePaymentMethod(pm.id);
                      }}
                      className="flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: INVOICES */}
      {activeSubtab === 'invoices' && (
        <div className="bg-white rounded-xl border border-blue-200 overflow-hidden">
          <div className="p-5 border-b border-blue-200 flex items-center justify-between bg-blue-50/40">
            <div>
              <h3 className="text-sm font-bold text-blue-900">
                Historial de Facturación y Comprobantes (USD)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Registro fiscal de cargos realizados con tarjetas USA, ACH, billeteras digitales, QR o Abono Bancario.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-blue-50 border-b border-blue-200 text-[11px] font-bold text-blue-900 uppercase tracking-wider">
                  <th className="py-3 px-4">Factura #</th>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Método de Pago</th>
                  <th className="py-3 px-4">Monto</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Comprobante</th>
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
                        Pagada
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setViewingInvoice(inv)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-blue-300 bg-white hover:bg-blue-50 text-blue-700 font-bold text-[11px]"
                      >
                        <Receipt className="w-3 h-3" />
                        Ver Recibo
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CHECKOUT MODAL FOR PLAN UPGRADE */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-blue-200 uppercase font-bold tracking-wider">
                  Checkout Seguro — Tarjeta, QR o Abono Bancario
                </div>
                <h3 className="text-base font-bold">
                  Suscripción al Plan {checkoutPlan.name} (
                  {selectedCycle === 'annual' ? 'Anual' : 'Mensual'})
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
              {/* Order summary */}
              <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-blue-950">
                    FormCraft {checkoutPlan.name} —{' '}
                    {selectedCycle === 'annual' ? 'Ciclo Anual (12 meses)' : 'Ciclo Mensual'}
                  </div>
                  <div className="text-[11px] text-blue-700 mt-0.5">
                    Facturado a: {currentUser.name} ({currentUser.email})
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-extrabold text-emerald-700">
                    ${getPlanPrice(checkoutPlan, selectedCycle).toFixed(2)} USD
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {selectedCycle === 'annual' ? 'por año' : 'por mes'}
                  </div>
                </div>
              </div>

              <USPaymentForm
                amountUsd={getPlanPrice(checkoutPlan, selectedCycle)}
                intervalLabel={selectedCycle === 'annual' ? 'año' : 'mes'}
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

      {/* ADD PAYMENT METHOD MODAL */}
      {isAddMethodModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-300" />
                <h3 className="text-base font-bold">Agregar Método (Tarjeta USA, QR o Cuenta Bancaria)</h3>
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
                intervalLabel="verificación"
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

      {/* RECEIPT / INVOICE MODAL */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-blue-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-300" />
                <span className="text-sm font-bold">Comprobante de Pago — {viewingInvoice.invoiceNumber}</span>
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
                    PAGADA (USD)
                  </span>
                  <div className="text-slate-500 mt-1">{formatDate(viewingInvoice.date)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Facturado a:</span>
                  <span className="font-semibold text-slate-900">{viewingInvoice.billingEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Concepto:</span>
                  <span className="font-semibold text-slate-900">Suscripción FormCraft — {viewingInvoice.planName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Método de pago:</span>
                  <span className="font-semibold text-slate-900">{viewingInvoice.paymentMethodSummary}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <span className="font-bold text-emerald-900">Total Pagado</span>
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
                  <span>Imprimir Recibo</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
