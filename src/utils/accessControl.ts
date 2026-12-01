import { AppUser, RoleDefinition, SubscriptionState } from '../types';
import { ALL_PERMISSIONS } from '../mockData';

export interface UserLockEvaluation {
  isLocked: boolean;
  reason: 'manual' | 'temp_timeout' | 'subscription_expired' | null;
  detail: string;
  until?: string | null;
}

/**
 * Computes effective permissions strictly assigned to the user/role.
 * Superadmin ('owner') always receives full permissions across all CRUDs.
 */
export function getEffectivePermissions(
  user: AppUser | undefined,
  roles: RoleDefinition[]
): string[] {
  if (!user) return [];

  if (user.role === 'owner') {
    return ALL_PERMISSIONS.map((p) => p.key);
  }

  // If Superadmin assigned explicit per-user custom permissions, enforce those strictly
  if (Array.isArray(user.customPermissions)) {
    return user.customPermissions;
  }

  const assignedRole = (roles || []).find((r) => r.id === user.role);
  if (assignedRole) {
    return assignedRole.permissions || [];
  }

  return ['forms.view'];
}

/**
 * Evaluates whether a user is blocked manually, by temporary timeout, or by subscription expiration.
 * Superadmin ('owner') is exempt from automatic subscription locks so they can manage & renew.
 */
export function evaluateUserLockStatus(
  user: AppUser | undefined,
  globalSubscription?: SubscriptionState
): UserLockEvaluation {
  if (!user) {
    return { isLocked: true, reason: 'manual', detail: 'Usuario no encontrado.' };
  }

  // Superadmin always retains access to administer the platform & renew subscriptions
  if (user.role === 'owner') {
    return { isLocked: false, reason: null, detail: '' };
  }

  const now = Date.now();

  // 1. Check user-level subscription expiration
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

  // 2. Check organization-wide subscription expiration/cancellation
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

  // 3. Check time-limited temporary block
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
    // If blockEnd <= now and status was only 'temp_timeout', the timeout naturally elapsed
    if (user.lockReason === 'temp_timeout' && now >= blockEnd) {
      return { isLocked: false, reason: null, detail: '' };
    }
  }

  // 4. Check manual permanent block / suspension
  if (user.status === 'blocked' || user.status === 'inactive') {
    return {
      isLocked: true,
      reason: user.lockReason || 'manual',
      detail:
        user.lockReason === 'subscription_expired'
          ? 'Tu cuenta está bloqueada porque finalizó el tiempo de suscripción.'
          : 'Tu acceso ha sido bloqueado por el Superadmin.',
    };
  }

  return { isLocked: false, reason: null, detail: '' };
}
