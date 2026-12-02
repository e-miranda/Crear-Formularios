import React, { useState, useEffect, useMemo } from 'react';
import { Lock, CalendarOff, Clock, LogOut, AlertTriangle } from 'lucide-react';
import {
  Form,
  FormSubmission,
  AppUser,
  RoleDefinition,
  SubscriptionState,
  SavedPaymentMethod,
  SubscriptionInvoice,
  SubscriptionPlan,
  BillingCycle,
} from './types';
import {
  INITIAL_FORMS,
  INITIAL_SUBMISSIONS,
  INITIAL_USERS,
  INITIAL_ROLES,
  INITIAL_SUBSCRIPTION,
  INITIAL_PAYMENT_METHODS,
  INITIAL_INVOICES,
  SUBSCRIPTION_PLANS,
  ALL_PERMISSIONS,
} from './mockData';
import { getEffectivePermissions, evaluateUserLockStatus } from './utils/accessControl';
import { downloadPostgresDatabase } from './utils/postgresGenerator';
import { Navbar, NavbarTab } from './components/Navbar';
import { AdminDashboard } from './components/AdminDashboard';
import { FormBuilder } from './components/FormBuilder/FormBuilder';
import { SubmissionsView } from './components/SubmissionsView';
import { RolesPermissionsManager } from './components/RolesPermissionsManager';
import { SubscriptionManager } from './components/SubscriptionManager';
import { LoginView } from './components/LoginView';
import { UserProfileView } from './components/UserProfileView';

export default function App() {
  const [forms, setForms] = useState<Form[]>(() => {
    try {
      const saved = localStorage.getItem('formcraft_forms');
      return saved ? JSON.parse(saved) : INITIAL_FORMS;
    } catch {
      return INITIAL_FORMS;
    }
  });

  const [submissions, setSubmissions] = useState<FormSubmission[]>(() => {
    try {
      const saved = localStorage.getItem('formcraft_submissions');
      return saved ? JSON.parse(saved) : INITIAL_SUBMISSIONS;
    } catch {
      return INITIAL_SUBMISSIONS;
    }
  });

  const [roles, setRoles] = useState<RoleDefinition[]>(() => {
    try {
      const saved = localStorage.getItem('formcraft_roles');
      if (saved) {
        const parsed: RoleDefinition[] = JSON.parse(saved);
        const allPermKeys = ALL_PERMISSIONS.map((p) => p.key);
        return parsed.map((r) => {
          if (r.id === 'owner') {
            return {
              ...r,
              name: r.name.includes('Superadmin') ? r.name : 'Superadmin (Control Total)',
              badgeBg: 'bg-red-600',
              badgeText: 'text-white',
              badgeBorder: 'border-red-700',
              permissions: allPermKeys,
            };
          }
          if (r.id === 'admin') {
            const nextPerms = Array.from(new Set([...r.permissions, 'billing.manage', 'templates.view']));
            return {
              ...r,
              badgeBg: 'bg-blue-600',
              badgeText: 'text-white',
              badgeBorder: 'border-blue-700',
              permissions: nextPerms,
            };
          }
          if (r.id === 'creator' && !r.permissions.includes('templates.view')) {
            return {
              ...r,
              badgeBg: 'bg-emerald-600',
              badgeText: 'text-white',
              badgeBorder: 'border-emerald-700',
              permissions: [...r.permissions, 'templates.view'],
            };
          }
          return r;
        });
      }
      return INITIAL_ROLES;
    } catch {
      return INITIAL_ROLES;
    }
  });

  const [users, setUsers] = useState<AppUser[]>(() => {
    try {
      const saved = localStorage.getItem('formcraft_users');
      if (saved) {
        const parsed: AppUser[] = JSON.parse(saved);
        const normalized = parsed.map((u) => ({
          ...u,
          status: u.status || 'active',
        }));
        const hasUsr6 = normalized.some((u) => u.id === 'usr-6');
        const sampleExpired = INITIAL_USERS.find((u) => u.id === 'usr-6');
        return !hasUsr6 && sampleExpired ? [...normalized, sampleExpired] : normalized;
      }
      return INITIAL_USERS;
    } catch {
      return INITIAL_USERS;
    }
  });

  const [subscription, setSubscription] = useState<SubscriptionState>(() => {
    try {
      const saved = localStorage.getItem('formcraft_subscription');
      return saved ? JSON.parse(saved) : INITIAL_SUBSCRIPTION;
    } catch {
      return INITIAL_SUBSCRIPTION;
    }
  });

  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>(() => {
    try {
      const saved = localStorage.getItem('formcraft_payment_methods');
      return saved ? JSON.parse(saved) : INITIAL_PAYMENT_METHODS;
    } catch {
      return INITIAL_PAYMENT_METHODS;
    }
  });

  const [invoices, setInvoices] = useState<SubscriptionInvoice[]>(() => {
    try {
      const saved = localStorage.getItem('formcraft_invoices');
      return saved ? JSON.parse(saved) : INITIAL_INVOICES;
    } catch {
      return INITIAL_INVOICES;
    }
  });

  // Session held in React memory (null = logged out -> shows LoginView)
  const [authenticatedUserId, setAuthenticatedUserId] = useState<string | null>(null);
  const [currentTab, setCurrentTab] = useState<NavbarTab>('admin');
  const [activeFormId, setActiveFormId] = useState<string>(forms[0]?.id || 'form-1');
  const [accessBanner, setAccessBanner] = useState<string | null>(null);

  const activeUser = useMemo<AppUser | null>(() => {
    if (!authenticatedUserId) return null;
    return users.find((u) => u.id === authenticatedUserId) || null;
  }, [users, authenticatedUserId]);

  const userPermissions = useMemo<string[]>(
    () => (activeUser ? getEffectivePermissions(activeUser, roles) : []),
    [activeUser, roles]
  );

  const userLockStatus = useMemo(
    () =>
      activeUser
        ? evaluateUserLockStatus(activeUser, subscription)
        : { isLocked: false, reason: null, detail: '' },
    [activeUser, subscription]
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

  useEffect(() => {
    try {
      localStorage.setItem('formcraft_forms', JSON.stringify(forms));
    } catch (e) {
      console.error(e);
    }
  }, [forms]);

  useEffect(() => {
    try {
      localStorage.setItem('formcraft_submissions', JSON.stringify(submissions));
    } catch (e) {
      console.error(e);
    }
  }, [submissions]);

  useEffect(() => {
    try {
      localStorage.setItem('formcraft_roles', JSON.stringify(roles));
    } catch (e) {
      console.error(e);
    }
  }, [roles]);

  useEffect(() => {
    try {
      localStorage.setItem('formcraft_users', JSON.stringify(users));
    } catch (e) {
      console.error(e);
    }
  }, [users]);

  useEffect(() => {
    try {
      localStorage.setItem('formcraft_subscription', JSON.stringify(subscription));
    } catch (e) {
      console.error(e);
    }
  }, [subscription]);

  useEffect(() => {
    try {
      localStorage.setItem('formcraft_payment_methods', JSON.stringify(paymentMethods));
    } catch (e) {
      console.error(e);
    }
  }, [paymentMethods]);

  useEffect(() => {
    try {
      localStorage.setItem('formcraft_invoices', JSON.stringify(invoices));
    } catch (e) {
      console.error(e);
    }
  }, [invoices]);

  const activeForm = forms.find((f) => f.id === activeFormId) || forms[0] || INITIAL_FORMS[0];
  const activePlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === subscription.planId) || SUBSCRIPTION_PLANS[0];

  const handleLoginSuccess = (user: AppUser) => {
    setAccessBanner(null);
    setAuthenticatedUserId(user.id);
    setCurrentTab('admin');
  };

  const handleFirstRunAdminSetup = (payload: {
    name: string;
    email: string;
    passwordHash: string;
    passwordSalt: string;
  }): AppUser => {
    const existingOwner = users.find((u) => u.role === 'owner');
    if (existingOwner && existingOwner.passwordHash) {
      return existingOwner;
    }

    const updatedOwner: AppUser = existingOwner
      ? {
          ...existingOwner,
          name: payload.name,
          email: payload.email,
          passwordHash: payload.passwordHash,
          passwordSalt: payload.passwordSalt,
          status: 'active',
          passwordResetRequestedAt: null,
        }
      : {
          id: `usr-${Date.now()}`,
          name: payload.name,
          email: payload.email,
          role: 'owner',
          avatar:
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
          department: 'Dirección General',
          status: 'active',
          subscriptionExpiresAt: null,
          passwordHash: payload.passwordHash,
          passwordSalt: payload.passwordSalt,
        };

    setUsers((prev) =>
      existingOwner
        ? prev.map((u) => (u.id === existingOwner.id ? updatedOwner : u))
        : [updatedOwner, ...prev]
    );
    return updatedOwner;
  };

  const handleRegisterAccount = (payload: {
    kind: 'subscribe' | 'request';
    name: string;
    email: string;
    department: string;
    requestedRole: string;
    planId?: SubscriptionState['planId'];
    billingCycle?: BillingCycle;
    note?: string;
    passwordHash: string;
    passwordSalt: string;
  }): { ok: boolean; user?: AppUser; message: string } => {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const exists = users.some(
      (u) => u.email.trim().toLowerCase() === normalizedEmail
    );
    if (exists) {
      return {
        ok: false,
        message:
          'No fue posible completar el registro con ese correo. Si ya tienes cuenta, inicia sesión o recupera tu clave.',
      };
    }

    const safeRole =
      payload.requestedRole === 'owner' || payload.requestedRole === 'admin'
        ? 'creator'
        : payload.requestedRole;

    const now = new Date();
    const periodEnd = new Date(now);
    if (payload.billingCycle === 'annual') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const isSubscription = payload.kind === 'subscribe';
    const newUser: AppUser = {
      id: `usr-${Date.now()}`,
      name: payload.name,
      email: normalizedEmail,
      role: isSubscription ? 'creator' : safeRole,
      avatar:
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      department: payload.department,
      status: isSubscription ? 'active' : 'inactive',
      pendingApproval: !isSubscription,
      requestedRole: safeRole,
      requestedPlanId: payload.planId,
      accountNote: payload.note,
      subscriptionExpiresAt: periodEnd.toISOString(),
      passwordHash: payload.passwordHash,
      passwordSalt: payload.passwordSalt,
    };

    setUsers((prev) => [...prev, newUser]);

    if (isSubscription && payload.planId) {
      setSubscription({
        planId: payload.planId,
        billingCycle: payload.billingCycle || 'monthly',
        status: 'active',
        currentPeriodEnd: periodEnd.toISOString(),
        autoRenew: true,
      });
      return {
        ok: true,
        user: newUser,
        message: 'Suscripción activada correctamente.',
      };
    }

    return {
      ok: true,
      message:
        'Solicitud enviada correctamente. El Superadmin revisará y activará tu cuenta corporativa.',
    };
  };

  const handleRequestPasswordReset = (targetEmail: string) => {
    const normalized = targetEmail.trim().toLowerCase();
    setUsers((prev) =>
      prev.map((u) =>
        u.email.trim().toLowerCase() === normalized
          ? { ...u, passwordResetRequestedAt: new Date().toISOString() }
          : u
      )
    );
  };

  const handleCompletePasswordReset = (
    targetEmail: string,
    passwordHash: string,
    passwordSalt: string
  ): boolean => {
    const normalized = targetEmail.trim().toLowerCase();
    const exists = users.some(
      (u) => u.email.trim().toLowerCase() === normalized
    );
    if (!exists) return false;

    setUsers((prev) =>
      prev.map((u) =>
        u.email.trim().toLowerCase() === normalized
          ? {
              ...u,
              passwordHash,
              passwordSalt,
              passwordResetRequestedAt: null,
            }
          : u
      )
    );
    return true;
  };

  const handleLogout = () => {
    setAuthenticatedUserId(null);
    setAccessBanner(null);
    setCurrentTab('admin');
  };

  const handleSelectTab = (tab: NavbarTab) => {
    setAccessBanner(null);
    if (userLockStatus.isLocked) {
      setAccessBanner(userLockStatus.detail);
      return;
    }
    if (!canAccessTab(tab, userPermissions)) {
      setAccessBanner('Acceso denegado: tu rol actual no tiene asignado este módulo.');
      return;
    }
    setCurrentTab(tab);
  };

  const handleDownloadPostgres = () => {
    if (userLockStatus.isLocked || !userPermissions.includes('database.view')) {
      setAccessBanner('Tu rol no tiene permiso para descargar la base de datos PostgreSQL.');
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

  const handleCreateNewForm = () => {
    if (!activeUser || userLockStatus.isLocked || !userPermissions.includes('forms.create')) {
      setAccessBanner('Tu rol actual no tiene permiso para crear formularios.');
      return;
    }
    const newId = `form-${Date.now()}`;
    const newForm: Form = {
      id: newId,
      title: 'Nuevo Formulario Dinámico',
      description: 'Describe el propósito de este formulario aquí...',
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
        submitButtonText: 'Enviar Formulario',
        thankYouTitle: '¡Formulario Enviado con Éxito!',
        thankYouMessage: 'Hemos registrado tus respuestas de forma segura.',
      },
      fields: [
        {
          id: `f-${Date.now()}-1`,
          type: 'text',
          label: 'Nombre y Apellido',
          placeholder: 'Ej. Ana Morales',
          required: true,
          width: 'half',
        },
        {
          id: `f-${Date.now()}-2`,
          type: 'email',
          label: 'Correo Electrónico',
          placeholder: 'correo@ejemplo.com',
          required: true,
          width: 'half',
        },
        {
          id: `f-${Date.now()}-3`,
          type: 'textarea',
          label: 'Mensaje o Solicitud',
          placeholder: 'Escriba aquí los detalles...',
          required: false,
          width: 'full',
        },
      ],
    };

    setForms([newForm, ...forms]);
    setActiveFormId(newId);
    setCurrentTab('builder');
  };

  const handleSaveForm = (updatedForm: Form) => {
    if (userLockStatus.isLocked || !userPermissions.includes('forms.edit')) return;
    setForms((prev) =>
      prev.map((f) => (f.id === updatedForm.id ? updatedForm : f))
    );
  };

  const handleDuplicateForm = (formToClone: Form) => {
    if (!activeUser || userLockStatus.isLocked || !userPermissions.includes('forms.create')) return;
    const clonedId = `form-${Date.now()}`;
    const clonedForm: Form = {
      ...formToClone,
      id: clonedId,
      title: `${formToClone.title} (Copia)`,
      status: 'draft',
      submissionCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      creatorId: activeUser.id,
      creatorName: activeUser.name,
    };
    setForms([clonedForm, ...forms]);
    setActiveFormId(clonedId);
  };

  const handleDeleteForm = (formId: string) => {
    if (userLockStatus.isLocked || !userPermissions.includes('forms.delete')) return;
    if (forms.length <= 1) {
      setAccessBanner('Debe existir al menos un formulario en el sistema.');
      return;
    }
    if (confirm('¿Estás seguro de que deseas eliminar este formulario y sus respuestas asociadas?')) {
      setForms((prev) => prev.filter((f) => f.id !== formId));
      setSubmissions((prev) => prev.filter((s) => s.formId !== formId));
      if (activeFormId === formId) {
        const remaining = forms.filter((f) => f.id !== formId);
        setActiveFormId(remaining[0]?.id || '');
      }
    }
  };

  const handleSelectTemplate = (templateType: string) => {
    if (!activeUser || userLockStatus.isLocked || !userPermissions.includes('forms.create')) {
      setAccessBanner('Tu rol actual requiere permiso forms.create para usar plantillas.');
      return;
    }
    let title = 'Formulario desde Plantilla';
    let desc = 'Formulario generado automáticamente a partir de plantilla.';
    const primaryColor = '#2563eb';
    const sampleFields = activeForm.fields;

    if (templateType.includes('customer-feedback')) {
      title = 'Encuesta de Satisfacción de Clientes (NPS)';
      desc = 'Mide el nivel de recomendación, satisfacción de soporte y comentarios.';
    } else if (templateType.includes('job-application')) {
      title = 'Postulación de Empleo con CV y Firma';
      desc = 'Recepción de datos de contacto, años de experiencia, CV en PDF y firma digital.';
    } else if (templateType.includes('event-registration')) {
      title = 'Registro a Conferencia de Tecnología';
      desc = 'Inscripción a talleres especializados y confirmación de asistencia.';
    } else if (templateType.includes('technical-support')) {
      title = 'Solicitud de Soporte Técnico y Reporte de Fallas';
      desc = 'Levantamiento de tickets con asignación de severidad.';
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
        submitButtonText: 'Enviar Formulario',
        thankYouTitle: '¡Muchas gracias!',
        thankYouMessage: 'Tus respuestas han sido recibidas exitosamente.',
      },
      fields: sampleFields,
    };

    setForms([newForm, ...forms]);
    setActiveFormId(newId);
    setCurrentTab('builder');
  };

  const handleNewSubmission = (submission: FormSubmission) => {
    if (userLockStatus.isLocked) return;
    setSubmissions([submission, ...submissions]);
    setForms((prev) =>
      prev.map((f) =>
        f.id === submission.formId
          ? { ...f, submissionCount: f.submissionCount + 1 }
          : f
      )
    );
  };

  const handleUpdateSubmissionStatus = (
    submissionId: string,
    status: FormSubmission['status']
  ) => {
    if (userLockStatus.isLocked || !userPermissions.includes('submissions.change_status')) return;
    setSubmissions((prev) =>
      prev.map((s) => (s.id === submissionId ? { ...s, status } : s))
    );
  };

  const handleSaveRole = (updatedRole: RoleDefinition) => {
    if (userLockStatus.isLocked || !userPermissions.includes('roles.manage')) return;
    setRoles((prev) => {
      const exists = prev.some((r) => r.id === updatedRole.id);
      if (exists) {
        return prev.map((r) => (r.id === updatedRole.id ? updatedRole : r));
      }
      return [...prev, updatedRole];
    });
  };

  const handleDeleteRole = (roleId: string) => {
    if (userLockStatus.isLocked || !userPermissions.includes('roles.manage')) return;
    setRoles((prev) => prev.filter((r) => r.id !== roleId));
  };

  const handleSaveUser = (updatedUser: AppUser) => {
    if (
      userLockStatus.isLocked ||
      (!userPermissions.includes('users.manage') && !userPermissions.includes('roles.manage'))
    ) {
      return;
    }
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === updatedUser.id);
      if (exists) {
        return prev.map((u) => (u.id === updatedUser.id ? updatedUser : u));
      }
      return [...prev, updatedUser];
    });
  };

  const handleDeleteUser = (userId: string) => {
    if (
      userLockStatus.isLocked ||
      (!userPermissions.includes('users.manage') && !userPermissions.includes('roles.manage'))
    ) {
      return;
    }
    if (users.length <= 1) {
      setAccessBanner('Debe existir al menos un usuario en la plataforma.');
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (activeUser?.id === userId) {
      handleLogout();
    }
  };

  const handleChangeSubscription = (
    nextPlan: SubscriptionPlan,
    cycle: BillingCycle,
    paymentMethod: SavedPaymentMethod,
    saveMethodToVault: boolean
  ) => {
    if (!activeUser || userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;

    const now = new Date();
    const nextEnd = new Date(now);
    if (cycle === 'annual') {
      nextEnd.setFullYear(nextEnd.getFullYear() + 1);
    } else {
      nextEnd.setMonth(nextEnd.getMonth() + 1);
    }

    setSubscription({
      planId: nextPlan.id,
      billingCycle: cycle,
      status: 'active',
      currentPeriodEnd: nextEnd.toISOString(),
      autoRenew: true,
    });

    if (saveMethodToVault) {
      setPaymentMethods((prev) => {
        const exists = prev.some((m) => m.id === paymentMethod.id);
        if (exists) return prev;
        return [paymentMethod, ...prev];
      });
    }

    const amountUsd =
      cycle === 'annual' ? nextPlan.annualMonthlyPriceUsd * 12 : nextPlan.monthlyPriceUsd;

    if (amountUsd > 0) {
      const invNum = `INV-US-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const newInvoice: SubscriptionInvoice = {
        id: `inv-${Date.now()}`,
        invoiceNumber: invNum,
        date: now.toISOString(),
        planId: nextPlan.id,
        planName: `${nextPlan.name} (${cycle === 'annual' ? 'Anual' : 'Mensual'})`,
        billingCycle: cycle,
        amountUsd,
        paymentMethodSummary: paymentMethod.label,
        paymentType: paymentMethod.type,
        status: 'paid',
        billingEmail: activeUser.email,
      };
      setInvoices((prev) => [newInvoice, ...prev]);
    }
  };

  const handleToggleAutoRenew = () => {
    if (userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    setSubscription((prev) => ({
      ...prev,
      autoRenew: !prev.autoRenew,
      status: !prev.autoRenew ? 'active' : prev.status,
    }));
  };

  const handleCancelSubscription = () => {
    if (userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    setSubscription((prev) => ({
      ...prev,
      autoRenew: false,
      status: 'canceled',
    }));
  };

  const handleAddPaymentMethod = (method: SavedPaymentMethod) => {
    if (userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    setPaymentMethods((prev) => [method, ...prev.map((m) => ({ ...m, isDefault: false }))]);
  };

  const handleSetDefaultPaymentMethod = (methodId: string) => {
    if (userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    setPaymentMethods((prev) =>
      prev.map((m) => ({ ...m, isDefault: m.id === methodId }))
    );
  };

  const handleDeletePaymentMethod = (methodId: string) => {
    if (userLockStatus.isLocked || !userPermissions.includes('billing.manage')) return;
    setPaymentMethods((prev) => {
      const filtered = prev.filter((m) => m.id !== methodId);
      if (filtered.length > 0 && !filtered.some((m) => m.isDefault)) {
        filtered[0] = { ...filtered[0], isDefault: true };
      }
      return filtered;
    });
  };

  // Show Confidential Login screen for all users when unauthenticated
  if (!activeUser) {
    return (
      <LoginView
        users={users}
        roles={roles}
        onLoginSuccess={handleLoginSuccess}
        onFirstRunAdminSetup={handleFirstRunAdminSetup}
        onRegisterAccount={handleRegisterAccount}
        onRequestPasswordReset={handleRequestPasswordReset}
        onCompletePasswordReset={handleCompletePasswordReset}
      />
    );
  }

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
      {/* Navigation Bar with Profile, Subscription Type, PostgreSQL Download & Logout */}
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

      {/* Access Denial Banner */}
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
              Cerrar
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
                    Acceso Restringido por Seguridad
                  </span>
                  <h2 className="text-lg font-extrabold">
                    {userLockStatus.reason === 'subscription_expired'
                      ? 'Suscripción Expirada'
                      : userLockStatus.reason === 'temp_timeout'
                      ? 'Cuenta en Bloqueo Temporal'
                      : 'Usuario Bloqueado'}
                  </h2>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                  <img
                    src={activeUser.avatar}
                    alt={activeUser.name}
                    className="w-11 h-11 rounded-full object-cover border-2 border-red-400"
                  />
                  <div>
                    <div className="text-sm font-bold text-slate-900">{activeUser.name}</div>
                    <div className="text-xs text-slate-600">
                      {activeUser.email} • {activeUser.department}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 leading-relaxed font-medium">
                  <strong className="block text-red-700 mb-1">Motivo del bloqueo:</strong>
                  {userLockStatus.detail}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Mientras tu cuenta permanezca bloqueada o con la suscripción vencida, todos los módulos quedan deshabilitados. Solicita al <strong>Superadmin</strong> reactivar tu acceso o ampliar la fecha de suscripción.
                </p>

                <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                  <button
                    onClick={handleLogout}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Cerrar Sesión e Iniciar con Otra Cuenta</span>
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
                onUpdatePassword={(passwordHash, passwordSalt) => {
                  setUsers((prev) =>
                    prev.map((u) =>
                      u.id === activeUser.id
                        ? { ...u, passwordHash, passwordSalt }
                        : u
                    )
                  );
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
