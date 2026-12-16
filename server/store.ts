import fs from 'node:fs/promises';
import path from 'node:path';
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
