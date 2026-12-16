import type { AppUser, RoleDefinition, SubscriptionState } from '../types.ts';
import { ALL_PERMISSIONS } from '../mockData.ts';

export interface UserLockEvaluation {
  isLocked: boolean;
  reason: 'manual' | 'temp_timeout' | 'subscription_expired' | null;
  detail: string;
  until?: string | null;
}

export function getEffectivePermissions(
  user: AppUser | undefined,
  roles: RoleDefinition[]
): string[] {
  if (!user) return [];

  if (user.role === 'owner') {
    return ALL_PERMISSIONS.map((p) => p.key);
  }

  if (Array.isArray(user.customPermissions)) {
    return user.customPermissions;
  }

  const assignedRole = (roles || []).find((r) => r.id === user.role);
  if (assignedRole) {
    return assignedRole.permissions || [];
  }

  return ['forms.view'];
}

export function evaluateUserLockStatus(
  user: AppUser | undefined,
  globalSubscription?: SubscriptionState
): UserLockEvaluation {
  if (!user) {
    return { isLocked: true, reason: 'manual', detail: 'Usuario no encontrado.' };
  }

  if (user.role === 'owner') {
    return { isLocked: false, reason: null, detail: '' };
  }

  const now = Date.now();

  if (user.subscriptionExpiresAt) {
    const expTime = new Date(user.subscriptionExpiresAt).getTime();
    if (!Number.isNaN(expTime) && now > expTime) {
      return {
        isLocked: true,
        reason: 'subscription_expired',
        until: user.subscriptionExpiresAt,
        detail: `El tiempo de suscripción asignado finalizó el ${new Date(
          user.subscriptionExpiresAt
        ).toLocaleString('es-ES')}.`,
      };
    }
  }

  if (globalSubscription) {
    const orgEnd = new Date(globalSubscription.currentPeriodEnd).getTime();
    const orgExpired =
      globalSubscription.status === 'canceled' &&
      !Number.isNaN(orgEnd) &&
      now > orgEnd;
    if (orgExpired) {
      return {
        isLocked: true,
        reason: 'subscription_expired',
        until: globalSubscription.currentPeriodEnd,
        detail: 'La suscripción de la organización ha finalizado. Contacta al Superadmin para renovar.',
      };
    }
  }

  if (user.blockedUntil) {
    const blockEnd = new Date(user.blockedUntil).getTime();
    if (!Number.isNaN(blockEnd) && now < blockEnd) {
      return {
        isLocked: true,
        reason: 'temp_timeout',
        until: user.blockedUntil,
        detail: `Acceso bloqueado temporalmente hasta el ${new Date(
          user.blockedUntil
        ).toLocaleString('es-ES')}.`,
      };
    }
    if (user.lockReason === 'temp_timeout' && now >= blockEnd) {
      return { isLocked: false, reason: null, detail: '' };
    }
  }

  if (user.status === 'blocked' || user.status === 'inactive') {
    const isPending = user.status === 'inactive' && user.pendingApproval;
    return {
      isLocked: true,
      reason: user.lockReason || 'manual',
      detail:
        user.lockReason === 'subscription_expired'
          ? 'Tu cuenta está bloqueada porque finalizó el tiempo de suscripción.'
          : isPending
          ? 'Tu solicitud de cuenta está pendiente de aprobación por el Superadmin.'
          : 'Tu acceso ha sido restringido o desactivado por el Superadmin.',
    };
  }

  return { isLocked: false, reason: null, detail: '' };
}
