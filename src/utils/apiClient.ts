import type {
  AppUser,
  BillingCycle,
  Form,
  FormSubmission,
  RoleDefinition,
  SavedPaymentMethod,
  SubscriptionInvoice,
  SubscriptionPlanId,
  SubscriptionState,
} from '../types';
import type { UserLockEvaluation } from './accessControl';

export interface AuthStatusResponse {
  superadminConfigured: boolean;
  storageMode: 'postgresql' | 'disk';
  requestableRoles: Array<{ id: string; name: string }>;
}

export interface WorkspacePayload {
  user: AppUser;
  permissions: string[];
  lockStatus: UserLockEvaluation;
  roles: RoleDefinition[];
  users: AppUser[];
  forms: Form[];
  submissions: FormSubmission[];
  subscription: SubscriptionState;
  paymentMethods: SavedPaymentMethod[];
  invoices: SubscriptionInvoice[];
  storageMode: 'postgresql' | 'disk';
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiError(
      'El servidor backend (/api) no está activo en este despliegue. En Render debes crear un "Web Service" (Build: npm install && npm run build, Start: npm start) en lugar de "Static Site".',
      response.status || 503
    );
  }

  let data: Record<string, unknown>;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new ApiError('Respuesta inválida del servidor.', response.status || 500);
  }

  if (!response.ok) {
    const msg =
      typeof data?.error === 'string'
        ? data.error
        : 'Error de comunicación con el servidor.';
    throw new ApiError(msg, response.status);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => requestJson<AuthStatusResponse>('/api/auth/status'),

  setupSuperadmin: (payload: { name: string; email: string; password: string }) =>
    requestJson<{ token: string; workspace: WorkspacePayload }>(
      '/api/auth/setup-superadmin',
      { method: 'POST', body: payload }
    ),

  login: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; workspace: WorkspacePayload }>(
      '/api/auth/login',
      { method: 'POST', body: payload }
    ),

  register: (payload: {
    kind: 'subscribe' | 'request';
    name: string;
    email: string;
    department: string;
    requestedRole: string;
    planId?: SubscriptionPlanId;
    billingCycle?: BillingCycle;
    note?: string;
    password: string;
  }) =>
    requestJson<{
      ok: boolean;
      pending?: boolean;
      message?: string;
      token?: string;
      workspace?: WorkspacePayload;
    }>('/api/auth/register', { method: 'POST', body: payload }),

  requestPasswordRecovery: (email: string) =>
    requestJson<{ ok: boolean; message: string }>('/api/auth/recover/request', {
      method: 'POST',
      body: { email },
    }),

  confirmPasswordRecovery: (payload: {
    email: string;
    code: string;
    newPassword: string;
  }) =>
    requestJson<{ ok: boolean; message: string }>('/api/auth/recover/confirm', {
      method: 'POST',
      body: payload,
    }),

  logout: (token: string) =>
    requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST', token }),

  getWorkspace: (token: string) =>
    requestJson<WorkspacePayload>('/api/workspace', { token }),

  updateOwnPassword: (token: string, newPassword: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      '/api/profile/password',
      { method: 'POST', token, body: { newPassword } }
    ),

  createForm: (token: string, form: Form) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>('/api/forms', {
      method: 'POST',
      token,
      body: { form },
    }),

  updateForm: (token: string, form: Form) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      `/api/forms/${encodeURIComponent(form.id)}`,
      { method: 'PUT', token, body: { form } }
    ),

  deleteForm: (token: string, formId: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      `/api/forms/${encodeURIComponent(formId)}`,
      { method: 'DELETE', token }
    ),

  createSubmission: (token: string, submission: FormSubmission) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      '/api/submissions',
      { method: 'POST', token, body: { submission } }
    ),

  updateSubmissionStatus: (
    token: string,
    submissionId: string,
    status: FormSubmission['status']
  ) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      `/api/submissions/${encodeURIComponent(submissionId)}/status`,
      { method: 'PATCH', token, body: { status } }
    ),

  saveRole: (token: string, role: RoleDefinition) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>('/api/roles', {
      method: 'POST',
      token,
      body: { role },
    }),

  deleteRole: (token: string, roleId: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      `/api/roles/${encodeURIComponent(roleId)}`,
      { method: 'DELETE', token }
    ),

  saveUser: (token: string, user: AppUser, password?: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>('/api/users', {
      method: 'POST',
      token,
      body: { user, password: password || undefined },
    }),

  setUserPassword: (token: string, userId: string, password: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      `/api/users/${encodeURIComponent(userId)}/password`,
      { method: 'POST', token, body: { password } }
    ),

  generateRecoveryCode: (token: string, userId: string) =>
    requestJson<{
      ok: boolean;
      code: string;
      expiresAt: string;
      workspace: WorkspacePayload;
    }>(`/api/users/${encodeURIComponent(userId)}/recovery-code`, {
      method: 'POST',
      token,
    }),

  deleteUser: (token: string, userId: string) =>
    requestJson<{
      ok: boolean;
      deletedSelf?: boolean;
      workspace: WorkspacePayload | null;
    }>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      token,
    }),

  changeSubscription: (
    token: string,
    payload: {
      planId: SubscriptionPlanId;
      billingCycle: BillingCycle;
      paymentMethod: SavedPaymentMethod;
      saveMethodToVault: boolean;
    }
  ) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      '/api/subscription/change',
      { method: 'POST', token, body: payload }
    ),

  toggleAutoRenew: (token: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      '/api/subscription/toggle-auto-renew',
      { method: 'POST', token }
    ),

  cancelSubscription: (token: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      '/api/subscription/cancel',
      { method: 'POST', token }
    ),

  addPaymentMethod: (token: string, method: SavedPaymentMethod) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      '/api/payment-methods',
      { method: 'POST', token, body: { method } }
    ),

  setDefaultPaymentMethod: (token: string, methodId: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      `/api/payment-methods/${encodeURIComponent(methodId)}/default`,
      { method: 'POST', token }
    ),

  deletePaymentMethod: (token: string, methodId: string) =>
    requestJson<{ ok: boolean; workspace: WorkspacePayload }>(
      `/api/payment-methods/${encodeURIComponent(methodId)}`,
      { method: 'DELETE', token }
    ),
};
