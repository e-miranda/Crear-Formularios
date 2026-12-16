import {
  AppUser,
  Form,
  FormSubmission,
  RoleDefinition,
  SubscriptionState,
} from '../types';
import { ALL_PERMISSIONS } from '../mockData';

function sqlString(value: string | null | undefined): string {
  if (value === null || value === undefined) return 'NULL';
  const escaped = String(value)
    .replace(/\0/g, '')
    .replace(/'/g, "''");
  return `'${escaped}'`;
}

function sqlJson(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  return `${sqlString(JSON.stringify(value))}::jsonb`;
}

export function buildPostgresDatabaseSQL(params: {
  forms: Form[];
  submissions: FormSubmission[];
  roles: RoleDefinition[];
  users: AppUser[];
  subscription: SubscriptionState;
}): string {
  const { forms, submissions, roles, users, subscription } = params;
  const generatedAt = new Date().toISOString();

  const lines: string[] = [];
  lines.push('-- ============================================================================');
  lines.push('-- FORMCRAFT ENTERPRISE - RESPALDO DE BASE DE DATOS POSTGRESQL (16+)');
  lines.push(`-- Generado automáticamente el: ${generatedAt}`);
  lines.push('-- Incluye estructura DDL normalizada, índices B-Tree / GIN y datos actuales');
  lines.push('-- ============================================================================');
  lines.push('');
  lines.push('BEGIN;');
  lines.push('');
  lines.push('CREATE EXTENSION IF NOT EXISTS "pgcrypto";');
  lines.push('');

  lines.push('-- 1. ROLES Y PERMISOS (RBAC)');
  lines.push(`CREATE TABLE IF NOT EXISTS roles (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(191) NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  lines.push('');
  lines.push(`CREATE TABLE IF NOT EXISTS permissions (
  key VARCHAR(64) PRIMARY KEY,
  name VARCHAR(191) NOT NULL,
  category VARCHAR(64) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  lines.push('');
  lines.push(`CREATE TABLE IF NOT EXISTS role_has_permissions (
  role_id VARCHAR(64) NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_key VARCHAR(64) NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_key)
);`);
  lines.push('');

  lines.push('-- 2. USUARIOS, BLOQUEOS Y VIGENCIA DE SUSCRIPCIÓN');
  lines.push(`CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(191) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  role_id VARCHAR(64) NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  department VARCHAR(120),
  avatar_url TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'blocked')),
  lock_reason VARCHAR(32) CHECK (lock_reason IN ('manual', 'temp_timeout', 'subscription_expired')),
  blocked_until TIMESTAMPTZ,
  subscription_expires_at TIMESTAMPTZ,
  custom_permissions JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  lines.push('CREATE INDEX IF NOT EXISTS idx_users_role_status ON users (role_id, status);');
  lines.push('');

  lines.push('-- 3. SUSCRIPCIONES CORPORATIVAS');
  lines.push(`CREATE TABLE IF NOT EXISTS subscriptions (
  id VARCHAR(64) PRIMARY KEY,
  plan_id VARCHAR(32) NOT NULL CHECK (plan_id IN ('starter', 'pro', 'business', 'enterprise')),
  billing_cycle VARCHAR(16) NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
  status VARCHAR(16) NOT NULL CHECK (status IN ('active', 'trialing', 'canceled')),
  current_period_end TIMESTAMPTZ NOT NULL,
  auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  lines.push('');

  lines.push('-- 4. FORMULARIOS Y CAMPOS DINÁMICOS');
  lines.push(`CREATE TABLE IF NOT EXISTS forms (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  creator_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  creator_name VARCHAR(191),
  theme_config JSONB NOT NULL,
  subscription_config JSONB,
  submission_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  lines.push('CREATE INDEX IF NOT EXISTS idx_forms_status ON forms (status);');
  lines.push('CREATE INDEX IF NOT EXISTS idx_forms_theme_gin ON forms USING GIN (theme_config);');
  lines.push('');

  lines.push(`CREATE TABLE IF NOT EXISTS form_fields (
  id VARCHAR(64) PRIMARY KEY,
  form_id VARCHAR(64) NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  field_type VARCHAR(32) NOT NULL,
  label VARCHAR(255) NOT NULL,
  placeholder VARCHAR(255),
  help_text VARCHAR(500),
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  order_index INTEGER NOT NULL DEFAULT 0,
  width VARCHAR(16) NOT NULL DEFAULT 'full' CHECK (width IN ('full', 'half', 'third')),
  options JSONB,
  conditional_rules JSONB
);`);
  lines.push('CREATE INDEX IF NOT EXISTS idx_form_fields_order ON form_fields (form_id, order_index);');
  lines.push('');

  lines.push('-- 5. RESPUESTAS Y VALORES');
  lines.push(`CREATE TABLE IF NOT EXISTS form_submissions (
  id VARCHAR(64) PRIMARY KEY,
  form_id VARCHAR(64) NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  form_title VARCHAR(255) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'approved', 'rejected')),
  ip_address INET,
  answers JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`);
  lines.push('CREATE INDEX IF NOT EXISTS idx_submissions_form_status ON form_submissions (form_id, status, created_at DESC);');
  lines.push('CREATE INDEX IF NOT EXISTS idx_submissions_answers_gin ON form_submissions USING GIN (answers);');
  lines.push('');

  lines.push('-- ============================================================================');
  lines.push('-- DATOS ACTUALES DE LA APLICACIÓN');
  lines.push('-- ============================================================================');
  lines.push('');
  for (const perm of ALL_PERMISSIONS) {
    lines.push(
      `INSERT INTO permissions (key, name, category, description) VALUES (${sqlString(
        perm.key
      )}, ${sqlString(perm.name)}, ${sqlString(perm.category)}, ${sqlString(
        perm.description
      )}) ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;`
    );
  }
  lines.push('');

  for (const role of roles) {
    lines.push(
      `INSERT INTO roles (id, name, description, is_system) VALUES (${sqlString(
        role.id
      )}, ${sqlString(role.name)}, ${sqlString(role.description)}, ${
        role.isSystem ? 'TRUE' : 'FALSE'
      }) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;`
    );
    for (const permKey of role.permissions) {
      lines.push(
        `INSERT INTO role_has_permissions (role_id, permission_key) VALUES (${sqlString(
          role.id
        )}, ${sqlString(permKey)}) ON CONFLICT DO NOTHING;`
      );
    }
  }
  lines.push('');

  for (const user of users) {
    lines.push(
      `INSERT INTO users (id, name, email, role_id, department, avatar_url, status, lock_reason, blocked_until, subscription_expires_at, custom_permissions) VALUES (${sqlString(
        user.id
      )}, ${sqlString(user.name)}, ${sqlString(user.email)}, ${sqlString(
        user.role
      )}, ${sqlString(user.department)}, ${sqlString(user.avatar)}, ${sqlString(
        user.status
      )}, ${sqlString(user.lockReason ?? null)}, ${sqlString(
        user.blockedUntil ?? null
      )}, ${sqlString(user.subscriptionExpiresAt ?? null)}, ${sqlJson(
        user.customPermissions ?? null
      )}) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email, role_id = EXCLUDED.role_id, department = EXCLUDED.department, status = EXCLUDED.status, lock_reason = EXCLUDED.lock_reason, blocked_until = EXCLUDED.blocked_until, subscription_expires_at = EXCLUDED.subscription_expires_at, custom_permissions = EXCLUDED.custom_permissions;`
    );
  }
  lines.push('');

  lines.push(
    `INSERT INTO subscriptions (id, plan_id, billing_cycle, status, current_period_end, auto_renew) VALUES ('org-default', ${sqlString(
      subscription.planId
    )}, ${sqlString(subscription.billingCycle)}, ${sqlString(
      subscription.status
    )}, ${sqlString(subscription.currentPeriodEnd)}, ${
      subscription.autoRenew ? 'TRUE' : 'FALSE'
    }) ON CONFLICT (id) DO UPDATE SET plan_id = EXCLUDED.plan_id, billing_cycle = EXCLUDED.billing_cycle, status = EXCLUDED.status, current_period_end = EXCLUDED.current_period_end;`
  );
  lines.push('');

  for (const form of forms) {
    lines.push(
      `INSERT INTO forms (id, title, description, status, creator_id, creator_name, theme_config, subscription_config, submission_count, created_at, updated_at) VALUES (${sqlString(
        form.id
      )}, ${sqlString(form.title)}, ${sqlString(form.description)}, ${sqlString(
        form.status
      )}, ${sqlString(form.creatorId)}, ${sqlString(form.creatorName)}, ${sqlJson(
        form.theme
      )}, ${sqlJson(form.subscriptionConfig ?? null)}, ${Number(form.submissionCount) || 0}, ${sqlString(
        form.createdAt
      )}, ${sqlString(form.updatedAt)}) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, updated_at = EXCLUDED.updated_at;`
    );

    form.fields.forEach((field, idx) => {
      lines.push(
        `INSERT INTO form_fields (id, form_id, field_type, label, placeholder, help_text, is_required, order_index, width, options, conditional_rules) VALUES (${sqlString(
          field.id
        )}, ${sqlString(form.id)}, ${sqlString(field.type)}, ${sqlString(
          field.label
        )}, ${sqlString(field.placeholder ?? null)}, ${sqlString(
          field.helpText ?? null
        )}, ${field.required ? 'TRUE' : 'FALSE'}, ${idx}, ${sqlString(
          field.width || 'full'
        )}, ${sqlJson(field.options ?? null)}, ${sqlJson(
          field.conditionalRules ?? null
        )}) ON CONFLICT (id) DO UPDATE SET label = EXCLUDED.label, order_index = EXCLUDED.order_index;`
      );
    });
  }
  lines.push('');

  for (const sub of submissions) {
    lines.push(
      `INSERT INTO form_submissions (id, form_id, form_title, status, ip_address, answers, created_at) VALUES (${sqlString(
        sub.id
      )}, ${sqlString(sub.formId)}, ${sqlString(sub.formTitle)}, ${sqlString(
        sub.status
      )}, ${sub.ipAddress ? `${sqlString(sub.ipAddress)}::inet` : 'NULL'}, ${sqlJson(
        sub.data
      )}, ${sqlString(sub.createdAt)}) ON CONFLICT (id) DO NOTHING;`
    );
  }
  lines.push('');
  lines.push('COMMIT;');

  return lines.join('\n');
}

export function downloadPostgresDatabase(params: {
  forms: Form[];
  submissions: FormSubmission[];
  roles: RoleDefinition[];
  users: AppUser[];
  subscription: SubscriptionState;
}): void {
  const sqlContent = buildPostgresDatabaseSQL(params);
  const blob = new Blob([sqlContent], { type: 'application/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const dateTag = new Date().toISOString().slice(0, 10);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `formcraft_postgresql_${dateTag}.sql`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
