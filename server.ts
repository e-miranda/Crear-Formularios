import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  createSessionToken,
  generateNumericCode,
  hashSecretScrypt,
  revokeSessionToken,
  timingSafeEqualString,
  verifySecretScrypt,
  verifySessionToken,
} from './server/auth.ts';
import {
  getState,
  getStorageMode,
  initStore,
  mutateState,
  sanitizeUserForClient,
  type PersistedWorkspaceState,
  type ServerUser,
} from './server/store.ts';
import {
  evaluateUserLockStatus,
  getEffectivePermissions,
} from './src/utils/accessControl.ts';
import { SUBSCRIPTION_PLANS } from './src/mockData.ts';
import type {
  BillingCycle,
  Form,
  FormSubmission,
  RoleDefinition,
  SavedPaymentMethod,
  SubscriptionInvoice,
  SubscriptionPlanId,
} from './src/types.ts';

interface AuthContext {
  token: string;
  user: ServerUser;
  permissions: string[];
  lockStatus: ReturnType<typeof evaluateUserLockStatus>;
}

interface AuthedRequest extends Request {
  auth?: AuthContext;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getParam(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] || '' : val || '';
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function isSuperadminConfigured(state: PersistedWorkspaceState): boolean {
  if (process.env.SUPERADMIN_PASSWORD?.trim()) return true;
  const owner = state.users.find((u) => u.role === 'owner');
  return Boolean(owner?.passwordHash && owner?.passwordSalt);
}

function buildWorkspaceForUser(
  state: PersistedWorkspaceState,
  user: ServerUser
) {
  const permissions = getEffectivePermissions(user, state.roles);
  const lockStatus = evaluateUserLockStatus(user, state.subscription);
  const safeUser = sanitizeUserForClient(user);

  if (lockStatus.isLocked) {
    const ownRole = state.roles.find((r) => r.id === user.role);
    return {
      user: safeUser,
      permissions,
      lockStatus,
      roles: ownRole ? [ownRole] : [],
      users: [safeUser],
      forms: [],
      submissions: [],
      subscription: state.subscription,
      paymentMethods: [],
      invoices: [],
      storageMode: getStorageMode(),
    };
  }

  const canCreate = permissions.includes('forms.create');
  const canEdit = permissions.includes('forms.edit');
  const canDelete = permissions.includes('forms.delete');
  const canViewSubmissions = permissions.includes('submissions.view');
  const canManageUsersOrRoles =
    permissions.includes('users.manage') || permissions.includes('roles.manage');
  const canManageBilling = permissions.includes('billing.manage');
  const isBasicRespondentOnly =
    !canCreate && !canEdit && !canDelete && !canViewSubmissions && !canManageUsersOrRoles;

  const visibleForms = isBasicRespondentOnly
    ? state.forms.filter((f) => f.status === 'active')
    : state.forms;

  const defaultMethod =
    state.paymentMethods.find((m) => m.isDefault) || state.paymentMethods[0];

  return {
    user: safeUser,
    permissions,
    lockStatus,
    roles: state.roles,
    users: canManageUsersOrRoles
      ? state.users.map(sanitizeUserForClient)
      : [safeUser],
    forms: visibleForms,
    submissions: canViewSubmissions ? state.submissions : [],
    subscription: state.subscription,
    paymentMethods: canManageBilling
      ? state.paymentMethods
      : defaultMethod
      ? [defaultMethod]
      : [],
    invoices: canManageBilling ? state.invoices : [],
    storageMode: getStorageMode(),
  };
}

async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = getBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Sesión no válida o expirada. Inicia sesión nuevamente.' });
      return;
    }

    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Sesión expirada. Inicia sesión nuevamente.' });
      return;
    }

    const state = await getState();
    const user = state.users.find((u) => u.id === payload.uid);
    if (!user) {
      res.status(401).json({ error: 'Cuenta no encontrada. Inicia sesión nuevamente.' });
      return;
    }

    req.auth = {
      token,
      user,
      permissions: getEffectivePermissions(user, state.roles),
      lockStatus: evaluateUserLockStatus(user, state.subscription),
    };
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Error interno al verificar la sesión.' });
  }
}

function requireUnlocked(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.auth) {
    res.status(401).json({ error: 'No autenticado.' });
    return;
  }
  if (req.auth.lockStatus.isLocked) {
    res.status(403).json({
      error: req.auth.lockStatus.detail || 'Tu cuenta se encuentra bloqueada.',
    });
    return;
  }
  next();
}

function requireAnyPermission(requiredPerms: string[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'No autenticado.' });
      return;
    }
    if (req.auth.lockStatus.isLocked) {
      res.status(403).json({ error: req.auth.lockStatus.detail || 'Cuenta bloqueada.' });
      return;
    }
    const allowed = requiredPerms.some((p) => req.auth!.permissions.includes(p));
    if (!allowed) {
      res.status(403).json({
        error: 'Acceso denegado: tu rol actual no tiene permisos para esta operación.',
      });
      return;
    }
    next();
  };
}

async function startServer() {
  await initStore();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '5mb' }));

  // =========================================================================
  // PUBLIC AUTH ROUTES (NO USER PII EXPOSED)
  // =========================================================================

  app.get('/api/auth/status', async (_req: Request, res: Response) => {
    try {
      const state = await getState();
      const requestableRoles = state.roles
        .filter((r) => r.id !== 'owner' && r.id !== 'admin')
        .map((r) => ({ id: r.id, name: r.name }));

      res.json({
        superadminConfigured: isSuperadminConfigured(state),
        storageMode: getStorageMode(),
        requestableRoles,
      });
    } catch (err) {
      console.error('Auth status error:', err);
      res.status(500).json({ error: 'No se pudo consultar el estado del servidor.' });
    }
  });

  app.post('/api/auth/setup-superadmin', async (req: Request, res: Response) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!name || name.length > 120) {
        res.status(400).json({ error: 'Ingresa un nombre válido para el Superadmin.' });
        return;
      }
      if (!email || !email.includes('@') || email.length > 190) {
        res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
        return;
      }

      const outcome = await mutateState(async (state) => {
        if (isSuperadminConfigured(state)) {
          return { conflict: true as const };
        }

        const duplicateEmail = state.users.find(
          (u) => u.role !== 'owner' && u.email.trim().toLowerCase() === email
        );
        if (duplicateEmail) {
          return { emailConflict: true as const };
        }

        const { hash, salt } = await hashSecretScrypt(password);
        const existingOwner = state.users.find((u) => u.role === 'owner');
        let ownerUser: ServerUser;

        if (existingOwner) {
          existingOwner.name = name;
          existingOwner.email = email;
          existingOwner.passwordHash = hash;
          existingOwner.passwordSalt = salt;
          existingOwner.status = 'active';
          existingOwner.pendingApproval = false;
          existingOwner.passwordResetRequestedAt = null;
          state.forms.forEach((f) => {
            if (f.creatorId === existingOwner.id) {
              f.creatorName = name;
            }
          });
          ownerUser = existingOwner;
        } else {
          ownerUser = {
            id: `usr-${Date.now()}`,
            name,
            email,
            role: 'owner',
            avatar: '',
            department: 'Dirección General',
            status: 'active',
            subscriptionExpiresAt: null,
            passwordHash: hash,
            passwordSalt: salt,
          };
          state.users.unshift(ownerUser);
        }

        return {
          conflict: false as const,
          ownerUser,
          workspace: buildWorkspaceForUser(state, ownerUser),
        };
      });

      if ('conflict' in outcome && outcome.conflict) {
        res.status(409).json({
          error: 'El Superadmin ya fue configurado en el servidor. Inicia sesión con tus credenciales.',
        });
        return;
      }

      if ('emailConflict' in outcome && outcome.emailConflict) {
        res.status(400).json({
          error: 'Ese correo ya está asignado a otro usuario. Usa un correo distinto para el Superadmin.',
        });
        return;
      }

      const token = createSessionToken(outcome.ownerUser.id);
      res.status(201).json({
        token,
        workspace: outcome.workspace,
      });
    } catch (err) {
      console.error('Setup superadmin error:', err);
      res.status(500).json({ error: 'Error al configurar el Superadmin.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Ingresa tu correo electrónico y contraseña.' });
        return;
      }

      const state = await getState();
      const envSuperPass = process.env.SUPERADMIN_PASSWORD?.trim();
      const envSuperEmail = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();

      let candidate = state.users.find(
        (u) => u.email.trim().toLowerCase() === email
      );

      // If SUPERADMIN_EMAIL & SUPERADMIN_PASSWORD env override is configured
      if (!candidate && envSuperPass && envSuperEmail && email === envSuperEmail) {
        candidate = state.users.find((u) => u.role === 'owner');
      }

      if (!candidate) {
        res.status(401).json({
          error:
            'Credenciales inválidas o cuenta sin contraseña asignada. Verifica tus datos o solicita acceso al Superadmin.',
        });
        return;
      }

      let isValid = false;
      if (candidate.role === 'owner' && envSuperPass) {
        // Configured env passcode always overrides stored hash
        isValid = timingSafeEqualString(password, envSuperPass);
      } else if (candidate.passwordHash && candidate.passwordSalt) {
        isValid = await verifySecretScrypt(
          password,
          candidate.passwordSalt,
          candidate.passwordHash
        );
      }

      if (!isValid) {
        res.status(401).json({
          error:
            'Credenciales inválidas o cuenta sin contraseña asignada. Verifica tus datos o solicita acceso al Superadmin.',
        });
        return;
      }

      const token = createSessionToken(candidate.id);
      res.json({
        token,
        workspace: buildWorkspaceForUser(state, candidate),
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'No fue posible validar el acceso. Intenta nuevamente.' });
    }
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const kind = req.body?.kind === 'request' ? 'request' : 'subscribe';
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
      const requestedRole = typeof req.body?.requestedRole === 'string' ? req.body.requestedRole.trim() : 'user';
      const planId = (typeof req.body?.planId === 'string' ? req.body.planId : 'pro') as SubscriptionPlanId;
      const billingCycle: BillingCycle = req.body?.billingCycle === 'annual' ? 'annual' : 'monthly';
      const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : undefined;
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!name || !email || !email.includes('@') || !department) {
        res.status(400).json({ error: 'Completa todos los campos obligatorios.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
        return;
      }

      const result = await mutateState(async (state) => {
        const exists = state.users.some(
          (u) => u.email.trim().toLowerCase() === email
        );
        if (exists) {
          return {
            ok: false as const,
            message:
              'No fue posible completar el registro con ese correo. Si ya tienes cuenta, inicia sesión o recupera tu clave.',
          };
        }

        const allowedRoleIds = state.roles
          .filter((r) => r.id !== 'owner' && r.id !== 'admin')
          .map((r) => r.id);
        const safeRole = allowedRoleIds.includes(requestedRole) ? requestedRole : 'creator';

        const now = new Date();
        const periodEnd = new Date(now);
        if (billingCycle === 'annual') {
          periodEnd.setFullYear(periodEnd.getFullYear() + 1);
        } else {
          periodEnd.setMonth(periodEnd.getMonth() + 1);
        }

        const { hash, salt } = await hashSecretScrypt(password);
        const isSubscription = kind === 'subscribe';
        const validPlan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);

        const newUser: ServerUser = {
          id: `usr-${Date.now()}`,
          name,
          email,
          role: isSubscription ? 'creator' : safeRole,
          avatar: '',
          department,
          status: isSubscription ? 'active' : 'inactive',
          pendingApproval: !isSubscription,
          requestedRole: safeRole,
          requestedPlanId: isSubscription && validPlan ? validPlan.id : undefined,
          accountNote: note,
          subscriptionExpiresAt: periodEnd.toISOString(),
          passwordHash: hash,
          passwordSalt: salt,
        };

        state.users.push(newUser);

        if (isSubscription && validPlan) {
          state.subscription = {
            planId: validPlan.id,
            billingCycle,
            status: 'active',
            currentPeriodEnd: periodEnd.toISOString(),
            autoRenew: true,
          };
          return {
            ok: true as const,
            isSubscription: true as const,
            user: newUser,
            workspace: buildWorkspaceForUser(state, newUser),
          };
        }

        return {
          ok: true as const,
          isSubscription: false as const,
          message:
            'Solicitud enviada correctamente. El Superadmin revisará y activará tu cuenta corporativa.',
        };
      });

      if (!result.ok) {
        res.status(400).json({ error: result.message });
        return;
      }

      if (result.isSubscription) {
        const token = createSessionToken(result.user.id);
        res.status(201).json({
          ok: true,
          token,
          workspace: result.workspace,
        });
        return;
      }

      res.status(201).json({
        ok: true,
        pending: true,
        message: result.message,
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Ocurrió un error al procesar tu solicitud.' });
    }
  });

  app.post('/api/auth/recover/request', async (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (!email || !email.includes('@')) {
        res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
        return;
      }

      await mutateState((state) => {
        const user = state.users.find(
          (u) => u.email.trim().toLowerCase() === email
        );
        if (user) {
          user.passwordResetRequestedAt = new Date().toISOString();
        }
      });

      // Always uniform message to prevent account enumeration
      res.json({
        ok: true,
        message:
          'Si el correo corresponde a una cuenta registrada, tu solicitud quedó registrada para que el Superadmin genere un código de recuperación de 6 dígitos o restablezca tu clave.',
      });
    } catch (err) {
      console.error('Recovery request error:', err);
      res.status(500).json({ error: 'Error al registrar la solicitud de recuperación.' });
    }
  });

  app.post('/api/auth/recover/confirm', async (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!email || !/^\d{6}$/.test(code)) {
        res.status(400).json({ error: 'Ingresa tu correo y el código numérico de 6 dígitos.' });
        return;
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'La nueva contraseña debe tener entre 6 y 128 caracteres.' });
        return;
      }

      const verified = await mutateState(async (state) => {
        const user = state.users.find(
          (u) => u.email.trim().toLowerCase() === email
        );
        if (
          !user ||
          !user.recoveryCodeHash ||
          !user.recoveryCodeSalt ||
          !user.recoveryCodeExpiresAt
        ) {
          return false;
        }

        if (new Date(user.recoveryCodeExpiresAt).getTime() <= Date.now()) {
          user.recoveryCodeHash = null;
          user.recoveryCodeSalt = null;
          user.recoveryCodeExpiresAt = null;
          user.recoveryAttempts = 0;
          return false;
        }

        if ((user.recoveryAttempts || 0) >= 5) {
          user.recoveryCodeHash = null;
          user.recoveryCodeSalt = null;
          user.recoveryCodeExpiresAt = null;
          return false;
        }

        const matches = await verifySecretScrypt(
          code,
          user.recoveryCodeSalt,
          user.recoveryCodeHash
        );
        if (!matches) {
          user.recoveryAttempts = (user.recoveryAttempts || 0) + 1;
          return false;
        }

        const { hash, salt } = await hashSecretScrypt(newPassword);
        user.passwordHash = hash;
        user.passwordSalt = salt;
        user.passwordResetRequestedAt = null;
        user.recoveryCodeHash = null;
        user.recoveryCodeSalt = null;
        user.recoveryCodeExpiresAt = null;
        user.recoveryAttempts = 0;
        return true;
      });

      if (!verified) {
        res.status(400).json({
          error:
            'Código inválido, expirado o correo incorrecto. Solicita un nuevo código al Superadmin.',
        });
        return;
      }

      res.json({
        ok: true,
        message: 'Contraseña restablecida correctamente. Ya puedes iniciar sesión.',
      });
    } catch (err) {
      console.error('Recovery confirm error:', err);
      res.status(500).json({ error: 'No fue posible actualizar la contraseña.' });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    if (token) {
      revokeSessionToken(token);
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // AUTHENTICATED WORKSPACE & PROFILE ROUTES
  // =========================================================================

  app.get('/api/workspace', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const state = await getState();
      const user = state.users.find((u) => u.id === req.auth!.user.id);
      if (!user) {
        res.status(401).json({ error: 'Sesión inválida.' });
        return;
      }
      res.json(buildWorkspaceForUser(state, user));
    } catch (err) {
      console.error('Workspace fetch error:', err);
      res.status(500).json({ error: 'Error al cargar los datos del espacio de trabajo.' });
    }
  });

  app.post(
    '/api/profile/password',
    requireAuth,
    requireUnlocked,
    async (req: AuthedRequest, res: Response) => {
      try {
        const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
        if (newPassword.length < 6 || newPassword.length > 128) {
          res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
          return;
        }

        const workspace = await mutateState(async (state) => {
          const target = state.users.find((u) => u.id === req.auth!.user.id);
          if (!target) return null;
          const { hash, salt } = await hashSecretScrypt(newPassword);
          target.passwordHash = hash;
          target.passwordSalt = salt;
          target.passwordResetRequestedAt = null;
          return buildWorkspaceForUser(state, target);
        });

        if (!workspace) {
          res.status(404).json({ error: 'Usuario no encontrado.' });
          return;
        }
        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Profile password error:', err);
        res.status(500).json({ error: 'Error al actualizar la contraseña.' });
      }
    }
  );

  // =========================================================================
  // FORMS CRUD
  // =========================================================================

  app.post(
    '/api/forms',
    requireAuth,
    requireAnyPermission(['forms.create']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const incoming = req.body?.form as Form | undefined;
        if (!incoming || !incoming.title || !Array.isArray(incoming.fields)) {
          res.status(400).json({ error: 'Datos de formulario inválidos.' });
          return;
        }

        const workspace = await mutateState((state) => {
          const newForm: Form = {
            ...incoming,
            id: incoming.id || `form-${Date.now()}`,
            creatorId: req.auth!.user.id,
            creatorName: req.auth!.user.name,
            createdAt: incoming.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          state.forms.unshift(newForm);
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });

        res.status(201).json({ ok: true, workspace });
      } catch (err) {
        console.error('Create form error:', err);
        res.status(500).json({ error: 'Error al crear el formulario.' });
      }
    }
  );

  app.put(
    '/api/forms/:id',
    requireAuth,
    requireAnyPermission(['forms.edit']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const formId = getParam(req.params.id);
        const incoming = req.body?.form as Form | undefined;
        if (!incoming || !incoming.title) {
          res.status(400).json({ error: 'Datos de formulario inválidos.' });
          return;
        }

        const workspace = await mutateState((state) => {
          const idx = state.forms.findIndex((f) => f.id === formId);
          if (idx === -1) return null;
          state.forms[idx] = {
            ...incoming,
            id: formId,
            updatedAt: new Date().toISOString(),
          };
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });

        if (!workspace) {
          res.status(404).json({ error: 'Formulario no encontrado.' });
          return;
        }
        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Update form error:', err);
        res.status(500).json({ error: 'Error al guardar el formulario.' });
      }
    }
  );

  app.delete(
    '/api/forms/:id',
    requireAuth,
    requireAnyPermission(['forms.delete']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const formId = getParam(req.params.id);
        const result = await mutateState((state) => {
          if (state.forms.length <= 1) {
            return { error: 'Debe existir al menos un formulario en el sistema.' };
          }
          state.forms = state.forms.filter((f) => f.id !== formId);
          state.submissions = state.submissions.filter((s) => s.formId !== formId);
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return { workspace: buildWorkspaceForUser(state, current) };
        });

        if ('error' in result) {
          res.status(400).json({ error: result.error });
          return;
        }
        res.json({ ok: true, workspace: result.workspace });
      } catch (err) {
        console.error('Delete form error:', err);
        res.status(500).json({ error: 'Error al eliminar el formulario.' });
      }
    }
  );

  // =========================================================================
  // SUBMISSIONS
  // =========================================================================

  app.post(
    '/api/submissions',
    requireAuth,
    requireAnyPermission(['forms.view']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const incoming = req.body?.submission as FormSubmission | undefined;
        if (!incoming || !incoming.formId || typeof incoming.data !== 'object') {
          res.status(400).json({ error: 'Envío inválido.' });
          return;
        }

        const workspace = await mutateState((state) => {
          const targetForm = state.forms.find((f) => f.id === incoming.formId);
          if (!targetForm) return null;

          const newSubmission: FormSubmission = {
            ...incoming,
            id: incoming.id || `sub-${Date.now()}`,
            formTitle: targetForm.title,
            createdAt: incoming.createdAt || new Date().toISOString(),
            status: 'new',
          };
          state.submissions.unshift(newSubmission);
          targetForm.submissionCount = (targetForm.submissionCount || 0) + 1;
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });

        if (!workspace) {
          res.status(404).json({ error: 'Formulario no encontrado.' });
          return;
        }
        res.status(201).json({ ok: true, workspace });
      } catch (err) {
        console.error('Create submission error:', err);
        res.status(500).json({ error: 'Error al registrar la respuesta.' });
      }
    }
  );

  app.patch(
    '/api/submissions/:id/status',
    requireAuth,
    requireAnyPermission(['submissions.change_status']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const subId = getParam(req.params.id);
        const status = req.body?.status as FormSubmission['status'];
        if (!['new', 'reviewed', 'approved', 'rejected'].includes(status)) {
          res.status(400).json({ error: 'Estado de envío inválido.' });
          return;
        }

        const workspace = await mutateState((state) => {
          const target = state.submissions.find((s) => s.id === subId);
          if (!target) return null;
          target.status = status;
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });

        if (!workspace) {
          res.status(404).json({ error: 'Respuesta no encontrada.' });
          return;
        }
        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Update submission status error:', err);
        res.status(500).json({ error: 'Error al actualizar el estado.' });
      }
    }
  );

  // =========================================================================
  // ROLES CRUD
  // =========================================================================

  app.post(
    '/api/roles',
    requireAuth,
    requireAnyPermission(['roles.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const role = req.body?.role as RoleDefinition | undefined;
        if (!role || !role.id || !role.name || !Array.isArray(role.permissions)) {
          res.status(400).json({ error: 'Datos de rol inválidos.' });
          return;
        }
        if (role.id === 'owner') {
          res.status(403).json({ error: 'El rol Superadmin del sistema no puede modificarse.' });
          return;
        }

        const workspace = await mutateState((state) => {
          const idx = state.roles.findIndex((r) => r.id === role.id);
          if (idx >= 0) {
            state.roles[idx] = { ...role, isSystem: state.roles[idx].isSystem };
          } else {
            state.roles.push({ ...role, isSystem: false });
          }
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });

        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Save role error:', err);
        res.status(500).json({ error: 'Error al guardar el rol.' });
      }
    }
  );

  app.delete(
    '/api/roles/:id',
    requireAuth,
    requireAnyPermission(['roles.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const roleId = getParam(req.params.id);
        const result = await mutateState((state) => {
          const target = state.roles.find((r) => r.id === roleId);
          if (!target) return { error: 'Rol no encontrado.' };
          if (target.isSystem || target.id === 'owner') {
            return { error: 'No se pueden eliminar roles del sistema.' };
          }
          state.roles = state.roles.filter((r) => r.id !== roleId);
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return { workspace: buildWorkspaceForUser(state, current) };
        });

        if ('error' in result) {
          res.status(400).json({ error: result.error });
          return;
        }
        res.json({ ok: true, workspace: result.workspace });
      } catch (err) {
        console.error('Delete role error:', err);
        res.status(500).json({ error: 'Error al eliminar el rol.' });
      }
    }
  );

  // =========================================================================
  // USERS CRUD, PASSWORDS & RECOVERY CODES
  // =========================================================================

  app.post(
    '/api/users',
    requireAuth,
    requireAnyPermission(['users.manage', 'roles.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const incoming = req.body?.user as Partial<ServerUser> | undefined;
        const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
        if (!incoming || !incoming.name || !incoming.email) {
          res.status(400).json({ error: 'Nombre y correo son obligatorios.' });
          return;
        }
        if (rawPassword && (rawPassword.length < 6 || rawPassword.length > 128)) {
          res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
          return;
        }

        const isActorOwner = req.auth!.user.role === 'owner';
        const normalizedEmail = incoming.email.trim().toLowerCase();

        const result = await mutateState(async (state) => {
          const existingIdx = incoming.id
            ? state.users.findIndex((u) => u.id === incoming.id)
            : -1;

          const duplicateEmail = state.users.find(
            (u) =>
              u.email.trim().toLowerCase() === normalizedEmail &&
              (existingIdx === -1 || u.id !== state.users[existingIdx].id)
          );
          if (duplicateEmail) {
            return { error: 'Ya existe otro usuario registrado con ese correo electrónico.' };
          }

          if (existingIdx >= 0) {
            const existing = state.users[existingIdx];
            if (existing.role === 'owner' && !isActorOwner) {
              return { error: 'Solo el Superadmin puede modificar su propia cuenta.' };
            }
            if (incoming.role === 'owner' && existing.role !== 'owner') {
              return { error: 'Solo puede existir un Superadmin principal en el sistema.' };
            }

            let passwordHash = existing.passwordHash;
            let passwordSalt = existing.passwordSalt;
            let passwordResetRequestedAt = existing.passwordResetRequestedAt;

            if (rawPassword) {
              const hashed = await hashSecretScrypt(rawPassword);
              passwordHash = hashed.hash;
              passwordSalt = hashed.salt;
              passwordResetRequestedAt = null;
            }

            state.users[existingIdx] = {
              ...existing,
              name: incoming.name!.trim(),
              email: normalizedEmail,
              department: incoming.department?.trim() || existing.department,
              role: existing.role === 'owner' ? 'owner' : incoming.role || existing.role,
              status: existing.role === 'owner' ? 'active' : incoming.status || existing.status,
              lockReason: existing.role === 'owner' ? undefined : incoming.lockReason,
              blockedUntil: existing.role === 'owner' ? null : incoming.blockedUntil ?? null,
              subscriptionExpiresAt:
                existing.role === 'owner' ? null : incoming.subscriptionExpiresAt ?? null,
              customPermissions:
                existing.role === 'owner' ? null : incoming.customPermissions ?? null,
              pendingApproval:
                existing.role === 'owner' ? false : incoming.pendingApproval ?? existing.pendingApproval,
              avatar: '',
              passwordHash,
              passwordSalt,
              passwordResetRequestedAt,
            };
          } else {
            if (incoming.role === 'owner') {
              return { error: 'Solo puede existir un Superadmin principal en el sistema.' };
            }
            let passwordHash: string | null = null;
            let passwordSalt: string | null = null;
            if (rawPassword) {
              const hashed = await hashSecretScrypt(rawPassword);
              passwordHash = hashed.hash;
              passwordSalt = hashed.salt;
            }

            const newUser: ServerUser = {
              id: incoming.id || `usr-${Date.now()}`,
              name: incoming.name!.trim(),
              email: normalizedEmail,
              role: incoming.role || 'user',
              avatar: '',
              department: incoming.department?.trim() || 'Operaciones',
              status: incoming.status || 'active',
              lockReason: incoming.lockReason,
              blockedUntil: incoming.blockedUntil ?? null,
              subscriptionExpiresAt: incoming.subscriptionExpiresAt ?? null,
              customPermissions: incoming.customPermissions ?? null,
              passwordHash,
              passwordSalt,
            };
            state.users.push(newUser);
          }

          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return { workspace: buildWorkspaceForUser(state, current) };
        });

        if ('error' in result) {
          res.status(400).json({ error: result.error });
          return;
        }
        res.json({ ok: true, workspace: result.workspace });
      } catch (err) {
        console.error('Save user error:', err);
        res.status(500).json({ error: 'Error al guardar el usuario.' });
      }
    }
  );

  app.post(
    '/api/users/:id/password',
    requireAuth,
    requireAnyPermission(['users.manage', 'roles.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const userId = getParam(req.params.id);
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        if (password.length < 6 || password.length > 128) {
          res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
          return;
        }

        const isActorOwner = req.auth!.user.role === 'owner';
        const result = await mutateState(async (state) => {
          const target = state.users.find((u) => u.id === userId);
          if (!target) return { error: 'Usuario no encontrado.', status: 404 };
          if (target.role === 'owner' && !isActorOwner) {
            return { error: 'Solo el Superadmin puede cambiar su propia contraseña.', status: 403 };
          }

          const { hash, salt } = await hashSecretScrypt(password);
          target.passwordHash = hash;
          target.passwordSalt = salt;
          target.passwordResetRequestedAt = null;
          target.recoveryCodeHash = null;
          target.recoveryCodeSalt = null;
          target.recoveryCodeExpiresAt = null;
          target.recoveryAttempts = 0;

          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return { workspace: buildWorkspaceForUser(state, current) };
        });

        if ('error' in result) {
          res.status(result.status || 400).json({ error: result.error });
          return;
        }
        res.json({ ok: true, workspace: result.workspace });
      } catch (err) {
        console.error('Set user password error:', err);
        res.status(500).json({ error: 'Error al establecer la contraseña.' });
      }
    }
  );

  app.post(
    '/api/users/:id/recovery-code',
    requireAuth,
    requireAnyPermission(['users.manage', 'roles.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const userId = getParam(req.params.id);
        const isActorOwner = req.auth!.user.role === 'owner';

        const result = await mutateState(async (state) => {
          const target = state.users.find((u) => u.id === userId);
          if (!target) return { error: 'Usuario no encontrado.', status: 404 };
          if (target.role === 'owner' && !isActorOwner) {
            return { error: 'Solo el Superadmin puede generar códigos para esta cuenta.', status: 403 };
          }

          const code = generateNumericCode();
          const { hash, salt } = await hashSecretScrypt(code);
          const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

          target.recoveryCodeHash = hash;
          target.recoveryCodeSalt = salt;
          target.recoveryCodeExpiresAt = expiresAt;
          target.recoveryAttempts = 0;

          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return {
            code,
            expiresAt,
            workspace: buildWorkspaceForUser(state, current),
          };
        });

        if ('error' in result) {
          res.status(result.status || 400).json({ error: result.error });
          return;
        }
        res.json({
          ok: true,
          code: result.code,
          expiresAt: result.expiresAt,
          workspace: result.workspace,
        });
      } catch (err) {
        console.error('Generate recovery code error:', err);
        res.status(500).json({ error: 'Error al generar el código de recuperación.' });
      }
    }
  );

  app.delete(
    '/api/users/:id',
    requireAuth,
    requireAnyPermission(['users.manage', 'roles.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const userId = getParam(req.params.id);
        const result = await mutateState((state) => {
          if (state.users.length <= 1) {
            return { error: 'Debe existir al menos un usuario en la plataforma.' };
          }
          const target = state.users.find((u) => u.id === userId);
          if (!target) return { error: 'Usuario no encontrado.' };
          if (target.role === 'owner') {
            return { error: 'La cuenta Superadmin principal no puede eliminarse.' };
          }
          state.users = state.users.filter((u) => u.id !== userId);
          const current = state.users.find((u) => u.id === req.auth!.user.id);
          return {
            deletedSelf: userId === req.auth!.user.id,
            workspace: current ? buildWorkspaceForUser(state, current) : null,
          };
        });

        if ('error' in result) {
          res.status(400).json({ error: result.error });
          return;
        }
        res.json({ ok: true, deletedSelf: result.deletedSelf, workspace: result.workspace });
      } catch (err) {
        console.error('Delete user error:', err);
        res.status(500).json({ error: 'Error al eliminar el usuario.' });
      }
    }
  );

  // =========================================================================
  // SUBSCRIPTION & PAYMENT METHODS
  // =========================================================================

  app.post(
    '/api/subscription/change',
    requireAuth,
    requireAnyPermission(['billing.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const planId = req.body?.planId as SubscriptionPlanId;
        const cycle: BillingCycle = req.body?.billingCycle === 'annual' ? 'annual' : 'monthly';
        const paymentMethod = req.body?.paymentMethod as SavedPaymentMethod | undefined;
        const saveMethodToVault = Boolean(req.body?.saveMethodToVault);

        const nextPlan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
        if (!nextPlan || !paymentMethod) {
          res.status(400).json({ error: 'Plan o método de pago inválido.' });
          return;
        }

        const workspace = await mutateState((state) => {
          const now = new Date();
          const nextEnd = new Date(now);
          if (cycle === 'annual') {
            nextEnd.setFullYear(nextEnd.getFullYear() + 1);
          } else {
            nextEnd.setMonth(nextEnd.getMonth() + 1);
          }

          state.subscription = {
            planId: nextPlan.id,
            billingCycle: cycle,
            status: 'active',
            currentPeriodEnd: nextEnd.toISOString(),
            autoRenew: true,
          };

          if (saveMethodToVault) {
            const exists = state.paymentMethods.some((m) => m.id === paymentMethod.id);
            if (!exists) {
              state.paymentMethods.unshift(paymentMethod);
            }
          }

          const amountUsd =
            cycle === 'annual'
              ? nextPlan.annualMonthlyPriceUsd * 12
              : nextPlan.monthlyPriceUsd;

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
              billingEmail: req.auth!.user.email,
            };
            state.invoices.unshift(newInvoice);
          }

          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });

        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Change subscription error:', err);
        res.status(500).json({ error: 'Error al actualizar la suscripción.' });
      }
    }
  );

  app.post(
    '/api/subscription/toggle-auto-renew',
    requireAuth,
    requireAnyPermission(['billing.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const workspace = await mutateState((state) => {
          const nextAutoRenew = !state.subscription.autoRenew;
          state.subscription = {
            ...state.subscription,
            autoRenew: nextAutoRenew,
            status: nextAutoRenew ? 'active' : state.subscription.status,
          };
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });
        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Toggle auto-renew error:', err);
        res.status(500).json({ error: 'Error al cambiar la renovación automática.' });
      }
    }
  );

  app.post(
    '/api/subscription/cancel',
    requireAuth,
    requireAnyPermission(['billing.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const workspace = await mutateState((state) => {
          state.subscription = {
            ...state.subscription,
            autoRenew: false,
            status: 'canceled',
          };
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });
        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Cancel subscription error:', err);
        res.status(500).json({ error: 'Error al cancelar la suscripción.' });
      }
    }
  );

  app.post(
    '/api/payment-methods',
    requireAuth,
    requireAnyPermission(['billing.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const method = req.body?.method as SavedPaymentMethod | undefined;
        if (!method || !method.label) {
          res.status(400).json({ error: 'Método de pago inválido.' });
          return;
        }
        const workspace = await mutateState((state) => {
          state.paymentMethods = [
            method,
            ...state.paymentMethods.map((m) => ({ ...m, isDefault: false })),
          ];
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });
        res.status(201).json({ ok: true, workspace });
      } catch (err) {
        console.error('Add payment method error:', err);
        res.status(500).json({ error: 'Error al agregar el método de pago.' });
      }
    }
  );

  app.post(
    '/api/payment-methods/:id/default',
    requireAuth,
    requireAnyPermission(['billing.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const methodId = getParam(req.params.id);
        const workspace = await mutateState((state) => {
          state.paymentMethods = state.paymentMethods.map((m) => ({
            ...m,
            isDefault: m.id === methodId,
          }));
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });
        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Default payment method error:', err);
        res.status(500).json({ error: 'Error al definir el método principal.' });
      }
    }
  );

  app.delete(
    '/api/payment-methods/:id',
    requireAuth,
    requireAnyPermission(['billing.manage']),
    async (req: AuthedRequest, res: Response) => {
      try {
        const methodId = getParam(req.params.id);
        const workspace = await mutateState((state) => {
          const filtered = state.paymentMethods.filter((m) => m.id !== methodId);
          if (filtered.length > 0 && !filtered.some((m) => m.isDefault)) {
            filtered[0] = { ...filtered[0], isDefault: true };
          }
          state.paymentMethods = filtered;
          const current = state.users.find((u) => u.id === req.auth!.user.id)!;
          return buildWorkspaceForUser(state, current);
        });
        res.json({ ok: true, workspace });
      } catch (err) {
        console.error('Delete payment method error:', err);
        res.status(500).json({ error: 'Error al eliminar el método de pago.' });
      }
    }
  );

  // Unknown /api routes always return JSON (never fall through to HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Ruta API no encontrada.' });
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC ASSETS
  // =========================================================================

  const distDir = path.resolve(process.cwd(), 'dist');
  const isRender = Boolean(process.env.RENDER);
  const shouldServeStatic =
    (IS_PROD || isRender) && fs.existsSync(path.join(distDir, 'index.html'));

  if (shouldServeStatic) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `FormCraft server listening on http://0.0.0.0:${PORT} (storage: ${getStorageMode()})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
