import React, { useState, useEffect, useCallback } from 'react';
import { Lock, CalendarOff, Clock, LogOut, AlertTriangle } from 'lucide-react';
import type {
  Form,
  FormSubmission,
  AppUser,
  RoleDefinition,
  SubscriptionState,
  SavedPaymentMethod,
  SubscriptionInvoice,
  SubscriptionPlan,
  BillingCycle,
  SubscriptionPlanId,
} from './types';
import {
  INITIAL_FORMS,
  INITIAL_SUBSCRIPTION,
  SUBSCRIPTION_PLANS,
} from './mockData';
import type { UserLockEvaluation } from './utils/accessControl';
import { downloadPostgresDatabase } from './utils/postgresGenerator';
import { api, ApiError, type WorkspacePayload } from './utils/apiClient';
import { Navbar, NavbarTab } from './components/Navbar';
import { AdminDashboard } from './components/AdminDashboard';
import { FormBuilder } from './components/FormBuilder/FormBuilder';
import { SubmissionsView } from './components/SubmissionsView';
import { RolesPermissionsManager } from './components/RolesPermissionsManager';
import { SubscriptionManager } from './components/SubscriptionManager';
import { LoginView } from './components/LoginView';
import { UserProfileView } from './components/UserProfileView';
import { UserAvatar } from './components/UserAvatar';
import { useI18n } from './i18n/I18nContext';

export default function App() {
  const { tr, getLockInfo } = useI18n();
  // Server-driven public auth status (no user PII)
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [superadminConfigured, setSuperadminConfigured] = useState(true);
  const [serverStatusError, setServerStatusError] = useState<string | null>(null);
  const [requestableRoles, setRequestableRoles] = useState<
    Array<{ id: string; name: string }>
  >([]);

  const SESSION_STORAGE_KEY = 'formcraft_tab_session_token';

  // Signed Bearer token kept in tab sessionStorage + React memory (cleared on logout/401/tab close)
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [restoringSession, setRestoringSession] = useState<boolean>(() => {
    try {
      return Boolean(window.sessionStorage.getItem(SESSION_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [activeUser, setActiveUser] = useState<AppUser | null>(null);
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [userLockStatus, setUserLockStatus] = useState<UserLockEvaluation>({
    isLocked: false,
    reason: null,
    detail: '',
  });

  // Server-persisted workspace state
  const [forms, setForms] = useState<Form[]>([]);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionState>(INITIAL_SUBSCRIPTION);
  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>([]);
  const [invoices, setInvoices] = useState<SubscriptionInvoice[]>([]);

  const [currentTab, setCurrentTab] = useState<NavbarTab>('admin');
  const [activeFormId, setActiveFormId] = useState<string>('');
  const [accessBanner, setAccessBanner] = useState<string | null>(null);

  const fetchAuthStatus = useCallback(async () => {
    setAuthStatusLoading(true);
    setServerStatusError(null);
    try {
      const status = await api.getAuthStatus();
      setSuperadminConfigured(status.superadminConfigured);
      setRequestableRoles(status.requestableRoles || []);
    } catch (err) {
      console.error('Failed to load auth status:', err);
      setServerStatusError(
        err instanceof Error
          ? err.message
          : tr(
              'No se pudo conectar con el servidor de autenticación.',
              'Could not connect to the authentication server.'
            )
      );
    } finally {
      setAuthStatusLoading(false);
    }
  }, [tr]);

  const persistTabToken = useCallback((token: string | null) => {
    setAuthToken(token);
    try {
      if (token) {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const applyWorkspace = useCallback((workspace: WorkspacePayload | undefined) => {
    if (!workspace || !workspace.user) {
      throw new Error(
        tr(
          'El servidor no devolvió una sesión válida. Verifica que el backend esté activo.',
          'The server did not return a valid session. Verify that the backend is running.'
        )
      );
    }
    setActiveUser(workspace.user);
    setUserPermissions(workspace.permissions || []);
    setUserLockStatus(
      workspace.lockStatus || { isLocked: false, reason: null, detail: '' }
    );
    setRoles(workspace.roles || []);
    setUsers(workspace.users || []);
    setForms(workspace.forms || []);
    setSubmissions(workspace.submissions || []);
    setSubscription(workspace.subscription || INITIAL_SUBSCRIPTION);
    setPaymentMethods(workspace.paymentMethods || []);
    setInvoices(workspace.invoices || []);
    setActiveFormId((prev) => {
      if (prev && workspace.forms.some((f) => f.id === prev)) return prev;
      return workspace.forms[0]?.id || '';
    });
  }, [tr]);

  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      await fetchAuthStatus();
      if (!authToken || activeUser) {
        if (!cancelled) setRestoringSession(false);
        return;
      }
      try {
        const ws = await api.getWorkspace(authToken);
        if (!cancelled) {
          applyWorkspace(ws);
        }
      } catch {
        if (!cancelled) {
          persistTabToken(null);
        }
      } finally {
        if (!cancelled) {
          setRestoringSession(false);
        }
      }
    };
    bootstrap();
    return () => {
      cancelled = true;
    };
    // Only run initial bootstrap on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        persistTabToken(null);
        setActiveUser(null);
        setAccessBanner(null);
        fetchAuthStatus();
        return;
      }
      setAccessBanner(
        err instanceof Error
          ? err.message
          : tr('Error al sincronizar con el servidor.', 'Error syncing with server.')
      );
    },
    [fetchAuthStatus, persistTabToken, tr]
  );

  const canAccessTab = (tab: NavbarTab, perms: string[]): boolean => {
    if (tab === 'profile') return true;
    if (tab === 'admin') return perms.includes('forms.view');
    if (tab === 'builder') return perms.includes('forms.edit') || perms.includes('forms.create');
    if (tab === 'submissions') return perms.includes('submissions.view');
    if (tab === 'templates') return perms.includes('templates.view') || perms.includes('forms.create');
    if (tab === 'roles') return perms.includes('roles.manage') || perms.includes('users.manage');
    if (tab === 'subscription') return perms.includes('billing.manage');
    return false;
  };

  useEffect(() => {
    if (activeUser && !canAccessTab(currentTab, userPermissions)) {
      setCurrentTab('admin');
    }
  }, [activeUser, userPermissions, currentTab]);

  const activeForm = forms.find((f) => f.id === activeFormId) || forms[0] || INITIAL_FORMS[0];
  const activePlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === subscription.planId) || SUBSCRIPTION_PLANS[0];

  // =========================================================================
  // AUTH HANDLERS
  // =========================================================================

  const handleLogin = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    persistTabToken(res.token);
    applyWorkspace(res.workspace);
    setSuperadminConfigured(true);
    setAccessBanner(null);
    setCurrentTab('admin');
  };

  const handleFirstRunAdminSetup = async (payload: {
    name: string;
    email: string;
    password: string;
  }) => {
    const res = await api.setupSuperadmin(payload);
    persistTabToken(res.token);
    applyWorkspace(res.workspace);
    setSuperadminConfigured(true);
    setAccessBanner(null);
    setCurrentTab('admin');
  };

  const handleRegisterAccount = async (payload: {
    kind: 'subscribe' | 'request';
    name: string;
    email: string;
    department: string;
    requestedRole: string;
    planId?: SubscriptionPlanId;
    billingCycle?: BillingCycle;
    note?: string;
    password: string;
  }) => {
    const res = await api.register(payload);
    if (res.token && res.workspace) {
      persistTabToken(res.token);
      applyWorkspace(res.workspace);
      setAccessBanner(null);
      setCurrentTab('admin');
    }
    return res;
  };

  const handleRequestPasswordReset = async (email: string) => {
    return api.requestPasswordRecovery(email);
  };

  const handleCompletePasswordReset = async (payload: {
    email: string;
    code: string;
    newPassword: string;
  }) => {
    return api.confirmPasswordRecovery(payload);
  };

  const handleLogout = async () => {
    const token = authToken;
    persistTabToken(null);
    setActiveUser(null);
    setUserPermissions([]);
    setForms([]);
    setSubmissions([]);
    setUsers([]);
    setRoles([]);
    setPaymentMethods([]);
    setInvoices([]);
    setAccessBanner(null);
    setCurrentTab('admin');
    if (token) {
      await api.logout(token).catch(() => {});
    }
    fetchAuthStatus();
  };

  // =========================================================================
  // NAVIGATION & POSTGRES DOWNLOAD
  // =========================================================================

  const handleSelectTab = (tab: NavbarTab) => {
    setAccessBanner(null);
    if (userLockStatus.isLocked) {
      setAccessBanner(activeLockInfo.detail);
      return;
    }
    if (!canAccessTab(tab, userPermissions)) {
      setAccessBanner(
        tr(
          'Acceso denegado: tu rol actual no tiene asignado este módulo.',
          'Access denied: your current role does not have access to this module.'
        )
      );
      return;
    }
    setCurrentTab(tab);
  };

  const handleDownloadPostgres = () => {
    if (userLockStatus.isLocked || !userPermissions.includes('database.view')) {
      setAccessBanner(
        tr(
          'Tu rol no tiene permiso para descargar la base de datos PostgreSQL.',
          'Your role does not have permission to download the PostgreSQL database.'
        )
      );
      return;
    }
    downloadPostgresDatabase({
      forms,
      submissions,
      roles,
      users,
      subscription,
    });
  };

  // =========================================================================
  // WORKSPACE MUTATION HANDLERS (PERSISTED ON SERVER)
  // =========================================================================

  const handleCreateNewForm = async () => {
    if (!authToken || !activeUser || userLockStatus.isLocked || !userPermissions.includes('forms.create')) {
      setAccessBanner(
        tr(
          'Tu rol actual no tiene permiso para crear formularios.',
          'Your current role does not have permission to create forms.'
        )
      );
      return;
    }
    const newId = `form-${Date.now()}`;
    const newForm: Form = {
      id: newId,
      title: tr('Nuevo Formulario Dinámico', 'New Dynamic Form'),
      description: tr('Describe el propósito de este formulario aquí...', 'Describe the purpose of this form here...'),
      status: 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      creatorId: activeUser.id,
      creatorName: activeUser.name,
      submissionCount: 0,
      theme: {
        primaryColor: '#2563eb',
        backgroundColor: '#f8fafc',
        cardColor: '#ffffff',
        textColor: '#0f172a',
        borderRadius: 'md',
        fontFamily: 'sans',
        submitButtonText: tr('Enviar Formulario', 'Submit Form'),
        thankYouTitle: tr('¡Formulario Enviado con Éxito!', 'Form Submitted Successfully!'),
        thankYouMessage: tr('Hemos registrado tus respuestas de forma segura.', 'We have securely recorded your responses.'),
      },
      fields: [
        {
          id: `f-${Date.now()}-1`,
          type: 'text',
          label: tr('Nombre y Apellido', 'Full Name'),
          placeholder: tr('Ej. Ana Morales', 'e.g., Jane Doe'),
          required: true,
          width: 'half',
        },
        {
          id: `f-${Date.now()}-2`,
          type: 'email',
          label: tr('Correo Electrónico', 'Email Address'),
          placeholder: tr('correo@ejemplo.com', 'email@example.com'),
          required: true,
          width: 'half',
        },
        {
          id: `f-${Date.now()}-3`,
          type: 'textarea',
          label: tr('Mensaje o Solicitud', 'Message or Request'),
          placeholder: tr('Escriba aquí los detalles...', 'Enter details here...'),
          required: false,
          width: 'full',
        },
      ],
    };

    try {
      const res = await api.createForm(authToken, newForm);
      applyWorkspace(res.workspace);
      setActiveFormId(newId);
      setCurrentTab('builder');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveForm = async (updatedForm: Form) => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('forms.edit')) return;
    try {
      const res = await api.updateForm(authToken, updatedForm);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDuplicateForm = async (formToClone: Form) => {
    if (!authToken || !activeUser || userLockStatus.isLocked || !userPermissions.includes('forms.create')) return;
    const clonedId = `form-${Date.now()}`;
    const clonedForm: Form = {
      ...formToClone,
      id: clonedId,
      title: `${formToClone.title} (${tr('Copia', 'Copy')})`,
      status: 'draft',
      submissionCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      creatorId: activeUser.id,
      creatorName: activeUser.name,
    };
    try {
      const res = await api.createForm(authToken, clonedForm);
      applyWorkspace(res.workspace);
      setActiveFormId(clonedId);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteForm = async (formId: string) => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('forms.delete')) return;
    if (forms.length <= 1) {
      setAccessBanner(
        tr(
          'Debe existir al menos un formulario en el sistema.',
          'At least one form must exist in the system.'
        )
      );
      return;
    }
    if (
      confirm(
        tr(
          '¿Estás seguro de que deseas eliminar este formulario y sus respuestas asociadas?',
          'Are you sure you want to delete this form and its associated submissions?'
        )
      )
    ) {
      try {
        const res = await api.deleteForm(authToken, formId);
        applyWorkspace(res.workspace);
      } catch (err) {
        handleApiError(err);
      }
    }
  };

  const handleSelectTemplate = async (templateType: string) => {
    if (!authToken || !activeUser || userLockStatus.isLocked || !userPermissions.includes('forms.create')) {
      setAccessBanner(
        tr(
          'Tu rol actual requiere permiso forms.create para usar plantillas.',
          'Your current role requires forms.create permission to use templates.'
        )
      );
      return;
    }
    let title = tr('Formulario desde Plantilla', 'Form from Template');
    let desc = tr('Formulario generado automáticamente a partir de plantilla.', 'Form automatically generated from a template.');
    const primaryColor = '#2563eb';
    const sampleFields = activeForm.fields;

    if (templateType.includes('customer-feedback')) {
      title = tr('Encuesta de Satisfacción de Clientes (NPS)', 'Customer Satisfaction Survey (NPS)');
      desc = tr(
        'Mide el nivel de recomendación, satisfacción de soporte y comentarios.',
        'Measures recommendation score, support satisfaction, and feedback.'
      );
    } else if (templateType.includes('job-application')) {
      title = tr('Postulación de Empleo con CV y Firma', 'Job Application with CV & Signature');
      desc = tr(
        'Recepción de datos de contacto, años de experiencia, CV en PDF y firma digital.',
        'Collects contact info, years of experience, PDF resume, and digital signature.'
      );
    } else if (templateType.includes('event-registration')) {
      title = tr('Registro a Conferencia de Tecnología', 'Tech Conference Registration');
      desc = tr(
        'Inscripción a talleres especializados y confirmación de asistencia.',
        'Registration for specialized workshops and attendance confirmation.'
      );
    } else if (templateType.includes('technical-support')) {
      title = tr('Solicitud de Soporte Técnico y Reporte de Fallas', 'Technical Support & Issue Report');
      desc = tr(
        'Levantamiento de tickets con asignación de severidad.',
        'Ticket intake with severity assignment.'
      );
    }

    const newId = `form-${Date.now()}`;
    const newForm: Form = {
      id: newId,
      title,
      description: desc,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      creatorId: activeUser.id,
      creatorName: activeUser.name,
      submissionCount: 0,
      theme: {
        primaryColor,
        backgroundColor: '#f8fafc',
        cardColor: '#ffffff',
        textColor: '#0f172a',
        borderRadius: 'md',
        fontFamily: 'sans',
        submitButtonText: tr('Enviar Formulario', 'Submit Form'),
        thankYouTitle: tr('¡Muchas gracias!', 'Thank You!'),
        thankYouMessage: tr(
          'Tus respuestas han sido recibidas exitosamente.',
          'Your responses have been successfully received.'
        ),
      },
      fields: sampleFields,
    };

    try {
      const res = await api.createForm(authToken, newForm);
      applyWorkspace(res.workspace);
      setActiveFormId(newId);
      setCurrentTab('builder');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleNewSubmission = async (submission: FormSubmission) => {
    if (!authToken || userLockStatus.isLocked) return;
    try {
      const res = await api.createSubmission(authToken, submission);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleUpdateSubmissionStatus = async (
    submissionId: string,
    status: FormSubmission['status']
  ) => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('submissions.change_status')) return;
    try {
      const res = await api.updateSubmissionStatus(authToken, submissionId, status);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveRole = async (updatedRole: RoleDefinition) => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('roles.manage')) return;
    try {
      const res = await api.saveRole(authToken, updatedRole);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('roles.manage')) return;
    try {
      const res = await api.deleteRole(authToken, roleId);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveUser = async (updatedUser: AppUser, password?: string) => {
    if (
      !authToken ||
      userLockStatus.isLocked ||
      (!userPermissions.includes('users.manage') && !userPermissions.includes('roles.manage'))
    ) {
      return;
    }
    const res = await api.saveUser(authToken, updatedUser, password);
    applyWorkspace(res.workspace);
  };

  const handleSetUserPassword = async (userId: string, password: string) => {
    if (
      !authToken ||
      userLockStatus.isLocked ||
      (!userPermissions.includes('users.manage') && !userPermissions.includes('roles.manage'))
    ) {
      return;
    }
    const res = await api.setUserPassword(authToken, userId, password);
    applyWorkspace(res.workspace);
  };

  const handleGenerateRecoveryCode = async (userId: string) => {
    if (!authToken) {
      throw new Error('Sesión no válida.');
    }
    const res = await api.generateRecoveryCode(authToken, userId);
    applyWorkspace(res.workspace);
    return { code: res.code, expiresAt: res.expiresAt };
  };

  const handleDeleteUser = async (userId: string) => {
    if (
      !authToken ||
      userLockStatus.isLocked ||
      (!userPermissions.includes('users.manage') && !userPermissions.includes('roles.manage'))
    ) {
      return;
    }
    try {
      const res = await api.deleteUser(authToken, userId);
      if (res.deletedSelf || !res.workspace) {
        await handleLogout();
      } else {
        applyWorkspace(res.workspace);
      }
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleChangeSubscription = async (
    nextPlan: SubscriptionPlan,
    cycle: BillingCycle,
    paymentMethod: SavedPaymentMethod,
    saveMethodToVault: boolean
  ) => {
    if (!authToken || !activeUser || userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    try {
      const res = await api.changeSubscription(authToken, {
        planId: nextPlan.id,
        billingCycle: cycle,
        paymentMethod,
        saveMethodToVault,
      });
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleToggleAutoRenew = async () => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    try {
      const res = await api.toggleAutoRenew(authToken);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleCancelSubscription = async () => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    try {
      const res = await api.cancelSubscription(authToken);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleAddPaymentMethod = async (method: SavedPaymentMethod) => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    try {
      const res = await api.addPaymentMethod(authToken, method);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSetDefaultPaymentMethod = async (methodId: string) => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    try {
      const res = await api.setDefaultPaymentMethod(authToken, methodId);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeletePaymentMethod = async (methodId: string) => {
    if (!authToken || userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    try {
      const res = await api.deletePaymentMethod(authToken, methodId);
      applyWorkspace(res.workspace);
    } catch (err) {
      handleApiError(err);
    }
  };

  if (restoringSession && authToken && !activeUser) {
    return (
      <div className="min-h-screen bg-blue-50/50 flex items-center justify-center p-6">
        <div className="bg-white border-2 border-blue-200 rounded-xl px-6 py-4 text-xs font-bold text-blue-900 shadow-sm">
          {tr('Restaurando sesión segura...', 'Restoring secure session...')}
        </div>
      </div>
    );
  }

  // Show Confidential Server-Backed Login screen when unauthenticated
  if (!activeUser || !authToken) {
    return (
      <LoginView
        superadminConfigured={superadminConfigured}
        authStatusLoading={authStatusLoading}
        serverStatusError={serverStatusError}
        onRetryStatus={fetchAuthStatus}
        requestableRoles={requestableRoles}
        onLogin={handleLogin}
        onFirstRunAdminSetup={handleFirstRunAdminSetup}
        onRegisterAccount={handleRegisterAccount}
        onRequestPasswordReset={handleRequestPasswordReset}
        onCompletePasswordReset={handleCompletePasswordReset}
      />
    );
  }

  const activeLockInfo = getLockInfo(activeUser, subscription);

  const activeUserRole =
    roles.find((r) => r.id === activeUser.role) || {
      id: activeUser.role,
      name: activeUser.role,
      description: '',
      badgeBg: 'bg-blue-50',
      badgeText: 'text-blue-700',
      badgeBorder: 'border-blue-300',
      permissions: userPermissions,
    };

  const defaultPaymentMethod =
    paymentMethods.find((pm) => pm.isDefault) || paymentMethods[0];

  return (
    <div className="min-h-screen bg-blue-50/30 text-slate-900 flex flex-col font-sans">
      {/* Navigation Bar with Language Switcher, Profile, Subscription Type, PostgreSQL Download & Logout */}
      <Navbar
        currentTab={currentTab}
        onSelectTab={handleSelectTab}
        currentUser={activeUser}
        roles={roles}
        globalSubscription={subscription}
        onNewForm={handleCreateNewForm}
        onDownloadPostgres={handleDownloadPostgres}
        onLogout={handleLogout}
        userPermissions={userPermissions}
        activePlanName={activePlan.name}
      />

      {/* Access Denial / Server Feedback Banner */}
      {accessBanner && !userLockStatus.isLocked && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-red-50 border border-red-300 text-red-900 text-xs font-bold">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{accessBanner}</span>
            </div>
            <button
              onClick={() => setAccessBanner(null)}
              className="text-red-700 hover:text-red-900 underline text-[11px]"
            >
              {tr('Cerrar', 'Close')}
            </button>
          </div>
        </div>
      )}

      {/* Main Content Areas or Lockout Screen */}
      <main className="flex-1">
        {userLockStatus.isLocked ? (
          <div className="max-w-xl mx-auto px-4 py-16">
            <div className="bg-white rounded-2xl border-2 border-red-500 overflow-hidden shadow-lg">
              <div className="bg-red-600 text-white px-6 py-5 flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                  {userLockStatus.reason === 'subscription_expired' ? (
                    <CalendarOff className="w-6 h-6 text-white" />
                  ) : userLockStatus.reason === 'temp_timeout' ? (
                    <Clock className="w-6 h-6 text-white" />
                  ) : (
                    <Lock className="w-6 h-6 text-white" />
                  )}
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-red-100">
                    {tr('Acceso Restringido por Seguridad', 'Security Restricted Access')}
                  </span>
                  <h2 className="text-lg font-extrabold">
                    {userLockStatus.reason === 'subscription_expired'
                      ? tr('Suscripción Expirada', 'Subscription Expired')
                      : userLockStatus.reason === 'temp_timeout'
                      ? tr('Cuenta en Bloqueo Temporal', 'Account Temporarily Locked')
                      : tr('Usuario Bloqueado', 'Account Locked')}
                  </h2>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                  <UserAvatar
                    name={activeUser.name}
                    roleId={activeUser.role}
                    isLocked
                    size="lg"
                  />
                  <div>
                    <div className="text-sm font-bold text-slate-900">{activeUser.name}</div>
                    <div className="text-xs text-slate-600">
                      {activeUser.email} • {activeUser.department}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 leading-relaxed font-medium">
                  <strong className="block text-red-700 mb-1">
                    {tr('Motivo del bloqueo:', 'Lock reason:')}
                  </strong>
                  {activeLockInfo.detail}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {tr(
                    'Mientras tu cuenta permanezca bloqueada o con la suscripción vencida, todos los módulos quedan deshabilitados. Solicita al Superadmin reactivar tu acceso o ampliar la fecha de suscripción.',
                    'While your account remains locked or your subscription is expired, all modules are disabled. Ask the Superadmin to reactivate your access or extend your subscription date.'
                  )}
                </p>

                <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                  <button
                    onClick={handleLogout}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{tr('Cerrar Sesión e Iniciar con Otra Cuenta', 'Sign Out and Use Another Account')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {currentTab === 'admin' && (
              <AdminDashboard
                forms={forms}
                submissions={submissions}
                users={users}
                currentUser={activeUser}
                roles={roles}
                userPermissions={userPermissions}
                activePlanName={activePlan.name}
                initialSubtab="forms"
                onEditForm={(formId) => {
                  if (!userPermissions.includes('forms.edit')) return;
                  setActiveFormId(formId);
                  setCurrentTab('builder');
                }}
                onViewSubmissions={(formId) => {
                  if (!userPermissions.includes('submissions.view')) return;
                  setActiveFormId(formId);
                  setCurrentTab('submissions');
                }}
                onNewForm={handleCreateNewForm}
                onDuplicateForm={handleDuplicateForm}
                onDeleteForm={handleDeleteForm}
                onSelectTemplate={handleSelectTemplate}
                onNewSubmission={handleNewSubmission}
                onOpenRolesTab={() => handleSelectTab('roles')}
                onOpenSubscriptionTab={() => handleSelectTab('subscription')}
                onDownloadPostgres={handleDownloadPostgres}
              />
            )}

            {currentTab === 'builder' &&
              (userPermissions.includes('forms.edit') || userPermissions.includes('forms.create')) && (
                <FormBuilder
                  form={activeForm}
                  onSaveForm={handleSaveForm}
                  onBackToDashboard={() => setCurrentTab('admin')}
                  readOnly={!userPermissions.includes('forms.edit')}
                />
              )}

            {currentTab === 'submissions' && userPermissions.includes('submissions.view') && (
              <SubmissionsView
                forms={forms}
                submissions={submissions}
                selectedFormId={activeFormId}
                userPermissions={userPermissions}
                onSelectFormId={setActiveFormId}
                onUpdateSubmissionStatus={handleUpdateSubmissionStatus}
              />
            )}

            {currentTab === 'templates' &&
              (userPermissions.includes('templates.view') || userPermissions.includes('forms.create')) && (
                <AdminDashboard
                  forms={forms}
                  submissions={submissions}
                  users={users}
                  currentUser={activeUser}
                  roles={roles}
                  userPermissions={userPermissions}
                  activePlanName={activePlan.name}
                  initialSubtab="templates"
                  onEditForm={(formId) => {
                    if (!userPermissions.includes('forms.edit')) return;
                    setActiveFormId(formId);
                    setCurrentTab('builder');
                  }}
                  onViewSubmissions={(formId) => {
                    if (!userPermissions.includes('submissions.view')) return;
                    setActiveFormId(formId);
                    setCurrentTab('submissions');
                  }}
                  onNewForm={handleCreateNewForm}
                  onDuplicateForm={handleDuplicateForm}
                  onDeleteForm={handleDeleteForm}
                  onSelectTemplate={handleSelectTemplate}
                  onNewSubmission={handleNewSubmission}
                  onOpenRolesTab={() => handleSelectTab('roles')}
                  onOpenSubscriptionTab={() => handleSelectTab('subscription')}
                  onDownloadPostgres={handleDownloadPostgres}
                />
              )}

            {currentTab === 'roles' &&
              (userPermissions.includes('roles.manage') || userPermissions.includes('users.manage')) && (
                <RolesPermissionsManager
                  roles={roles}
                  users={users}
                  currentUser={activeUser}
                  globalSubscription={subscription}
                  onSaveRole={handleSaveRole}
                  onDeleteRole={handleDeleteRole}
                  onSaveUser={handleSaveUser}
                  onSetUserPassword={handleSetUserPassword}
                  onGenerateRecoveryCode={handleGenerateRecoveryCode}
                  onDeleteUser={handleDeleteUser}
                />
              )}

            {currentTab === 'subscription' && userPermissions.includes('billing.manage') && (
              <SubscriptionManager
                subscription={subscription}
                paymentMethods={paymentMethods}
                invoices={invoices}
                currentUser={activeUser}
                formsCount={forms.length}
                usersCount={users.length}
                canManageBilling={userPermissions.includes('billing.manage')}
                onChangeSubscription={handleChangeSubscription}
                onToggleAutoRenew={handleToggleAutoRenew}
                onCancelSubscription={handleCancelSubscription}
                onAddPaymentMethod={handleAddPaymentMethod}
                onSetDefaultPaymentMethod={handleSetDefaultPaymentMethod}
                onDeletePaymentMethod={handleDeletePaymentMethod}
              />
            )}

            {currentTab === 'profile' && (
              <UserProfileView
                currentUser={activeUser}
                role={activeUserRole}
                userPermissions={userPermissions}
                subscription={subscription}
                activePlan={activePlan}
                defaultPaymentMethod={defaultPaymentMethod}
                canManageBilling={userPermissions.includes('billing.manage')}
                onOpenSubscription={() => handleSelectTab('subscription')}
                onUpdatePassword={async (newPassword) => {
                  if (!authToken) throw new Error('Sesión inválida.');
                  const res = await api.updateOwnPassword(authToken, newPassword);
                  applyWorkspace(res.workspace);
                }}
                onLogout={handleLogout}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
