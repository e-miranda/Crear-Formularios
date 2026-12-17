import React, { useState } from 'react';
import {
  Layers,
  Mail,
  Lock,
  LogIn,
  ShieldCheck,
  AlertCircle,
  KeyRound,
  Eye,
  EyeOff,
  UserPlus,
  CheckCircle2,
  CreditCard,
  Building2,
  User as UserIcon,
  ArrowLeft,
  Sparkles,
  Send,
  Loader2,
} from 'lucide-react';
import type { BillingCycle, SubscriptionPlanId } from '../types';
import { SUBSCRIPTION_PLANS } from '../mockData';
import type { WorkspacePayload } from '../utils/apiClient';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useI18n } from '../i18n/I18nContext';

type AuthMode = 'login' | 'signup' | 'recover' | 'first_run_admin';
type SignupKind = 'subscribe' | 'request';

interface LoginViewProps {
  superadminConfigured: boolean;
  authStatusLoading: boolean;
  serverStatusError?: string | null;
  onRetryStatus?: () => void;
  requestableRoles: Array<{ id: string; name: string }>;
  onLogin: (email: string, password: string) => Promise<void>;
  onFirstRunAdminSetup: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onRegisterAccount: (payload: {
    kind: SignupKind;
    name: string;
    email: string;
    department: string;
    requestedRole: string;
    planId?: SubscriptionPlanId;
    billingCycle?: BillingCycle;
    note?: string;
    password: string;
  }) => Promise<{ ok: boolean; pending?: boolean; message?: string; workspace?: WorkspacePayload }>;
  onRequestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  onCompletePasswordReset: (payload: {
    email: string;
    code: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; message: string }>;
}

export const LoginView: React.FC<LoginViewProps> = ({
  superadminConfigured,
  authStatusLoading,
  serverStatusError,
  onRetryStatus,
  requestableRoles,
  onLogin,
  onFirstRunAdminSetup,
  onRegisterAccount,
  onRequestPasswordReset,
  onCompletePasswordReset,
}) => {
  const { tr, getRoleName } = useI18n();

  const [mode, setMode] = useState<AuthMode>('login');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Login fields (always blank by default for confidentiality)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run Superadmin setup fields (only when server confirms no Superadmin password exists)
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');

  // Signup / Request Account fields
  const [signupKind, setSignupKind] = useState<SignupKind>('subscribe');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regDepartment, setRegDepartment] = useState('');
  const [regRole, setRegRole] = useState(requestableRoles[0]?.id || 'creator');
  const [regPlanId, setRegPlanId] = useState<SubscriptionPlanId>('pro');
  const [regBillingCycle, setRegBillingCycle] = useState<BillingCycle>('monthly');
  const [regNote, setRegNote] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  // Password recovery fields (server-verified 6-digit code issued by Superadmin)
  const [recEmail, setRecEmail] = useState('');
  const [recStep, setRecStep] = useState<'request' | 'verify'>('request');
  const [recCodeInput, setRecCodeInput] = useState('');
  const [recNewPassword, setRecNewPassword] = useState('');
  const [recConfirmPassword, setRecConfirmPassword] = useState('');

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg(tr('Ingresa tu correo electrónico y contraseña.', 'Enter your email and password.'));
      return;
    }

    setIsSubmitting(true);
    try {
      await onLogin(email.trim().toLowerCase(), password);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr('No fue posible validar el acceso. Intenta nuevamente.', 'Could not verify access. Please try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFirstRunSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!adminName.trim() || !adminEmail.trim()) {
      setErrorMsg(tr('Completa el nombre y el correo del Superadmin.', 'Complete the Superadmin name and email.'));
      return;
    }
    if (adminPassword.length < 6) {
      setErrorMsg(tr('La contraseña debe tener al menos 6 caracteres.', 'Password must be at least 6 characters.'));
      return;
    }
    if (adminPassword !== adminConfirm) {
      setErrorMsg(tr('Las contraseñas ingresadas no coinciden.', 'Entered passwords do not match.'));
      return;
    }

    setIsSubmitting(true);
    try {
      await onFirstRunAdminSetup({
        name: adminName.trim(),
        email: adminEmail.trim().toLowerCase(),
        password: adminPassword,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr('Error al configurar la cuenta inicial.', 'Error setting up initial account.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!regName.trim() || !regEmail.trim() || !regDepartment.trim()) {
      setErrorMsg(tr('Completa todos los campos obligatorios.', 'Complete all required fields.'));
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg(tr('La contraseña debe tener al menos 6 caracteres.', 'Password must be at least 6 characters.'));
      return;
    }
    if (regPassword !== regConfirm) {
      setErrorMsg(tr('Las contraseñas no coinciden.', 'Passwords do not match.'));
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onRegisterAccount({
        kind: signupKind,
        name: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        department: regDepartment.trim(),
        requestedRole: signupKind === 'subscribe' ? 'creator' : regRole,
        planId: signupKind === 'subscribe' ? regPlanId : undefined,
        billingCycle: signupKind === 'subscribe' ? regBillingCycle : undefined,
        note: regNote.trim() || undefined,
        password: regPassword,
      });

      if (res.pending && res.message) {
        setInfoMsg(res.message);
        setRegName('');
        setRegEmail('');
        setRegDepartment('');
        setRegNote('');
        setRegPassword('');
        setRegConfirm('');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr('Ocurrió un error al procesar tu solicitud.', 'An error occurred while processing your request.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const normalized = recEmail.trim().toLowerCase();
    if (!normalized) {
      setErrorMsg(tr('Ingresa el correo electrónico de tu cuenta.', 'Enter your account email.'));
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onRequestPasswordReset(normalized);
      setRecStep('verify');
      setInfoMsg(res.message);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr('Error al solicitar la recuperación.', 'Error requesting password recovery.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!/^\d{6}$/.test(recCodeInput.trim())) {
      setErrorMsg(
        tr(
          'Ingresa el código numérico de 6 dígitos emitido por el Superadmin.',
          'Enter the 6-digit numeric code issued by the Superadmin.'
        )
      );
      return;
    }
    if (recNewPassword.length < 6) {
      setErrorMsg(tr('La nueva contraseña debe tener al menos 6 caracteres.', 'New password must be at least 6 characters.'));
      return;
    }
    if (recNewPassword !== recConfirmPassword) {
      setErrorMsg(tr('Las contraseñas ingresadas no coinciden.', 'Entered passwords do not match.'));
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onCompletePasswordReset({
        email: recEmail.trim().toLowerCase(),
        code: recCodeInput.trim(),
        newPassword: recNewPassword,
      });
      setRecCodeInput('');
      setRecNewPassword('');
      setRecConfirmPassword('');
      setRecStep('request');
      setMode('login');
      setEmail(recEmail.trim().toLowerCase());
      setPassword('');
      setInfoMsg(res.message);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr('Error al actualizar la contraseña.', 'Error updating password.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-blue-50/50 flex flex-col justify-between py-5 px-4 sm:px-6">
      {/* Top Bar with Language Switcher */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-xs font-extrabold text-blue-900">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <span>FormCraft Enterprise</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-600 hidden sm:inline">
            {tr('Idioma:', 'Language:')}
          </span>
          <LanguageSwitcher />
        </div>
      </div>

      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch my-auto">
        {/* Left Brand & Security Information Panel (Strictly NO user PII shown) */}
        <div className="lg:col-span-5 bg-blue-700 text-white rounded-2xl border-2 border-blue-800 p-7 flex flex-col justify-between shadow-lg">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white text-blue-700 flex items-center justify-center shadow-xs shrink-0">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl font-extrabold tracking-tight">FormCraft</span>
                  <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold uppercase">
                    Enterprise
                  </span>
                </div>
                <p className="text-xs text-blue-100">
                  {tr('Plataforma Privada de Formularios Dinámicos', 'Private Dynamic Forms Platform')}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-lg font-extrabold leading-snug">
                {tr(
                  'Acceso confidencial protegido por rol y suscripción',
                  'Confidential access protected by role and subscription'
                )}
              </h2>
              <p className="text-xs text-blue-100 leading-relaxed">
                {tr(
                  'Por seguridad corporativa, este portal no expone cuentas registradas. Ingresa con tu correo y contraseña asignada, suscríbete a un plan o solicita una cuenta empresarial.',
                  'For corporate security, this portal does not expose registered accounts. Sign in with your assigned email and password, subscribe to a plan, or request a company account.'
                )}
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="p-3.5 rounded-xl bg-blue-800/70 border border-blue-600 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold">
                    {tr('Control de Acceso Estricto (RBAC)', 'Strict Access Control (RBAC)')}
                  </div>
                  <p className="text-[11px] text-blue-100 mt-0.5">
                    {tr(
                      'Cada usuario accede únicamente a los formularios, respuestas y módulos autorizados por el Superadmin desde cualquier navegador o equipo.',
                      'Each user only accesses forms, submissions, and modules authorized by the Superadmin from any browser or device.'
                    )}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-800/70 border border-blue-600 flex items-start gap-3">
                <CreditCard className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold">
                    {tr('Suscripciones Flexibles USA, QR y Banco', 'Flexible US, QR & Bank Subscriptions')}
                  </div>
                  <p className="text-[11px] text-blue-100 mt-0.5">
                    {tr(
                      'Planes Starter, Professional, Business USA y Enterprise con respaldo descargable en PostgreSQL.',
                      'Starter, Professional, Business USA, and Enterprise plans with downloadable PostgreSQL backup.'
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-blue-600 flex items-center justify-end text-[11px] text-blue-100">
            <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">
              {tr('Portal Seguro', 'Secure Portal')}
            </span>
          </div>
        </div>

        {/* Right Confidential Authentication Panel */}
        <div className="lg:col-span-7 bg-white rounded-2xl border-2 border-blue-600 shadow-lg overflow-hidden flex flex-col">
          {/* Top Mode Navigation */}
          <div className="grid grid-cols-3 border-b border-blue-200 bg-blue-50/70 text-xs font-bold">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-3.5 px-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                mode === 'login' || mode === 'first_run_admin'
                  ? 'border-blue-600 bg-white text-blue-700'
                  : 'border-transparent text-slate-600 hover:text-blue-700'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{tr('Iniciar Sesión', 'Sign In')}</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-3.5 px-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                mode === 'signup'
                  ? 'border-emerald-600 bg-white text-emerald-700'
                  : 'border-transparent text-slate-600 hover:text-emerald-700'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{tr('Suscribirse / Solicitar', 'Subscribe / Request')}</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('recover')}
              className={`py-3.5 px-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                mode === 'recover'
                  ? 'border-red-600 bg-white text-red-700'
                  : 'border-transparent text-slate-600 hover:text-red-700'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{tr('Recuperar Clave', 'Recover Password')}</span>
            </button>
          </div>

          <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-4">
            {/* Global Alerts */}
            <div className="space-y-3">
              {serverStatusError && (
                <div className="flex items-start justify-between gap-2 p-3 rounded-lg bg-red-50 border border-red-300 text-red-900 text-xs font-bold">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{serverStatusError}</span>
                  </div>
                  {onRetryStatus && (
                    <button
                      type="button"
                      onClick={onRetryStatus}
                      className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold shrink-0"
                    >
                      {tr('Reintentar', 'Retry')}
                    </button>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}
            </div>

            {/* MODE 1: STANDARD CONFIDENTIAL LOGIN */}
            {mode === 'login' && (
              <form
                onSubmit={handleLoginSubmit}
                className="space-y-4 flex-1 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div>
                    <h1 className="text-lg font-extrabold text-slate-900">
                      {tr('Acceso a tu Cuenta', 'Sign In to Your Account')}
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tr(
                        'Ingresa tus credenciales privadas para acceder a tu espacio de trabajo.',
                        'Enter your private credentials to access your workspace.'
                      )}
                    </p>
                  </div>

                  {authStatusLoading ? (
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-2 text-xs text-blue-900 font-semibold">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      <span>{tr('Verificando estado del servidor...', 'Checking server status...')}</span>
                    </div>
                  ) : (
                    !superadminConfigured && (
                      <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-blue-950">
                          <strong className="block font-extrabold">
                            {tr('Configuración Inicial de Administrador', 'Initial Administrator Setup')}
                          </strong>
                          <span className="text-[11px] text-blue-800">
                            {tr(
                              'Aún no se ha definido la contraseña maestra del Superadmin en el servidor.',
                              'The Superadmin master password has not yet been set on the server.'
                            )}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => switchMode('first_run_admin')}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 transition-colors"
                        >
                          {tr('Activar Superadmin', 'Activate Superadmin')}
                        </button>
                      </div>
                    )
                  )}

                  <div>
                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                      {tr('Correo Electrónico', 'Email Address')}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-blue-500 absolute left-3 top-2.5" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setErrorMsg(null);
                        }}
                        placeholder={tr('usuario@empresa.com', 'user@company.com')}
                        className="w-full pl-9 pr-3 py-2.5 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-blue-900">
                        {tr('Contraseña', 'Password')}
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode('recover')}
                        className="text-[11px] font-bold text-red-600 hover:text-red-700 hover:underline"
                      >
                        {tr('¿Olvidaste tu contraseña?', 'Forgot your password?')}
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-blue-500 absolute left-3 top-2.5" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={tr('Ingresa tu contraseña', 'Enter your password')}
                        className="w-full pl-9 pr-9 py-2.5 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-blue-600"
                        aria-label={tr('Mostrar u ocultar contraseña', 'Show or hide password')}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-2 space-y-3">
                  <button
                    type="submit"
                    disabled={isSubmitting || authStatusLoading}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors border border-blue-700"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>
                      {isSubmitting
                        ? tr('Verificando...', 'Verifying...')
                        : tr('Ingresar de Forma Segura', 'Sign In Securely')}
                    </span>
                  </button>

                  <div className="text-center text-[11px] text-slate-600 pt-1">
                    {tr('¿Aún no tienes acceso?', "Don't have access yet?")}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-bold text-emerald-700 hover:underline"
                    >
                      {tr('Suscríbete a un plan o solicita una cuenta', 'Subscribe to a plan or request an account')}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* MODE 1B: FIRST-RUN SUPERADMIN CLAIM */}
            {mode === 'first_run_admin' && !superadminConfigured && (
              <form onSubmit={handleFirstRunSubmit} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-lg font-extrabold text-blue-950">
                      {tr('Configuración Inicial de Superadmin', 'Initial Superadmin Setup')}
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tr(
                        'Define el correo y contraseña maestra. Quedará guardada en el servidor para todos los navegadores y equipos.',
                        'Set the master email and password. It will be stored on the server across all browsers and devices.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-xs font-bold text-blue-700 hover:underline flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {tr('Volver', 'Back')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-blue-900 mb-1">
                      {tr('Nombre del Superadmin', 'Superadmin Name')}
                    </label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder={tr('Ej. Dirección TI', 'e.g., IT Management')}
                      className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-blue-900 mb-1">
                      {tr('Correo de Administrador', 'Administrator Email')}
                    </label>
                    <input
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder={tr('admin@tuempresa.com', 'admin@yourcompany.com')}
                      className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-blue-900 mb-1">
                      {tr('Contraseña Inicial (mín. 6 caracteres)', 'Initial Password (min. 6 chars)')}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-blue-900 mb-1">
                      {tr('Confirmar Contraseña', 'Confirm Password')}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={adminConfirm}
                      onChange={(e) => setAdminConfirm(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors border border-emerald-700"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {isSubmitting
                      ? tr('Guardando en servidor...', 'Saving on server...')
                      : tr('Guardar Credenciales de Superadmin e Ingresar', 'Save Superadmin Credentials & Sign In')}
                  </span>
                </button>
              </form>
            )}

            {/* MODE 2: SUBSCRIBE OR REQUEST ACCOUNT */}
            {mode === 'signup' && (
              <form onSubmit={handleSignupSubmit} className="space-y-4">
                <div>
                  <h1 className="text-lg font-extrabold text-slate-900">
                    {tr('Suscribirse o Solicitar Cuenta', 'Subscribe or Request Account')}
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {tr(
                      'Elige si deseas activar una suscripción propia o enviar una solicitud de acceso corporativo al Superadmin.',
                      'Choose whether to activate your own subscription or send a corporate access request to the Superadmin.'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-blue-50 border border-blue-200">
                  <button
                    type="button"
                    onClick={() => {
                      setSignupKind('subscribe');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      signupKind === 'subscribe'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-blue-900 hover:bg-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{tr('Suscribirme a un Plan', 'Subscribe to a Plan')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSignupKind('request');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      signupKind === 'request'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-blue-900 hover:bg-white'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{tr('Solicitar Cuenta Corporativa', 'Request Corporate Account')}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {tr('Nombre Completo', 'Full Name')}
                    </label>
                    <div className="relative">
                      <UserIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder={tr('Ej. Laura Castillo', 'e.g., Laura Castillo')}
                        className="w-full pl-8 pr-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {tr('Correo Electrónico', 'Email Address')}
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder={tr('nombre@empresa.com', 'name@company.com')}
                        className="w-full pl-8 pr-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {tr('Empresa o Departamento', 'Company or Department')}
                    </label>
                    <div className="relative">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        value={regDepartment}
                        onChange={(e) => setRegDepartment(e.target.value)}
                        placeholder={tr('Ej. Operaciones / Finanzas', 'e.g., Operations / Finance')}
                        className="w-full pl-8 pr-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  {signupKind === 'subscribe' ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {tr('Ciclo de Suscripción', 'Billing Cycle')}
                      </label>
                      <select
                        value={regBillingCycle}
                        onChange={(e) =>
                          setRegBillingCycle(e.target.value as BillingCycle)
                        }
                        className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg bg-white font-semibold"
                      >
                        <option value="monthly">{tr('Mensual', 'Monthly')}</option>
                        <option value="annual">{tr('Anual (Ahorra hasta 20%)', 'Annual (Save up to 20%)')}</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {tr('Rol Solicitado', 'Requested Role')}
                      </label>
                      <select
                        value={regRole}
                        onChange={(e) => setRegRole(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg bg-white font-semibold"
                      >
                        {requestableRoles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {getRoleName(r)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {signupKind === 'subscribe' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {tr('Selecciona tu Plan de Suscripción', 'Select Your Subscription Plan')}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {SUBSCRIPTION_PLANS.map((plan) => {
                        const price =
                          regBillingCycle === 'annual'
                            ? plan.annualMonthlyPriceUsd
                            : plan.monthlyPriceUsd;
                        const selected = regPlanId === plan.id;
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            onClick={() => setRegPlanId(plan.id)}
                            className={`p-2.5 rounded-lg border-2 text-left transition-all ${
                              selected
                                ? 'border-emerald-600 bg-emerald-50'
                                : 'border-slate-200 hover:border-blue-300 bg-white'
                            }`}
                          >
                            <div className="text-[11px] font-extrabold text-slate-900">
                              {plan.name}
                            </div>
                            <div className="text-sm font-extrabold text-emerald-700 mt-0.5">
                              ${price}
                              <span className="text-[10px] text-slate-500 font-normal">
                                {tr('/mes', '/mo')}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {tr('Motivo de la Solicitud (opcional)', 'Reason for Request (optional)')}
                    </label>
                    <input
                      type="text"
                      value={regNote}
                      onChange={(e) => setRegNote(e.target.value)}
                      placeholder={tr(
                        'Ej. Acceso para gestionar encuestas del área comercial',
                        'e.g., Access to manage sales team surveys'
                      )}
                      className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {tr('Contraseña (mín. 6 caracteres)', 'Password (min. 6 chars)')}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {tr('Confirmar Contraseña', 'Confirm Password')}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full py-2.5 px-4 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${
                    signupKind === 'subscribe'
                      ? 'bg-emerald-600 hover:bg-emerald-700 border border-emerald-700'
                      : 'bg-blue-600 hover:bg-blue-700 border border-blue-700'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {signupKind === 'subscribe'
                      ? tr('Crear Cuenta y Activar Suscripción', 'Create Account & Activate Subscription')
                      : tr('Enviar Solicitud al Superadmin', 'Send Request to Superadmin')}
                  </span>
                </button>
              </form>
            )}

            {/* MODE 3: RECOVER PASSWORD */}
            {mode === 'recover' && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-lg font-extrabold text-slate-900">
                    {tr('Recuperar Contraseña', 'Recover Password')}
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {tr(
                      'Notifica al Superadmin para recibir un código temporal de 6 dígitos o restablecer tu clave.',
                      'Notify the Superadmin to receive a temporary 6-digit code or reset your password.'
                    )}
                  </p>
                </div>

                {recStep === 'request' ? (
                  <form onSubmit={handleRequestRecovery} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-blue-900 mb-1.5">
                        {tr('Correo Electrónico Registrado', 'Registered Email Address')}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-blue-500 absolute left-3 top-2.5" />
                        <input
                          type="email"
                          required
                          value={recEmail}
                          onChange={(e) => setRecEmail(e.target.value)}
                          placeholder={tr('usuario@empresa.com', 'user@company.com')}
                          className="w-full pl-9 pr-3 py-2.5 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors border border-red-700"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{tr('Solicitar Recuperación de Clave', 'Request Password Recovery')}</span>
                    </button>

                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setRecStep('verify');
                        }}
                        className="text-xs font-bold text-blue-700 hover:underline"
                      >
                        {tr(
                          '¿Ya tienes un código de 6 dígitos? Ingrésalo aquí',
                          'Already have a 6-digit code? Enter it here'
                        )}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmRecovery} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {tr('Correo Electrónico', 'Email Address')}
                      </label>
                      <input
                        type="email"
                        required
                        value={recEmail}
                        onChange={(e) => setRecEmail(e.target.value)}
                        placeholder={tr('usuario@empresa.com', 'user@company.com')}
                        className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {tr('Código de 6 Dígitos (emitido por Superadmin)', '6-Digit Code (issued by Superadmin)')}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={recCodeInput}
                        onChange={(e) => setRecCodeInput(e.target.value)}
                        placeholder={tr('Ej. 123456', 'e.g., 123456')}
                        className="w-full px-3 py-2 text-xs font-mono tracking-widest border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {tr('Nueva Contraseña', 'New Password')}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={recNewPassword}
                          onChange={(e) => setRecNewPassword(e.target.value)}
                          placeholder={tr('Mínimo 6 caracteres', 'Minimum 6 characters')}
                          className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {tr('Confirmar Nueva Contraseña', 'Confirm New Password')}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={recConfirmPassword}
                          onChange={(e) => setRecConfirmPassword(e.target.value)}
                          placeholder={tr('Repite la contraseña', 'Repeat password')}
                          className="w-full px-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRecStep('request');
                          setErrorMsg(null);
                        }}
                        className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        {tr('Volver', 'Back')}
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{tr('Restablecer Contraseña', 'Reset Password')}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="h-4" />
    </div>
  );
};
