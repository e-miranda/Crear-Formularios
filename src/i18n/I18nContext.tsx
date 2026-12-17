import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { RoleDefinition, SubscriptionPlan, AppUser, SubscriptionState, USPaymentMethodType } from '../types';
import type { UserLockEvaluation } from '../utils/accessControl';
import { evaluateUserLockStatus } from '../utils/accessControl';

export type AppLanguage = 'es' | 'en';

const STORAGE_KEY = 'formcraft_language';

const ROLE_TRANSLATIONS: Record<string, { nameEn: string; descEn: string }> = {
  owner: {
    nameEn: 'Superadmin (Full Control)',
    descEn: 'Full access to all CRUD operations, per-user access control, locks, and billing.',
  },
  admin: {
    nameEn: 'Administrator',
    descEn: 'Manages forms, submissions, users, and payments. Cannot modify system roles or download SQL.',
  },
  creator: {
    nameEn: 'Form Designer',
    descEn: 'Only creates and edits forms/templates and views submissions. No access to billing, users, or roles.',
  },
  reviewer: {
    nameEn: 'Auditor & Reviewer',
    descEn: 'Views forms, reviews/approves submissions, and exports to Excel/PDF.',
  },
  user: {
    nameEn: 'Respondent User',
    descEn: 'Limited strictly to viewing and submitting active assigned forms.',
  },
};

const PERMISSION_TRANSLATIONS: Record<
  string,
  { nameEn: string; categoryEn: string; descEn: string }
> = {
  'forms.view': {
    nameEn: 'View Forms',
    categoryEn: 'Forms',
    descEn: 'Browse the company form catalog.',
  },
  'forms.create': {
    nameEn: 'Create Forms',
    categoryEn: 'Forms',
    descEn: 'Build new dynamic forms with the form builder.',
  },
  'forms.edit': {
    nameEn: 'Edit Forms',
    categoryEn: 'Forms',
    descEn: 'Modify layout, fields, and conditional rules.',
  },
  'forms.delete': {
    nameEn: 'Delete Forms',
    categoryEn: 'Forms',
    descEn: 'Delete forms and their associated submissions.',
  },
  'templates.view': {
    nameEn: 'Use Templates',
    categoryEn: 'Forms',
    descEn: 'Access the catalog of predefined corporate templates.',
  },
  'submissions.view': {
    nameEn: 'View Submissions',
    categoryEn: 'Submissions',
    descEn: 'Access data tables and inspect form responses.',
  },
  'submissions.export_excel': {
    nameEn: 'Export to Excel (.xlsx)',
    categoryEn: 'Submissions',
    descEn: 'Download tabulated data in Excel spreadsheets.',
  },
  'submissions.export_pdf': {
    nameEn: 'Export to PDF',
    categoryEn: 'Submissions',
    descEn: 'Generate official PDF submission receipts.',
  },
  'submissions.change_status': {
    nameEn: 'Approve / Reject Submissions',
    categoryEn: 'Submissions',
    descEn: 'Update the review status of submitted records.',
  },
  'users.manage': {
    nameEn: 'User & Lock Management',
    categoryEn: 'Security & Roles',
    descEn: 'Create users, assign access, and lock accounts by time or subscription.',
  },
  'roles.manage': {
    nameEn: 'Roles & Permissions Management',
    categoryEn: 'Security & Roles',
    descEn: 'Create custom roles, edit permissions, and revoke access.',
  },
  'billing.manage': {
    nameEn: 'Subscription & Payments (Card/QR/Bank)',
    categoryEn: 'Billing',
    descEn: 'Manage payment plans, cards, QR payments, bank transfers, and invoices.',
  },
  'database.view': {
    nameEn: 'Download PostgreSQL Database',
    categoryEn: 'System',
    descEn: 'Generate and download the PostgreSQL schema and data backup (.sql).',
  },
};

const PLAN_TRANSLATIONS: Record<string, { taglineEn: string; featuresEn: string[] }> = {
  starter: {
    taglineEn: 'For testing and small teams getting started with dynamic forms.',
    featuresEn: [
      'Up to 3 active forms',
      '100 monthly submissions',
      'Up to 2 team users',
      'CSV & PDF export',
    ],
  },
  pro: {
    taglineEn: 'Ideal for growing departments with approval workflows.',
    featuresEn: [
      'Up to 25 active forms',
      '5,000 monthly submissions',
      'Up to 15 users with custom roles',
      'Excel (.xlsx), PDF & PostgreSQL export',
      'Payments with US Cards, QR & Bank Transfer',
    ],
  },
  business: {
    taglineEn: 'Full operations for companies with granular access control and billing.',
    featuresEn: [
      'Unlimited forms',
      '50,000 monthly submissions',
      'Up to 100 users with timed account locks',
      'Automated PostgreSQL backups',
      'Priority support in English & Spanish',
    ],
  },
  enterprise: {
    taglineEn: 'Dedicated corporate infrastructure with unlimited seats and auditing.',
    featuresEn: [
      'Unlimited forms & submissions',
      'Unlimited users & custom roles',
      'Full permission matrix & access overrides',
      'US corporate billing (ACH, Wire, Cards, QR)',
      '99.99% uptime SLA',
    ],
  },
};

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  locale: string;
  tr: (es: string, en: string) => string;
  getRoleName: (role: Pick<RoleDefinition, 'id' | 'name'>) => string;
  getRoleDescription: (role: Pick<RoleDefinition, 'id' | 'description'>) => string;
  getPermissionText: (perm: {
    key: string;
    name: string;
    category: string;
    description: string;
  }) => { name: string; category: string; description: string };
  getPlanText: (plan: SubscriptionPlan) => { tagline: string; features: string[] };
  getLockInfo: (
    user: AppUser,
    globalSubscription?: SubscriptionState
  ) => UserLockEvaluation;
  getPaymentMethodText: (type: USPaymentMethodType) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'es') return saved;
    } catch {
      // Ignore storage access restrictions
    }
    return 'es';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'es' ? 'en' : 'es'));
  }, []);

  const locale = lang === 'en' ? 'en-US' : 'es-ES';

  const tr = useCallback(
    (es: string, en: string) => (lang === 'en' ? en : es),
    [lang]
  );

  const getRoleName = useCallback(
    (role: Pick<RoleDefinition, 'id' | 'name'>) => {
      if (lang === 'en' && ROLE_TRANSLATIONS[role.id]) {
        return ROLE_TRANSLATIONS[role.id].nameEn;
      }
      return role.name;
    },
    [lang]
  );

  const getRoleDescription = useCallback(
    (role: Pick<RoleDefinition, 'id' | 'description'>) => {
      if (lang === 'en' && ROLE_TRANSLATIONS[role.id]) {
        return ROLE_TRANSLATIONS[role.id].descEn;
      }
      return role.description;
    },
    [lang]
  );

  const getPermissionText = useCallback(
    (perm: { key: string; name: string; category: string; description: string }) => {
      if (lang === 'en' && PERMISSION_TRANSLATIONS[perm.key]) {
        const mapped = PERMISSION_TRANSLATIONS[perm.key];
        return {
          name: mapped.nameEn,
          category: mapped.categoryEn,
          description: mapped.descEn,
        };
      }
      return {
        name: perm.name,
        category: perm.category,
        description: perm.description,
      };
    },
    [lang]
  );

  const getPlanText = useCallback(
    (plan: SubscriptionPlan) => {
      if (lang === 'en' && PLAN_TRANSLATIONS[plan.id]) {
        return {
          tagline: PLAN_TRANSLATIONS[plan.id].taglineEn,
          features: PLAN_TRANSLATIONS[plan.id].featuresEn,
        };
      }
      return {
        tagline: plan.tagline,
        features: plan.features,
      };
    },
    [lang]
  );

  const getLockInfo = useCallback(
    (user: AppUser, globalSubscription?: SubscriptionState): UserLockEvaluation => {
      const raw = evaluateUserLockStatus(user, globalSubscription);
      if (lang === 'es' || !raw.isLocked) return raw;

      if (raw.reason === 'manual') {
        return {
          ...raw,
          detail:
            'Account manually disabled or locked by the Administrator.',
        };
      }
      if (raw.reason === 'temp_timeout') {
        const untilFormatted = raw.until
          ? new Date(raw.until).toLocaleString('en-US')
          : '';
        return {
          ...raw,
          detail: untilFormatted
            ? `Temporary lock active until ${untilFormatted}.`
            : 'Temporary lock active.',
        };
      }
      if (raw.reason === 'subscription_expired') {
        const expiredDate = raw.until
          ? new Date(raw.until).toLocaleDateString('en-US')
          : '';
        return {
          ...raw,
          detail: expiredDate
            ? `Subscription expired on ${expiredDate}. Renew your plan to restore access.`
            : 'Your subscription has expired. Renew your plan to restore access.',
        };
      }
      return raw;
    },
    [lang]
  );

  const getPaymentMethodText = useCallback(
    (type: USPaymentMethodType) => {
      if (lang === 'es') {
        const mapEs: Record<USPaymentMethodType, string> = {
          card: 'Tarjeta de Crédito / Débito (EE. UU.)',
          ach: 'Transferencia Bancaria ACH (EE. UU.)',
          qr_pay: 'Pago Instantáneo con Código QR',
          bank_transfer: 'Abono / Depósito a Cuenta Bancaria',
          apple_pay: 'Apple Pay',
          google_pay: 'Google Pay',
          paypal: 'PayPal',
          venmo: 'Venmo',
          cash_app: 'Cash App Pay',
        };
        return mapEs[type];
      }
      const mapEn: Record<USPaymentMethodType, string> = {
        card: 'Credit / Debit Card (US)',
        ach: 'US ACH Bank Transfer',
        qr_pay: 'Instant QR Code Payment',
        bank_transfer: 'Bank Deposit / Wire Transfer',
        apple_pay: 'Apple Pay',
        google_pay: 'Google Pay',
        paypal: 'PayPal',
        venmo: 'Venmo',
        cash_app: 'Cash App Pay',
      };
      return mapEn[type];
    },
    [lang]
  );

  return (
    <I18nContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        locale,
        tr,
        getRoleName,
        getRoleDescription,
        getPermissionText,
        getPlanText,
        getLockInfo,
        getPaymentMethodText,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
