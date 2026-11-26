import React, { useState, useEffect, useMemo } from 'react';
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
} from './mockData';
import { Navbar } from './components/Navbar';
import { AdminDashboard } from './components/AdminDashboard';
import { FormBuilder } from './components/FormBuilder/FormBuilder';
import { SubmissionsView } from './components/SubmissionsView';
import { LaravelMySQLView } from './components/LaravelMySQLView';
import { RolesPermissionsManager } from './components/RolesPermissionsManager';
import { SubscriptionManager } from './components/SubscriptionManager';

export default function App() {
  // Local storage persistence with safe fallback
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
        // Ensure system owner & admin roles always get billing.manage if upgraded from older cache
        return parsed.map((r) =>
          (r.id === 'owner' || r.id === 'admin') && !r.permissions.includes('billing.manage')
            ? { ...r, permissions: [...r.permissions, 'billing.manage'] }
            : r
        );
      }
      return INITIAL_ROLES;
    } catch {
      return INITIAL_ROLES;
    }
  });

  const [users, setUsers] = useState<AppUser[]>(() => {
    try {
      const saved = localStorage.getItem('formcraft_users');
      return saved ? JSON.parse(saved) : INITIAL_USERS;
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

  const [currentUser, setCurrentUser] = useState<AppUser>(() => {
    return users[0] || INITIAL_USERS[0];
  });

  const [currentTab, setCurrentTab] = useState<
    'admin' | 'builder' | 'submissions' | 'templates' | 'laravel' | 'roles' | 'subscription'
  >('admin');

  const [activeFormId, setActiveFormId] = useState<string>(forms[0]?.id || 'form-1');

  // Compute active user permissions
  const userPermissions = useMemo<string[]>(() => {
    const userRole = (roles || []).find((r) => r.id === currentUser?.role);
    if (userRole) {
      return userRole.permissions;
    }
    if (currentUser?.role === 'owner') {
      return [
        'forms.view',
        'forms.create',
        'forms.edit',
        'forms.delete',
        'submissions.view',
        'submissions.export_excel',
        'submissions.export_pdf',
        'submissions.change_status',
        'users.manage',
        'roles.manage',
        'billing.manage',
        'database.view',
      ];
    }
    return ['forms.view', 'submissions.view'];
  }, [roles, currentUser]);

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

  // Handle switching tabs with permission guard
  const handleSelectTab = (
    tab: 'admin' | 'builder' | 'submissions' | 'templates' | 'laravel' | 'roles' | 'subscription'
  ) => {
    if (tab === 'builder' && !userPermissions.includes('forms.edit') && !userPermissions.includes('forms.create')) {
      alert('Tu rol actual no tiene permisos para editar la estructura del formulario.');
      return;
    }
    if (tab === 'roles' && !userPermissions.includes('roles.manage')) {
      alert('Tu rol actual no tiene permisos para administrar roles.');
      return;
    }
    setCurrentTab(tab);
  };

  // Create new blank form
  const handleCreateNewForm = () => {
    if (!userPermissions.includes('forms.create')) {
      alert('Tu rol actual no tiene permisos para crear nuevos formularios.');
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
      creatorId: currentUser.id,
      creatorName: currentUser.name,
      submissionCount: 0,
      theme: {
        primaryColor: '#0f172a',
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

  // Handle saving form from builder
  const handleSaveForm = (updatedForm: Form) => {
    setForms((prev) =>
      prev.map((f) => (f.id === updatedForm.id ? updatedForm : f))
    );
  };

  // Handle duplicating a form
  const handleDuplicateForm = (formToClone: Form) => {
    const clonedId = `form-${Date.now()}`;
    const clonedForm: Form = {
      ...formToClone,
      id: clonedId,
      title: `${formToClone.title} (Copia)`,
      status: 'draft',
      submissionCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      creatorId: currentUser.id,
      creatorName: currentUser.name,
    };
    setForms([clonedForm, ...forms]);
    setActiveFormId(clonedId);
  };

  // Handle deleting a form
  const handleDeleteForm = (formId: string) => {
    if (forms.length <= 1) {
      alert('Debe existir al menos un formulario en el sistema.');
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

  // Handle creating form from template
  const handleSelectTemplate = (templateType: string) => {
    let title = 'Formulario desde Plantilla';
    let desc = 'Formulario generado automáticamente a partir de plantilla.';
    let primaryColor = '#0f172a';
    let sampleFields = activeForm.fields;

    if (templateType.includes('customer-feedback')) {
      title = 'Encuesta de Satisfacción de Clientes (NPS)';
      desc = 'Mide el nivel de recomendación, satisfacción de soporte y comentarios.';
      primaryColor = '#0f172a';
    } else if (templateType.includes('job-application')) {
      title = 'Postulación de Empleo con CV y Firma';
      desc = 'Recepción de datos de contacto, años de experiencia, CV en PDF y firma digital.';
      primaryColor = '#0f172a';
    } else if (templateType.includes('event-registration')) {
      title = 'Registro a Conferencia de Tecnología';
      desc = 'Inscripción a talleres especializados y confirmación de asistencia.';
      primaryColor = '#0f172a';
    } else if (templateType.includes('technical-support')) {
      title = 'Solicitud de Soporte Técnico y Reporte de Fallas';
      desc = 'Levantamiento de tickets con asignación de severidad.';
      primaryColor = '#0f172a';
    }

    const newId = `form-${Date.now()}`;
    const newForm: Form = {
      id: newId,
      title,
      description: desc,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      creatorId: currentUser.id,
      creatorName: currentUser.name,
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

  // Handle new submission from preview simulator
  const handleNewSubmission = (submission: FormSubmission) => {
    setSubmissions([submission, ...submissions]);
    setForms((prev) =>
      prev.map((f) =>
        f.id === submission.formId
          ? { ...f, submissionCount: f.submissionCount + 1 }
          : f
      )
    );
  };

  // Handle submission status change
  const handleUpdateSubmissionStatus = (
    submissionId: string,
    status: FormSubmission['status']
  ) => {
    setSubmissions((prev) =>
      prev.map((s) => (s.id === submissionId ? { ...s, status } : s))
    );
  };

  // Role CRUD handlers
  const handleSaveRole = (updatedRole: RoleDefinition) => {
    setRoles((prev) => {
      const exists = prev.some((r) => r.id === updatedRole.id);
      if (exists) {
        return prev.map((r) => (r.id === updatedRole.id ? updatedRole : r));
      }
      return [...prev, updatedRole];
    });
  };

  const handleDeleteRole = (roleId: string) => {
    setRoles((prev) => prev.filter((r) => r.id !== roleId));
  };

  // User CRUD handlers
  const handleSaveUser = (updatedUser: AppUser) => {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === updatedUser.id);
      if (exists) {
        return prev.map((u) => (u.id === updatedUser.id ? updatedUser : u));
      }
      return [...prev, updatedUser];
    });
    if (currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
    }
  };

  const handleDeleteUser = (userId: string) => {
    if (users.length <= 1) {
      alert('Debe existir al menos un usuario en la plataforma.');
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (currentUser.id === userId) {
      const remaining = users.filter((u) => u.id !== userId);
      setCurrentUser(remaining[0]);
    }
  };

  // Subscription & US Payment Handlers
  const handleChangeSubscription = (
    nextPlan: SubscriptionPlan,
    cycle: BillingCycle,
    paymentMethod: SavedPaymentMethod,
    saveMethodToVault: boolean
  ) => {
    if (!userPermissions.includes('billing.manage')) return;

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
        billingEmail: currentUser.email,
      };
      setInvoices((prev) => [newInvoice, ...prev]);
    }
  };

  const handleToggleAutoRenew = () => {
    if (!userPermissions.includes('billing.manage')) return;
    setSubscription((prev) => ({
      ...prev,
      autoRenew: !prev.autoRenew,
      status: !prev.autoRenew ? 'active' : prev.status,
    }));
  };

  const handleCancelSubscription = () => {
    if (!userPermissions.includes('billing.manage')) return;
    setSubscription((prev) => ({
      ...prev,
      autoRenew: false,
      status: 'canceled',
    }));
  };

  const handleAddPaymentMethod = (method: SavedPaymentMethod) => {
    if (!userPermissions.includes('billing.manage')) return;
    setPaymentMethods((prev) => [method, ...prev.map((m) => ({ ...m, isDefault: false }))]);
  };

  const handleSetDefaultPaymentMethod = (methodId: string) => {
    if (!userPermissions.includes('billing.manage')) return;
    setPaymentMethods((prev) =>
      prev.map((m) => ({ ...m, isDefault: m.id === methodId }))
    );
  };

  const handleDeletePaymentMethod = (methodId: string) => {
    if (!userPermissions.includes('billing.manage')) return;
    setPaymentMethods((prev) => {
      const filtered = prev.filter((m) => m.id !== methodId);
      if (filtered.length > 0 && !filtered.some((m) => m.isDefault)) {
        filtered[0] = { ...filtered[0], isDefault: true };
      }
      return filtered;
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Navigation Bar with Role Switcher */}
      <Navbar
        currentTab={currentTab}
        onSelectTab={handleSelectTab}
        currentUser={currentUser}
        availableUsers={users}
        roles={roles}
        onSwitchUser={setCurrentUser}
        onNewForm={handleCreateNewForm}
        userPermissions={userPermissions}
        activePlanName={activePlan.name}
      />

      {/* Main Content Areas */}
      <main className="flex-1">
        {currentTab === 'admin' && (
          <AdminDashboard
            forms={forms}
            submissions={submissions}
            users={users}
            currentUser={currentUser}
            roles={roles}
            userPermissions={userPermissions}
            activePlanName={activePlan.name}
            onEditForm={(formId) => {
              setActiveFormId(formId);
              setCurrentTab('builder');
            }}
            onViewSubmissions={(formId) => {
              setActiveFormId(formId);
              setCurrentTab('submissions');
            }}
            onNewForm={handleCreateNewForm}
            onDuplicateForm={handleDuplicateForm}
            onDeleteForm={handleDeleteForm}
            onSelectTemplate={handleSelectTemplate}
            onNewSubmission={handleNewSubmission}
            onOpenRolesTab={() => setCurrentTab('roles')}
            onOpenSubscriptionTab={() => setCurrentTab('subscription')}
          />
        )}

        {currentTab === 'builder' && (
          <FormBuilder
            form={activeForm}
            onSaveForm={handleSaveForm}
            onBackToDashboard={() => setCurrentTab('admin')}
            readOnly={!userPermissions.includes('forms.edit')}
          />
        )}

        {currentTab === 'submissions' && (
          <SubmissionsView
            forms={forms}
            submissions={submissions}
            selectedFormId={activeFormId}
            userPermissions={userPermissions}
            onSelectFormId={setActiveFormId}
            onUpdateSubmissionStatus={handleUpdateSubmissionStatus}
          />
        )}

        {currentTab === 'templates' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
            <AdminDashboard
              forms={forms}
              submissions={submissions}
              users={users}
              currentUser={currentUser}
              roles={roles}
              userPermissions={userPermissions}
              activePlanName={activePlan.name}
              onEditForm={(formId) => {
                setActiveFormId(formId);
                setCurrentTab('builder');
              }}
              onViewSubmissions={(formId) => {
                setActiveFormId(formId);
                setCurrentTab('submissions');
              }}
              onNewForm={handleCreateNewForm}
              onDuplicateForm={handleDuplicateForm}
              onDeleteForm={handleDeleteForm}
              onSelectTemplate={handleSelectTemplate}
              onNewSubmission={handleNewSubmission}
              onOpenRolesTab={() => setCurrentTab('roles')}
              onOpenSubscriptionTab={() => setCurrentTab('subscription')}
            />
          </div>
        )}

        {currentTab === 'laravel' && <LaravelMySQLView />}

        {currentTab === 'roles' && (
          <RolesPermissionsManager
            roles={roles}
            users={users}
            currentUser={currentUser}
            onSaveRole={handleSaveRole}
            onDeleteRole={handleDeleteRole}
            onSaveUser={handleSaveUser}
            onDeleteUser={handleDeleteUser}
          />
        )}

        {currentTab === 'subscription' && (
          <SubscriptionManager
            subscription={subscription}
            paymentMethods={paymentMethods}
            invoices={invoices}
            currentUser={currentUser}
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
      </main>
    </div>
  );
}
