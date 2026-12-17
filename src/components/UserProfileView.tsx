import React, { useState } from 'react';
import {
  User,
  CreditCard,
  ShieldCheck,
  Calendar,
  Mail,
  Building2,
  CheckCircle2,
  Lock,
  KeyRound,
  LogOut,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import {
  AppUser,
  RoleDefinition,
  SavedPaymentMethod,
  SubscriptionPlan,
  SubscriptionState,
} from '../types';
import { ALL_PERMISSIONS } from '../mockData';
import { UserAvatar } from './UserAvatar';
import { useI18n } from '../i18n/I18nContext';

interface UserProfileViewProps {
  currentUser: AppUser;
  role: RoleDefinition;
  userPermissions: string[];
  subscription: SubscriptionState;
  activePlan: SubscriptionPlan;
  defaultPaymentMethod?: SavedPaymentMethod;
  canManageBilling: boolean;
  onOpenSubscription: () => void;
  onUpdatePassword: (newPassword: string) => Promise<void>;
  onLogout: () => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  currentUser,
  role,
  userPermissions,
  subscription,
  activePlan,
  defaultPaymentMethod,
  canManageBilling,
  onOpenSubscription,
  onUpdatePassword,
  onLogout,
}) => {
  const { tr, locale, getRoleName, getRoleDescription, getPermissionText, getPlanText, getLockInfo } =
    useI18n();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdFeedback, setPwdFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const lockEval = getLockInfo(currentUser, subscription);
  const planText = getPlanText(activePlan);

  const formatDate = (iso?: string | null) => {
    if (!iso) return tr('Sin vencimiento asignado', 'No expiration assigned');
    try {
      return new Date(iso).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);
    if (newPassword.length < 6) {
      setPwdFeedback({
        type: 'err',
        text: tr(
          'La contraseña debe tener al menos 6 caracteres.',
          'Password must be at least 6 characters.'
        ),
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdFeedback({
        type: 'err',
        text: tr('Las contraseñas no coinciden.', 'Passwords do not match.'),
      });
      return;
    }
    try {
      await onUpdatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPwdFeedback({
        type: 'ok',
        text: tr(
          'Contraseña actualizada en el servidor de forma segura. Ya puedes usarla desde cualquier navegador o equipo.',
          'Password updated securely on the server. You can now use it from any browser or device.'
        ),
      });
    } catch (err) {
      setPwdFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : tr('Error al actualizar la contraseña.', 'Failed to update password.'),
      });
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Profile Header Banner */}
      <div className="bg-blue-700 text-white rounded-xl p-6 border-2 border-blue-800 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <UserAvatar
            name={currentUser.name}
            roleId={currentUser.role}
            isLocked={lockEval.isLocked}
            size="xl"
            inverted
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-extrabold">{currentUser.name}</h1>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded border ${role.badgeBg} ${role.badgeText} ${role.badgeBorder}`}
              >
                {getRoleName(role)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-blue-100 mt-1">
              <span className="flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> {currentUser.email}
              </span>
              <span className="flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> {currentUser.department}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold border border-red-400 transition-colors shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>{tr('Cerrar Sesión (Salir)', 'Sign Out')}</span>
        </button>
      </div>

      {/* Main 2-Column Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Subscription Type & Billing Summary */}
        <div className="bg-white rounded-xl border-2 border-emerald-300 overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 bg-emerald-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                <h2 className="text-sm font-extrabold">{tr('Tipo de Suscripción y Vigencia', 'Subscription Plan & Term')}</h2>
              </div>
              <span className="px-2.5 py-0.5 rounded bg-white text-emerald-700 text-[11px] font-extrabold uppercase">
                {activePlan.name}
              </span>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                    {tr('Plan Contratado', 'Subscribed Plan')}
                  </span>
                  <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                    FormCraft {activePlan.name}
                  </div>
                  <p className="text-slate-600 mt-0.5">{planText.tagline}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-2xl font-extrabold text-emerald-700">
                    $
                    {subscription.billingCycle === 'annual'
                      ? activePlan.annualMonthlyPriceUsd
                      : activePlan.monthlyPriceUsd}
                  </div>
                  <span className="text-[11px] text-slate-600 font-semibold">
                    USD / {tr('mes', 'mo')} ({subscription.billingCycle === 'annual' ? tr('Anual', 'Annual') : tr('Mensual', 'Monthly')})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200">
                  <div className="text-[11px] font-bold text-blue-800">{tr('Estado de Suscripción', 'Subscription Status')}</div>
                  <div className="mt-1 flex items-center gap-1.5 font-extrabold text-slate-900">
                    {subscription.status === 'active' ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span className="text-emerald-700">{tr('Activa', 'Active')}</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 text-red-600" />
                        <span className="text-red-700">{tr('Cancelación Programada', 'Scheduled Cancellation')}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200">
                  <div className="text-[11px] font-bold text-blue-800">{tr('Renovación de Organización', 'Organization Renewal')}</div>
                  <div className="mt-1 flex items-center gap-1.5 font-bold text-slate-900">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <span>{formatDate(subscription.currentPeriodEnd)}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200">
                  <div className="text-[11px] font-bold text-blue-800">{tr('Vigencia Personal de Cuenta', 'Personal Account Term')}</div>
                  <div className="mt-1 font-bold text-slate-900">
                    {currentUser.role === 'owner'
                      ? tr('Acceso Vitalicio (Superadmin)', 'Lifetime Access (Superadmin)')
                      : formatDate(currentUser.subscriptionExpiresAt)}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200">
                  <div className="text-[11px] font-bold text-blue-800">{tr('Método de Pago Activo', 'Active Payment Method')}</div>
                  <div className="mt-1 font-bold text-slate-900 truncate">
                    {defaultPaymentMethod ? defaultPaymentMethod.label : tr('Sin método asignado', 'No method assigned')}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {tr('Beneficios incluidos en tu plan', 'Benefits included in your plan')}
                </div>
                <ul className="space-y-1.5">
                  {planText.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2 text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {canManageBilling && (
            <div className="px-5 py-3.5 bg-emerald-50 border-t border-emerald-200 flex justify-end">
              <button
                onClick={onOpenSubscription}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition-colors"
              >
                <span>{tr('Cambiar Plan o Método de Pago', 'Change Plan or Payment Method')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Card 2: Account Details, Permissions & Password Security */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-blue-200 overflow-hidden">
            <div className="px-5 py-4 bg-blue-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4" />
                <h2 className="text-sm font-extrabold">{tr('Perfil y Permisos Efectivos', 'Profile & Effective Permissions')}</h2>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-800 border border-blue-500">
                {userPermissions.length} {tr('permisos', 'permissions')}
              </span>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200">
                <div className="font-bold text-blue-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>
                    {tr('Origen de permisos:', 'Permission source:')}{' '}
                    {Array.isArray(currentUser.customPermissions)
                      ? tr('Personalizados por Superadmin', 'Customized by Superadmin')
                      : tr(`Heredados del rol "${getRoleName(role)}"`, `Inherited from "${getRoleName(role)}" role`)}
                  </span>
                </div>
                <p className="text-slate-600 mt-1">{getRoleDescription(role)}</p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ALL_PERMISSIONS.filter((p) => userPermissions.includes(p.key)).map((perm) => (
                  <span
                    key={perm.key}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    {getPermissionText(perm).name}
                  </span>
                ))}
              </div>

              {lockEval.isLocked && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-300 text-red-800 font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{lockEval.detail}</span>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-blue-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-blue-50 border-b border-blue-200 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-700" />
              <h3 className="text-xs font-extrabold text-blue-950 uppercase tracking-wider">
                {tr('Seguridad de Cuenta y Contraseña', 'Account & Password Security')}
              </h3>
            </div>

            <form onSubmit={handleSavePassword} className="p-5 space-y-3 text-xs">
              {pwdFeedback && (
                <div
                  className={`p-3 rounded-lg border font-bold ${
                    pwdFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-red-50 border-red-300 text-red-800'
                  }`}
                >
                  {pwdFeedback.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Nueva Contraseña', 'New Password')}</label>
                  <input
                    type="password"
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={tr('Mínimo 6 caracteres', 'At least 6 characters')}
                    className="w-full px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Confirmar Contraseña', 'Confirm Password')}</label>
                  <input
                    type="password"
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={tr('Repite la contraseña', 'Repeat password')}
                    className="w-full px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-bold transition-colors"
                >
                  {currentUser.hasPassword
                    ? tr('Actualizar Contraseña', 'Update Password')
                    : tr('Establecer Contraseña', 'Set Password')}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
