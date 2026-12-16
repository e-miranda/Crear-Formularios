import fs from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import { Pool } from 'pg';
import type {
  AppUser,
  Form,
  FormSubmission,
  RoleDefinition,
  SavedPaymentMethod,
  SubscriptionInvoice,
  SubscriptionState,
} from '../src/types.ts';
import {
  ALL_PERMISSIONS,
  INITIAL_FORMS,
  INITIAL_INVOICES,
  INITIAL_PAYMENT_METHODS,
  INITIAL_ROLES,
  INITIAL_SUBMISSIONS,
  INITIAL_SUBSCRIPTION,
  INITIAL_USERS,
} from '../src/mockData.ts';

export interface ServerUser extends AppUser {
  recoveryCodeHash?: string | null;
  recoveryCodeSalt?: string | null;
  recoveryCodeExpiresAt?: string | null;
  recoveryAttempts?: number;
}

export interface PersistedWorkspaceState {
  forms: Form[];
  submissions: FormSubmission[];
  roles: RoleDefinition[];
  users: ServerUser[];
  subscription: SubscriptionState;
  paymentMethods: SavedPaymentMethod[];
  invoices: SubscriptionInvoice[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'formcraft-store.json');

let pgPool: Pool | null = null;
let storageMode: 'postgresql' | 'disk' = 'disk';
let cachedState: PersistedWorkspaceState | null = null;
let writeChain: Promise<void> = Promise.resolve();

function createInitialState(): PersistedWorkspaceState {
  return {
    forms: structuredClone(INITIAL_FORMS),
    submissions: structuredClone(INITIAL_SUBMISSIONS),
    roles: structuredClone(INITIAL_ROLES),
    users: structuredClone(INITIAL_USERS),
    subscription: structuredClone(INITIAL_SUBSCRIPTION),
    paymentMethods: structuredClone(INITIAL_PAYMENT_METHODS),
    invoices: structuredClone(INITIAL_INVOICES),
    updatedAt: new Date().toISOString(),
  };
}

function normalizeState(raw: Partial<PersistedWorkspaceState>): PersistedWorkspaceState {
  const defaults = createInitialState();
  const allPermKeys = ALL_PERMISSIONS.map((p) => p.key);

  const roles: RoleDefinition[] = Array.isArray(raw.roles) && raw.roles.length > 0
    ? raw.roles.map((r) =>
        r.id === 'owner'
          ? {
              ...r,
              name: r.name.includes('Superadmin') ? r.name : 'Superadmin (Control Total)',
              permissions: allPermKeys,
            }
          : r
      )
    : defaults.roles;

  const users: ServerUser[] = Array.isArray(raw.users) && raw.users.length > 0
    ? raw.users.map((u) => ({
        ...u,
        avatar: '',
        status: u.status || 'active',
      }))
    : defaults.users;

  return {
    forms: Array.isArray(raw.forms) ? raw.forms : defaults.forms,
    submissions: Array.isArray(raw.submissions) ? raw.submissions : defaults.submissions,
    roles,
    users,
    subscription: raw.subscription || defaults.subscription,
    paymentMethods: Array.isArray(raw.paymentMethods)
      ? raw.paymentMethods
      : defaults.paymentMethods,
    invoices: Array.isArray(raw.invoices) ? raw.invoices : defaults.invoices,
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function sanitizeUserForClient(user: ServerUser): AppUser {
  const {
    passwordHash,
    passwordSalt,
    recoveryCodeHash,
    recoveryCodeSalt,
    recoveryCodeExpiresAt,
    recoveryAttempts,
    ...safeFields
  } = user;

  void recoveryCodeSalt;
  void recoveryAttempts;

  const envSuperadminActive =
    user.role === 'owner' && Boolean(process.env.SUPERADMIN_PASSWORD?.trim());

  const hasActiveRecoveryCode = Boolean(
    recoveryCodeHash &&
      recoveryCodeExpiresAt &&
      new Date(recoveryCodeExpiresAt).getTime() > Date.now()
  );

  return {
    ...safeFields,
    passwordHash: undefined,
    passwordSalt: undefined,
    hasPassword: Boolean((passwordHash && passwordSalt) || envSuperadminActive),
    hasActiveRecoveryCode,
  };
}

export function getStorageMode(): 'postgresql' | 'disk' {
  return storageMode;
}

async function syncRelationalTables(
  pool: Pool,
  state: PersistedWorkspaceState
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(191) NOT NULL,
        description TEXT,
        is_system BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS permissions (
        key VARCHAR(64) PRIMARY KEY,
        name VARCHAR(191) NOT NULL,
        category VARCHAR(64) NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS role_has_permissions (
        role_id VARCHAR(64) NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        permission_key VARCHAR(64) NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
        PRIMARY KEY (role_id, permission_key)
      );
      CREATE TABLE IF NOT EXISTS users (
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
      );
      CREATE TABLE IF NOT EXISTS subscriptions (
        id VARCHAR(64) PRIMARY KEY,
        plan_id VARCHAR(32) NOT NULL CHECK (plan_id IN ('starter', 'pro', 'business', 'enterprise')),
        billing_cycle VARCHAR(16) NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
        status VARCHAR(16) NOT NULL CHECK (status IN ('active', 'trialing', 'canceled')),
        current_period_end TIMESTAMPTZ NOT NULL,
        auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS forms (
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
      );
      CREATE TABLE IF NOT EXISTS form_fields (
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
      );
      CREATE TABLE IF NOT EXISTS form_submissions (
        id VARCHAR(64) PRIMARY KEY,
        form_id VARCHAR(64) NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
        form_title VARCHAR(255) NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'approved', 'rejected')),
        ip_address INET,
        answers JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    for (const perm of ALL_PERMISSIONS) {
      await client.query(
        `INSERT INTO permissions (key, name, category, description)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (key) DO UPDATE SET
           name = EXCLUDED.name,
           category = EXCLUDED.category,
           description = EXCLUDED.description`,
        [perm.key, perm.name, perm.category, perm.description]
      );
    }

    const roleIds: string[] = [];
    for (const role of state.roles) {
      roleIds.push(role.id);
      await client.query(
        `INSERT INTO roles (id, name, description, is_system, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           is_system = EXCLUDED.is_system,
           updated_at = NOW()`,
        [role.id, role.name, role.description || null, Boolean(role.isSystem)]
      );

      await client.query('DELETE FROM role_has_permissions WHERE role_id = $1', [role.id]);
      for (const permKey of role.permissions) {
        await client.query(
          `INSERT INTO role_has_permissions (role_id, permission_key)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING`,
          [role.id, permKey]
        );
      }
    }

    const userIds = state.users.map((u) => u.id);
    if (userIds.length > 0) {
      await client.query('DELETE FROM users WHERE id <> ALL($1::varchar[])', [userIds]);
    } else {
      await client.query('DELETE FROM users');
    }

    for (const u of state.users) {
      const safeStatus =
        u.status === 'active' || u.status === 'inactive' || u.status === 'blocked'
          ? u.status
          : 'active';
      const safeLockReason =
        u.lockReason === 'manual' ||
        u.lockReason === 'temp_timeout' ||
        u.lockReason === 'subscription_expired'
          ? u.lockReason
          : null;
      const safeRole = roleIds.includes(u.role) ? u.role : roleIds[0] || 'user';

      await client.query(
        `INSERT INTO users (
           id, name, email, role_id, department, avatar_url, status,
           lock_reason, blocked_until, subscription_expires_at, custom_permissions, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           email = EXCLUDED.email,
           role_id = EXCLUDED.role_id,
           department = EXCLUDED.department,
           avatar_url = EXCLUDED.avatar_url,
           status = EXCLUDED.status,
           lock_reason = EXCLUDED.lock_reason,
           blocked_until = EXCLUDED.blocked_until,
           subscription_expires_at = EXCLUDED.subscription_expires_at,
           custom_permissions = EXCLUDED.custom_permissions,
           updated_at = NOW()`,
        [
          u.id,
          u.name,
          u.email,
          safeRole,
          u.department || null,
          u.avatar || '',
          safeStatus,
          safeLockReason,
          u.blockedUntil || null,
          u.subscriptionExpiresAt || null,
          u.customPermissions ? JSON.stringify(u.customPermissions) : null,
        ]
      );
    }

    if (roleIds.length > 0) {
      await client.query('DELETE FROM roles WHERE id <> ALL($1::varchar[])', [roleIds]);
    }

    const sub = state.subscription;
    await client.query(
      `INSERT INTO subscriptions (id, plan_id, billing_cycle, status, current_period_end, auto_renew, updated_at)
       VALUES ('org-default', $1, $2, $3, $4, $5, NOW())
       ON CONFLICT (id) DO UPDATE SET
         plan_id = EXCLUDED.plan_id,
         billing_cycle = EXCLUDED.billing_cycle,
         status = EXCLUDED.status,
         current_period_end = EXCLUDED.current_period_end,
         auto_renew = EXCLUDED.auto_renew,
         updated_at = NOW()`,
      [
        sub.planId,
        sub.billingCycle,
        sub.status,
        sub.currentPeriodEnd,
        Boolean(sub.autoRenew),
      ]
    );

    const formIds = state.forms.map((f) => f.id);
    if (formIds.length > 0) {
      await client.query('DELETE FROM forms WHERE id <> ALL($1::varchar[])', [formIds]);
    } else {
      await client.query('DELETE FROM forms');
    }

    const validUserIdSet = new Set(userIds);
    for (const form of state.forms) {
      const creatorId =
        form.creatorId && validUserIdSet.has(form.creatorId) ? form.creatorId : null;
      await client.query(
        `INSERT INTO forms (
           id, title, description, status, creator_id, creator_name,
           theme_config, subscription_config, submission_count, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           status = EXCLUDED.status,
           creator_id = EXCLUDED.creator_id,
           creator_name = EXCLUDED.creator_name,
           theme_config = EXCLUDED.theme_config,
           subscription_config = EXCLUDED.subscription_config,
           submission_count = EXCLUDED.submission_count,
           updated_at = EXCLUDED.updated_at`,
        [
          form.id,
          form.title,
          form.description || null,
          form.status,
          creatorId,
          form.creatorName || null,
          JSON.stringify(form.theme),
          form.subscriptionConfig ? JSON.stringify(form.subscriptionConfig) : null,
          Number(form.submissionCount) || 0,
          form.createdAt,
          form.updatedAt,
        ]
      );

      const fieldIds = form.fields.map((fld) => fld.id);
      if (fieldIds.length > 0) {
        await client.query(
          'DELETE FROM form_fields WHERE form_id = $1 AND id <> ALL($2::varchar[])',
          [form.id, fieldIds]
        );
      } else {
        await client.query('DELETE FROM form_fields WHERE form_id = $1', [form.id]);
      }

      for (let idx = 0; idx < form.fields.length; idx++) {
        const fld = form.fields[idx];
        const safeWidth =
          fld.width === 'half' || fld.width === 'third' ? fld.width : 'full';
        await client.query(
          `INSERT INTO form_fields (
             id, form_id, field_type, label, placeholder, help_text,
             is_required, order_index, width, options, conditional_rules
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb)
           ON CONFLICT (id) DO UPDATE SET
             form_id = EXCLUDED.form_id,
             field_type = EXCLUDED.field_type,
             label = EXCLUDED.label,
             placeholder = EXCLUDED.placeholder,
             help_text = EXCLUDED.help_text,
             is_required = EXCLUDED.is_required,
             order_index = EXCLUDED.order_index,
             width = EXCLUDED.width,
             options = EXCLUDED.options,
             conditional_rules = EXCLUDED.conditional_rules`,
          [
            fld.id,
            form.id,
            fld.type,
            fld.label,
            fld.placeholder ?? null,
            fld.helpText ?? null,
            Boolean(fld.required),
            idx,
            safeWidth,
            fld.options ? JSON.stringify(fld.options) : null,
            fld.conditionalRules ? JSON.stringify(fld.conditionalRules) : null,
          ]
        );
      }
    }

    const subIds = state.submissions.map((s) => s.id);
    if (subIds.length > 0) {
      await client.query('DELETE FROM form_submissions WHERE id <> ALL($1::varchar[])', [
        subIds,
      ]);
    } else {
      await client.query('DELETE FROM form_submissions');
    }

    const validFormIdSet = new Set(formIds);
    for (const s of state.submissions) {
      if (!validFormIdSet.has(s.formId)) continue;
      const safeIp =
        s.ipAddress && net.isIP(s.ipAddress) !== 0 ? s.ipAddress : null;
      await client.query(
        `INSERT INTO form_submissions (
           id, form_id, form_title, status, ip_address, answers, created_at
         )
         VALUES ($1, $2, $3, $4, $5::inet, $6::jsonb, $7)
         ON CONFLICT (id) DO UPDATE SET
           form_title = EXCLUDED.form_title,
           status = EXCLUDED.status,
           answers = EXCLUDED.answers`,
        [
          s.id,
          s.formId,
          s.formTitle,
          s.status,
          safeIp,
          JSON.stringify(s.data),
          s.createdAt,
        ]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Relational tables sync warning:', err);
  } finally {
    client.release();
  }
}

export async function initStore(): Promise<PersistedWorkspaceState> {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    try {
      const shouldUseSsl =
        !databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1');
      pgPool = new Pool({
        connectionString: databaseUrl,
        ssl: shouldUseSsl ? { rejectUnauthorized: false } : undefined,
      });

      await pgPool.query(`
        CREATE TABLE IF NOT EXISTS formcraft_app_state (
          id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      const existing = await pgPool.query<{ payload: PersistedWorkspaceState }>(
        'SELECT payload FROM formcraft_app_state WHERE id = $1',
        ['workspace']
      );

      if (existing.rows.length > 0 && existing.rows[0]?.payload) {
        cachedState = normalizeState(existing.rows[0].payload);
      } else {
        cachedState = createInitialState();
        await pgPool.query(
          `INSERT INTO formcraft_app_state (id, payload, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          ['workspace', JSON.stringify(cachedState)]
        );
      }

      await syncRelationalTables(pgPool, cachedState);
      storageMode = 'postgresql';
      return cachedState;
    } catch (err) {
      console.error('PostgreSQL connection failed, falling back to disk store:', err);
      if (pgPool) {
        await pgPool.end().catch(() => {});
        pgPool = null;
      }
    }
  }

  storageMode = 'disk';
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const content = await fs.readFile(DATA_FILE, 'utf8');
    cachedState = normalizeState(JSON.parse(content) as Partial<PersistedWorkspaceState>);
  } catch {
    cachedState = createInitialState();
    await persistToDisk(cachedState);
  }
  return cachedState;
}

async function persistToDisk(state: PersistedWorkspaceState): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${DATA_FILE}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(state, null, 2), { mode: 0o600 });
  await fs.rename(tempPath, DATA_FILE);
}

export async function getState(): Promise<PersistedWorkspaceState> {
  if (!cachedState) {
    return initStore();
  }
  return cachedState;
}

export async function mutateState<T>(
  mutator: (state: PersistedWorkspaceState) => Promise<T> | T
): Promise<T> {
  let result!: T;
  const next = writeChain.then(async () => {
    const state = await getState();
    result = await mutator(state);
    state.updatedAt = new Date().toISOString();

    if (storageMode === 'postgresql' && pgPool) {
      await pgPool.query(
        `INSERT INTO formcraft_app_state (id, payload, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        ['workspace', JSON.stringify(state)]
      );
      await syncRelationalTables(pgPool, state);
    } else {
      await persistToDisk(state);
    }
  });

  writeChain = next.catch((err) => {
    console.error('Store mutation error:', err);
  });

  await next;
  return result;
}
