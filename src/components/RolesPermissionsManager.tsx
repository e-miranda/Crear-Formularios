import React, { useState } from 'react';
import {
  Shield,
  ShieldCheck,
  Plus,
  Edit3,
  Trash2,
  Users,
  Lock,
  Unlock,
  CheckSquare,
  Square,
  X,
  Check,
  UserPlus,
  Clock,
  CalendarOff,
  SlidersHorizontal,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { AppUser, RoleDefinition, SubscriptionState } from '../types';
import { ALL_PERMISSIONS } from '../mockData';
import { getEffectivePermissions } from '../utils/accessControl';
import { generateSecurePassword } from '../utils/authCrypto';
import { UserAvatar } from './UserAvatar';
import { useI18n } from '../i18n/I18nContext';

interface RolesPermissionsManagerProps {
  roles: RoleDefinition[];
  users: AppUser[];
  currentUser: AppUser;
  globalSubscription?: SubscriptionState;
  onSaveRole: (role: RoleDefinition) => void;
  onDeleteRole: (roleId: string) => void;
  onSaveUser: (user: AppUser, password?: string) => Promise<void> | void;
  onSetUserPassword: (userId: string, password: string) => Promise<void>;
  onGenerateRecoveryCode: (userId: string) => Promise<{ code: string; expiresAt: string }>;
  onDeleteUser: (userId: string) => void;
}

export const RolesPermissionsManager: React.FC<RolesPermissionsManagerProps> = ({
  roles,
  users,
  currentUser,
  globalSubscription,
  onSaveRole,
  onDeleteRole,
  onSaveUser,
  onSetUserPassword,
  onGenerateRecoveryCode,
  onDeleteUser,
}) => {
  const { tr, locale, getRoleName, getRoleDescription, getPermissionText, getLockInfo } = useI18n();
  const [activeSubtab, setActiveSubtab] = useState<'users' | 'roles' | 'matrix'>('users');

  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);
  const [isNewRole, setIsNewRole] = useState(false);

  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [isNewUser, setIsNewUser] = useState(false);

  const [blockingUser, setBlockingUser] = useState<AppUser | null>(null);
  const [blockMode, setBlockMode] = useState<'temp_timeout' | 'subscription_expired' | 'manual'>('temp_timeout');
  const [blockUntilInput, setBlockUntilInput] = useState('');
  const [subExpireInput, setSubExpireInput] = useState('');

  const [accessModalUser, setAccessModalUser] = useState<AppUser | null>(null);
  const [customPermsDraft, setCustomPermsDraft] = useState<string[] | null>(null);

  const [passwordModalUser, setPasswordModalUser] = useState<AppUser | null>(null);
  const [pwdInput, setPwdInput] = useState('');
  const [pwdConfirmInput, setPwdConfirmInput] = useState('');
  const [showPwdInput, setShowPwdInput] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdCopied, setPwdCopied] = useState(false);
  const [issuedRecovery, setIssuedRecovery] = useState<{ code: string; expiresAt: string } | null>(null);
  const [recoveryCopied, setRecoveryCopied] = useState(false);

  const [userModalPwd, setUserModalPwd] = useState('');
  const [userModalPwdConfirm, setUserModalPwdConfirm] = useState('');
  const [userModalShowPwd, setUserModalShowPwd] = useState(false);
  const [userModalError, setUserModalError] = useState<string | null>(null);

  const isSuperadmin = currentUser.role === 'owner';
  const canManageRoles =
    isSuperadmin ||
    getEffectivePermissions(currentUser, roles).includes('roles.manage');
  const canManageUsers =
    isSuperadmin ||
    getEffectivePermissions(currentUser, roles).includes('users.manage');

  const groupedPermissions = ALL_PERMISSIONS.reduce((acc, p) => {
    if (!acc[p.category]) acc[p.category] = [];
    acc[p.category].push(p);
    return acc;
  }, {} as Record<string, typeof ALL_PERMISSIONS>);

  const openNewRoleModal = () => {
    setIsNewRole(true);
    setEditingRole({
      id: `role-${Date.now()}`,
      name: '',
      description: '',
      badgeBg: 'bg-blue-50',
      badgeText: 'text-blue-700',
      badgeBorder: 'border-blue-300',
      isSystem: false,
      permissions: ['forms.view'],
    });
  };

  const openNewUserModal = () => {
    setIsNewUser(true);
    setUserModalPwd('');
    setUserModalPwdConfirm('');
    setUserModalShowPwd(false);
    setUserModalError(null);
    setEditingUser({
      id: `usr-${Date.now()}`,
      name: '',
      email: '',
      role: 'user',
      avatar: '',
      department: tr('Operaciones', 'Operations'),
      status: 'active',
      subscriptionExpiresAt: '2027-06-30T23:59:59Z',
    });
  };

  const openPasswordModal = (user: AppUser) => {
    setPasswordModalUser(user);
    setPwdInput('');
    setPwdConfirmInput('');
    setShowPwdInput(false);
    setPwdError(null);
    setPwdCopied(false);
    setIssuedRecovery(null);
    setRecoveryCopied(false);
  };

  const handleSaveUserPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalUser) return;
    setPwdError(null);

    if (pwdInput.length < 6) {
      setPwdError(tr('La contraseña debe tener al menos 6 caracteres.', 'Password must be at least 6 characters.'));
      return;
    }
    if (pwdInput !== pwdConfirmInput) {
      setPwdError(tr('Las contraseñas ingresadas no coinciden.', 'Entered passwords do not match.'));
      return;
    }

    try {
      await onSetUserPassword(passwordModalUser.id, pwdInput);
      setPasswordModalUser(null);
    } catch (err) {
      setPwdError(
        err instanceof Error
          ? err.message
          : tr('Error al guardar la contraseña.', 'Failed to save password.')
      );
    }
  };

  const handleIssueRecoveryCode = async () => {
    if (!passwordModalUser) return;
    setPwdError(null);
    try {
      const issued = await onGenerateRecoveryCode(passwordModalUser.id);
      setIssuedRecovery(issued);
      setRecoveryCopied(false);
    } catch (err) {
      setPwdError(
        err instanceof Error
          ? err.message
          : tr('No se pudo generar el código.', 'Could not generate recovery code.')
      );
    }
  };

  const handleApprovePendingUser = (user: AppUser) => {
    onSaveUser({
      ...user,
      status: 'active',
      pendingApproval: false,
      lockReason: undefined,
      role: user.requestedRole && user.requestedRole !== 'owner' ? user.requestedRole : user.role,
    });
  };

  const openBlockModal = (user: AppUser) => {
    setBlockingUser(user);
    setBlockMode(user.lockReason || 'temp_timeout');
    const in1h = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);
    setBlockUntilInput(
      user.blockedUntil ? new Date(user.blockedUntil).toISOString().slice(0, 16) : in1h
    );
    setSubExpireInput(
      user.subscriptionExpiresAt
        ? new Date(user.subscriptionExpiresAt).toISOString().slice(0, 16)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
    );
  };

  const applyPresetTimeout = (minutes: number) => {
    const target = new Date(Date.now() + minutes * 60 * 1000);
    setBlockMode('temp_timeout');
    setBlockUntilInput(target.toISOString().slice(0, 16));
  };

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockingUser) return;
    if (blockingUser.role === 'owner') return;

    if (blockMode === 'temp_timeout') {
      const iso = blockUntilInput ? new Date(blockUntilInput).toISOString() : new Date(Date.now() + 3600000).toISOString();
      onSaveUser({
        ...blockingUser,
        status: 'blocked',
        lockReason: 'temp_timeout',
        blockedUntil: iso,
      });
    } else if (blockMode === 'subscription_expired') {
      const iso = subExpireInput ? new Date(subExpireInput).toISOString() : new Date(Date.now() - 60000).toISOString();
      const isPast = new Date(iso).getTime() <= Date.now();
      onSaveUser({
        ...blockingUser,
        status: isPast ? 'blocked' : 'active',
        lockReason: isPast ? 'subscription_expired' : undefined,
        subscriptionExpiresAt: iso,
        blockedUntil: null,
      });
    } else {
      onSaveUser({
        ...blockingUser,
        status: 'blocked',
        lockReason: 'manual',
        blockedUntil: null,
      });
    }
    setBlockingUser(null);
  };

  const handleUnblockUser = (user: AppUser) => {
    const nextExp =
      user.subscriptionExpiresAt && new Date(user.subscriptionExpiresAt).getTime() <= Date.now()
        ? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString()
        : user.subscriptionExpiresAt;
    onSaveUser({
      ...user,
      status: 'active',
      lockReason: undefined,
      blockedUntil: null,
      subscriptionExpiresAt: nextExp,
    });
  };

  const openDirectAccessModal = (user: AppUser) => {
    setAccessModalUser(user);
    setCustomPermsDraft(
      Array.isArray(user.customPermissions)
        ? [...user.customPermissions]
        : null
    );
  };

  const toggleDraftPerm = (permKey: string) => {
    if (!accessModalUser) return;
    const base =
      customPermsDraft !== null
        ? customPermsDraft
        : getEffectivePermissions(accessModalUser, roles);
    const next = base.includes(permKey)
      ? base.filter((k) => k !== permKey)
      : [...base, permKey];
    setCustomPermsDraft(next);
  };

  const handleSaveDirectAccess = () => {
    if (!accessModalUser) return;
    onSaveUser({
      ...accessModalUser,
      customPermissions: customPermsDraft,
    });
    setAccessModalUser(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-blue-700 text-white rounded-xl p-6 border-2 border-blue-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-red-600 border border-red-400 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{tr('Administración de Accesos, Roles y Bloqueos', 'Access, Roles & Locks Administration')}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            {tr('Roles, Permisos Granulares y Bloqueo de Usuarios', 'Roles, Granular Permissions & User Locks')}
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">
            {tr(
              'Superadmin tiene acceso a todos los CRUDs. Limita cada rol estrictamente a sus funciones, ajusta accesos directos por usuario y configura bloqueos temporales o por vencimiento de suscripción.',
              'Superadmin has full access to all CRUD operations. Restrict each role to its exact scope, adjust per-user direct overrides, and configure timed or subscription-based locks.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          {canManageUsers && (
            <button
              onClick={openNewUserModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-bold border border-emerald-400"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{tr('Nuevo Usuario', 'New User')}</span>
            </button>
          )}
          {canManageRoles && (
            <button
              onClick={openNewRoleModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-blue-50 text-blue-800 rounded-md text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('Nuevo Rol', 'New Role')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtabs */}
      <div className="flex border-b border-blue-200 bg-white rounded-t-xl px-4 pt-1 overflow-x-auto">
        <button
          onClick={() => setActiveSubtab('users')}
          className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeSubtab === 'users'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-blue-700'
          }`}
        >
          <Users className="w-4 h-4" />
          {tr('Usuarios, Accesos Directos y Bloqueos', 'Users, Direct Access & Locks')} ({users.length})
        </button>

        <button
          onClick={() => setActiveSubtab('roles')}
          className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeSubtab === 'roles'
              ? 'border-red-600 text-red-700'
              : 'border-transparent text-slate-500 hover:text-red-700'
          }`}
        >
          <Shield className="w-4 h-4" />
          {tr('Roles del Sistema', 'System Roles')} ({roles.length})
        </button>

        <button
          onClick={() => setActiveSubtab('matrix')}
          className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeSubtab === 'matrix'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-emerald-700'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          {tr('Matriz Comparativa de Permisos', 'Permission Comparison Matrix')}
        </button>
      </div>

      {/* SUBTAB 1: USERS */}
      {activeSubtab === 'users' && (
        <div className="bg-white rounded-xl border border-blue-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-blue-50 border-b border-blue-200 text-blue-900 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">{tr('Usuario', 'User')}</th>
                  <th className="py-3 px-4">{tr('Rol Asignado', 'Assigned Role')}</th>
                  <th className="py-3 px-4">{tr('Estado / Bloqueo', 'Status / Lock')}</th>
                  <th className="py-3 px-4">{tr('Vigencia Suscripción', 'Subscription Term')}</th>
                  <th className="py-3 px-4">{tr('Accesos Directos', 'Direct Access')}</th>
                  <th className="py-3 px-4 text-right">{tr('Acciones', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => {
                  const uRole = roles.find((r) => r.id === user.role);
                  const lockEval = getLockInfo(user, globalSubscription);
                  const effPerms = getEffectivePermissions(user, roles);

                  return (
                    <tr key={user.id} className="hover:bg-blue-50/30">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            name={user.name}
                            roleId={user.role}
                            isLocked={lockEval.isLocked}
                            size="md"
                          />
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span>{user.name}</span>
                              {user.hasPassword ? (
                                <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                  {tr('Clave activa', 'Password set')}
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.2 rounded bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold">
                                  {tr('Sin clave', 'No password')}
                                </span>
                              )}
                              {user.passwordResetRequestedAt && (
                                <span className="px-1.5 py-0.2 rounded bg-blue-600 text-white text-[10px] font-bold">
                                  {tr('Solicitó recuperación', 'Requested recovery')}
                                </span>
                              )}
                              {user.hasActiveRecoveryCode && (
                                <span className="px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[10px] font-bold">
                                  {tr('Código activo', 'Active code')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {user.email} • {user.department}
                            </div>
                            {user.accountNote && (
                              <div className="text-[10px] text-blue-700 mt-0.5">
                                {tr('Nota:', 'Note:')} {user.accountNote}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {canManageUsers && user.role !== 'owner' ? (
                          <select
                            value={user.role}
                            onChange={(e) =>
                              onSaveUser({ ...user, role: e.target.value })
                            }
                            className="px-2 py-1 rounded border border-blue-200 bg-white font-bold text-xs text-blue-900"
                          >
                            {roles
                              .filter((r) => r.id !== 'owner')
                              .map((r) => (
                                <option key={r.id} value={r.id}>
                                  {getRoleName(r)}
                                </option>
                              ))}
                          </select>
                        ) : (
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${
                              uRole
                                ? `${uRole.badgeBg} ${uRole.badgeText} ${uRole.badgeBorder}`
                                : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}
                          >
                            {uRole ? getRoleName(uRole) : user.role}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {user.status === 'inactive' && user.pendingApproval ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold">
                            <Clock className="w-2.5 h-2.5" />
                            {tr('Solicitud Pendiente', 'Pending Approval')}
                          </span>
                        ) : lockEval.isLocked ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                              <Lock className="w-2.5 h-2.5" />
                              {lockEval.reason === 'subscription_expired'
                                ? tr('Suscripción Expirada', 'Subscription Expired')
                                : lockEval.reason === 'temp_timeout'
                                ? tr('Bloqueo Temporal', 'Timed Lock')
                                : tr('Bloqueado', 'Locked')}
                            </span>
                            {lockEval.until && (
                              <div className="text-[10px] text-red-700 font-medium">
                                {new Date(lockEval.until).toLocaleString(locale)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300 text-[10px] font-bold">
                            <Check className="w-2.5 h-2.5" />
                            {tr('Activo', 'Active')}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-600 text-[11px]">
                        {user.role === 'owner'
                          ? tr('Vitalicio (Superadmin)', 'Lifetime (Superadmin)')
                          : user.subscriptionExpiresAt
                          ? new Date(user.subscriptionExpiresAt).toLocaleDateString(locale)
                          : tr('Plan Global', 'Global Plan')}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-blue-800">
                            {effPerms.length} {tr('permisos', 'permissions')}
                          </span>
                          {Array.isArray(user.customPermissions) && (
                            <span className="px-1.5 py-0.2 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                              {tr('Personalizado', 'Custom')}
                            </span>
                          )}
                          {canManageUsers && user.role !== 'owner' && (
                            <button
                              onClick={() => openDirectAccessModal(user)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-300 bg-white hover:bg-blue-50 text-blue-700 text-[10px] font-bold"
                            >
                              <SlidersHorizontal className="w-2.5 h-2.5" />
                              {tr('Ajustar', 'Adjust')}
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {(isSuperadmin || (canManageUsers && user.role !== 'owner')) && (
                            <button
                              onClick={() => openPasswordModal(user)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
                              title={tr('Establecer o cambiar contraseña', 'Set or change password')}
                            >
                              <KeyRound className="w-3 h-3" />
                              <span>{tr('Clave', 'Password')}</span>
                            </button>
                          )}

                          {canManageUsers && user.role !== 'owner' && (
                            <>
                              {user.status === 'inactive' && user.pendingApproval ? (
                                <button
                                  onClick={() => handleApprovePendingUser(user)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                >
                                  <UserCheck className="w-3 h-3" />
                                  {tr('Aprobar', 'Approve')}
                                </button>
                              ) : lockEval.isLocked ? (
                                <button
                                  onClick={() => handleUnblockUser(user)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                >
                                  <Unlock className="w-3 h-3" />
                                  {tr('Desbloquear', 'Unlock')}
                                </button>
                              ) : (
                                <button
                                  onClick={() => openBlockModal(user)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold"
                                >
                                  <Lock className="w-3 h-3" />
                                  {tr('Bloquear', 'Lock')}
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  setIsNewUser(false);
                                  setUserModalPwd('');
                                  setUserModalPwdConfirm('');
                                  setUserModalShowPwd(false);
                                  setUserModalError(null);
                                  setEditingUser(user);
                                }}
                                className="p-1.5 rounded text-blue-600 hover:bg-blue-50"
                                title={tr('Editar usuario', 'Edit user')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => {
                                  if (confirm(tr(`¿Eliminar a ${user.name}?`, `Delete ${user.name}?`))) {
                                    onDeleteUser(user.id);
                                  }
                                }}
                                className="p-1.5 rounded text-red-600 hover:bg-red-50"
                                title={tr('Eliminar usuario', 'Delete user')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 2: ROLES */}
      {activeSubtab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((role) => (
            <div
              key={role.id}
              className="bg-white rounded-xl border border-blue-200 p-5 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded border ${role.badgeBg} ${role.badgeText} ${role.badgeBorder}`}
                  >
                    {getRoleName(role)}
                  </span>
                  {canManageRoles && role.id !== 'owner' && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setIsNewRole(false);
                          setEditingRole(role);
                        }}
                        className="p-1 rounded text-blue-600 hover:bg-blue-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {!role.isSystem && (
                        <button
                          onClick={() => {
                            if (confirm(tr(`¿Eliminar el rol ${getRoleName(role)}?`, `Delete role ${getRoleName(role)}?`))) {
                              onDeleteRole(role.id);
                            }
                          }}
                          className="p-1 rounded text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-2">{getRoleDescription(role)}</p>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-[11px] font-bold text-blue-900 mb-2">
                  {tr('Permisos activos', 'Active permissions')} ({role.permissions.length} / {ALL_PERMISSIONS.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {role.permissions.map((pk) => {
                    const info = ALL_PERMISSIONS.find((p) => p.key === pk);
                    return (
                      <span
                        key={pk}
                        className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold"
                      >
                        {info ? getPermissionText(info).name : pk}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SUBTAB 3: MATRIX */}
      {activeSubtab === 'matrix' && (
        <div className="bg-white rounded-xl border border-blue-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-blue-50 border-b border-blue-200 text-blue-900 font-bold">
              <tr>
                <th className="py-3 px-4">{tr('Permiso / Acción', 'Permission / Action')}</th>
                {roles.map((r) => (
                  <th key={r.id} className="py-3 px-3 text-center whitespace-nowrap">
                    {getRoleName(r).split(' ')[0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ALL_PERMISSIONS.map((perm) => {
                const pText = getPermissionText(perm);
                return (
                  <tr key={perm.key} className="hover:bg-blue-50/30">
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-slate-900">{pText.name}</div>
                      <div className="text-[10px] text-slate-500">{pText.category}</div>
                    </td>
                    {roles.map((r) => {
                      const has = r.permissions.includes(perm.key);
                      return (
                        <td key={r.id} className="py-2.5 px-3 text-center">
                          {has ? (
                            <Check className="w-4 h-4 text-emerald-600 mx-auto" />
                          ) : (
                            <X className="w-4 h-4 text-red-300 mx-auto" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* BLOCK / TIMEOUT / SUBSCRIPTION EXPIRATION MODAL */}
      {blockingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border-2 border-red-600 w-full max-w-lg overflow-hidden">
            <div className="bg-red-600 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                <h3 className="text-sm font-extrabold">
                  {tr('Bloquear o Expirar Suscripción', 'Lock or Expire Subscription')} — {blockingUser.name}
                </h3>
              </div>
              <button onClick={() => setBlockingUser(null)} className="p-1 rounded hover:bg-red-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBlock} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setBlockMode('temp_timeout')}
                  className={`p-2.5 rounded-lg border-2 font-bold flex flex-col items-center gap-1 ${
                    blockMode === 'temp_timeout'
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>{tr('Tiempo Limitado', 'Timed Lock')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBlockMode('subscription_expired')}
                  className={`p-2.5 rounded-lg border-2 font-bold flex flex-col items-center gap-1 ${
                    blockMode === 'subscription_expired'
                      ? 'border-red-600 bg-red-50 text-red-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <CalendarOff className="w-4 h-4" />
                  <span>{tr('Fin Suscripción', 'Subscription End')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBlockMode('manual')}
                  className={`p-2.5 rounded-lg border-2 font-bold flex flex-col items-center gap-1 ${
                    blockMode === 'manual'
                      ? 'border-red-600 bg-red-50 text-red-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <Lock className="w-4 h-4" />
                  <span>{tr('Bloqueo Directo', 'Direct Lock')}</span>
                </button>
              </div>

              {blockMode === 'temp_timeout' && (
                <div className="space-y-3 p-4 rounded-xl bg-blue-50/50 border border-blue-200">
                  <div className="font-bold text-blue-900">{tr('Duración rápida:', 'Quick duration:')}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: tr('15 min', '15 min'), mins: 15 },
                      { label: tr('1 hora', '1 hour'), mins: 60 },
                      { label: tr('24 horas', '24 hours'), mins: 60 * 24 },
                      { label: tr('7 días', '7 days'), mins: 60 * 24 * 7 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applyPresetTimeout(preset.mins)}
                        className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {tr('Bloqueado hasta (fecha y hora exacta):', 'Locked until (exact date and time):')}
                    </label>
                    <input
                      type="datetime-local"
                      value={blockUntilInput}
                      onChange={(e) => setBlockUntilInput(e.target.value)}
                      className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                    />
                  </div>
                </div>
              )}

              {blockMode === 'subscription_expired' && (
                <div className="space-y-3 p-4 rounded-xl bg-red-50/50 border border-red-200">
                  <div>
                    <label className="block font-bold text-red-900 mb-1">
                      {tr('Fecha límite de suscripción del usuario:', 'User subscription expiration date:')}
                    </label>
                    <input
                      type="datetime-local"
                      value={subExpireInput}
                      onChange={(e) => setSubExpireInput(e.target.value)}
                      className="w-full px-3 py-2 border border-red-200 rounded-md bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const past = new Date(Date.now() - 5 * 60 * 1000).toISOString().slice(0, 16);
                      setSubExpireInput(past);
                    }}
                    className="px-3 py-1.5 rounded bg-red-600 text-white font-bold text-[11px]"
                  >
                    {tr('Vencer Suscripción Inmediatamente', 'Expire Subscription Immediately')}
                  </button>
                </div>
              )}

              {blockMode === 'manual' && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 font-semibold">
                  {tr(
                    'El usuario quedará bloqueado inmediatamente hasta que un Superadmin lo desbloquee manualmente.',
                    'The user will be locked immediately until a Superadmin manually unlocks the account.'
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBlockingUser(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 font-bold"
                >
                  {tr('Cancelar', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold"
                >
                  {tr('Aplicar Bloqueo', 'Apply Lock')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIRECT USER ACCESS OVERRIDES MODAL */}
      {accessModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">
                  {tr('Accesos Directos para', 'Direct Access Overrides for')} {accessModalUser.name}
                </h3>
                <p className="text-[11px] text-blue-100">
                  {tr(
                    'Personaliza los permisos de este usuario o hereda los de su rol asignado.',
                    'Customize permissions for this user or inherit them from the assigned role.'
                  )}
                </p>
              </div>
              <button onClick={() => setAccessModalUser(null)} className="p-1 rounded hover:bg-blue-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50 border border-blue-200">
                <span className="font-bold text-blue-900">
                  {tr('Modo actual:', 'Current mode:')}{' '}
                  {customPermsDraft === null
                    ? tr('Heredando permisos del rol', 'Inheriting role permissions')
                    : `${tr('Permisos personalizados', 'Custom permissions')} (${customPermsDraft.length})`}
                </span>
                {customPermsDraft !== null && (
                  <button
                    type="button"
                    onClick={() => setCustomPermsDraft(null)}
                    className="px-2.5 py-1 rounded bg-white border border-blue-300 text-blue-800 font-bold text-[11px]"
                  >
                    {tr('Restablecer al Rol', 'Reset to Role')}
                  </button>
                )}
              </div>

              {Object.entries(groupedPermissions).map(([cat, perms]) => (
                <div key={cat} className="space-y-2">
                  <h4 className="font-extrabold text-blue-900 uppercase tracking-wider text-[11px] border-b border-blue-100 pb-1">
                    {perms[0] ? getPermissionText(perms[0]).category : cat}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {perms.map((p) => {
                      const activeList =
                        customPermsDraft !== null
                          ? customPermsDraft
                          : getEffectivePermissions(accessModalUser, roles);
                      const checked = activeList.includes(p.key);
                      const pText = getPermissionText(p);
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => toggleDraftPerm(p.key)}
                          className={`text-left p-2.5 rounded-lg border flex items-start gap-2 transition-colors ${
                            checked
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-bold">{pText.name}</div>
                            <div className="text-[10px] text-slate-500">{pText.description}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 bg-blue-50 border-t border-blue-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAccessModalUser(null)}
                className="px-4 py-2 rounded-md border border-slate-300 bg-white font-bold text-xs"
              >
                {tr('Cancelar', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleSaveDirectAccess}
                className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                {tr('Guardar Accesos', 'Save Access')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT / CREATE USER MODAL (with password assignment) */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-md overflow-hidden my-6">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {isNewUser ? tr('Crear Nuevo Usuario', 'Create New User') : tr('Editar Usuario', 'Edit User')}
              </h3>
              <button onClick={() => setEditingUser(null)} className="p-1 rounded hover:bg-blue-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setUserModalError(null);

                const pwdTrimmed = userModalPwd.trim();
                if (pwdTrimmed.length > 0) {
                  if (pwdTrimmed.length < 6) {
                    setUserModalError(
                      tr(
                        'La contraseña debe tener al menos 6 caracteres.',
                        'Password must be at least 6 characters.'
                      )
                    );
                    return;
                  }
                  if (userModalPwd !== userModalPwdConfirm) {
                    setUserModalError(
                      tr(
                        'Las contraseñas ingresadas no coinciden.',
                        'Entered passwords do not match.'
                      )
                    );
                    return;
                  }
                }

                try {
                  await onSaveUser(editingUser, pwdTrimmed.length > 0 ? userModalPwd : undefined);
                  setEditingUser(null);
                } catch (err) {
                  setUserModalError(
                    err instanceof Error
                      ? err.message
                      : tr('Error al guardar el usuario.', 'Failed to save user.')
                  );
                }
              }}
              className="p-6 space-y-3 text-xs"
            >
              {userModalError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 font-bold">
                  {userModalError}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">{tr('Nombre Completo', 'Full Name')}</label>
                <input
                  required
                  value={editingUser.name}
                  onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{tr('Correo Electrónico', 'Email Address')}</label>
                <input
                  type="email"
                  required
                  value={editingUser.email}
                  onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{tr('Departamento', 'Department')}</label>
                <input
                  required
                  value={editingUser.department}
                  onChange={(e) => setEditingUser({ ...editingUser, department: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{tr('Rol', 'Role')}</label>
                <select
                  value={editingUser.role}
                  onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                >
                  {roles
                    .filter((r) => (editingUser.role === 'owner' ? r.id === 'owner' : r.id !== 'owner'))
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {getRoleName(r)}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {tr('Expiración de Suscripción (opcional)', 'Subscription Expiration (optional)')}
                </label>
                <input
                  type="date"
                  value={
                    editingUser.subscriptionExpiresAt
                      ? editingUser.subscriptionExpiresAt.slice(0, 10)
                      : ''
                  }
                  onChange={(e) =>
                    setEditingUser({
                      ...editingUser,
                      subscriptionExpiresAt: e.target.value
                        ? `${e.target.value}T23:59:59Z`
                        : null,
                    })
                  }
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>

              <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-blue-950 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                    <span>
                      {isNewUser
                        ? tr('Establecer Contraseña Inicial (opcional)', 'Set Initial Password (optional)')
                        : tr('Cambiar Contraseña (opcional)', 'Change Password (optional)')}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setUserModalShowPwd(!userModalShowPwd)}
                    className="text-[11px] font-bold text-blue-700 hover:underline flex items-center gap-1"
                  >
                    {userModalShowPwd ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{userModalShowPwd ? tr('Ocultar', 'Hide') : tr('Ver', 'Show')}</span>
                  </button>
                </div>
                <input
                  type={userModalShowPwd ? 'text' : 'password'}
                  value={userModalPwd}
                  onChange={(e) => setUserModalPwd(e.target.value)}
                  placeholder={
                    isNewUser
                      ? tr('Mínimo 6 caracteres', 'At least 6 characters')
                      : tr('Dejar vacío para conservar clave actual', 'Leave empty to keep current password')
                  }
                  className="w-full px-3 py-1.5 border border-blue-200 rounded-md bg-white"
                />
                {userModalPwd.length > 0 && (
                  <input
                    type={userModalShowPwd ? 'text' : 'password'}
                    value={userModalPwdConfirm}
                    onChange={(e) => setUserModalPwdConfirm(e.target.value)}
                    placeholder={tr('Confirmar contraseña', 'Confirm password')}
                    className="w-full px-3 py-1.5 border border-blue-200 rounded-md bg-white"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 font-bold"
                >
                  {tr('Cancelar', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-emerald-600 text-white font-bold"
                >
                  {tr('Guardar', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEDICATED SUPERADMIN PASSWORD MODAL */}
      {passwordModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-md overflow-hidden">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                <h3 className="text-sm font-extrabold">
                  {tr('Establecer / Cambiar Contraseña', 'Set / Change Password')}
                </h3>
              </div>
              <button
                onClick={() => setPasswordModalUser(null)}
                className="p-1 rounded hover:bg-blue-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserPassword} className="p-6 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 flex items-center gap-3">
                <UserAvatar
                  name={passwordModalUser.name}
                  roleId={passwordModalUser.role}
                  isLocked={passwordModalUser.status !== 'active'}
                  size="md"
                />
                <div>
                  <div className="font-bold text-slate-900">{passwordModalUser.name}</div>
                  <div className="text-[11px] text-slate-600">{passwordModalUser.email}</div>
                </div>
              </div>

              {pwdError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 font-bold">
                  {pwdError}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const generated = generateSecurePassword(12);
                    setPwdInput(generated);
                    setPwdConfirmInput(generated);
                    setShowPwdInput(true);
                    setPwdCopied(false);
                    setPwdError(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 font-bold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{tr('Generar Clave Segura', 'Generate Strong Password')}</span>
                </button>

                {pwdInput.length >= 6 && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(pwdInput);
                      setPwdCopied(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold"
                  >
                    {pwdCopied ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{tr('Copiada', 'Copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{tr('Copiar Clave', 'Copy Password')}</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {tr('Nueva Contraseña (mín. 6 caracteres)', 'New Password (min. 6 characters)')}
                </label>
                <div className="relative">
                  <input
                    type={showPwdInput ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={pwdInput}
                    onChange={(e) => setPwdInput(e.target.value)}
                    placeholder={tr('Ingresa o genera la contraseña', 'Enter or generate password')}
                    className="w-full pl-3 pr-9 py-2 border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwdInput(!showPwdInput)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-blue-600"
                  >
                    {showPwdInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {tr('Confirmar Contraseña', 'Confirm Password')}
                </label>
                <input
                  type={showPwdInput ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={pwdConfirmInput}
                  onChange={(e) => setPwdConfirmInput(e.target.value)}
                  placeholder={tr('Repite la contraseña', 'Repeat password')}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-blue-950">
                    {tr('Código de recuperación (15 min):', 'Recovery code (15 min):')}
                  </span>
                  <button
                    type="button"
                    onClick={handleIssueRecoveryCode}
                    className="px-2.5 py-1 rounded bg-red-50 hover:bg-red-100 border border-red-300 text-red-800 font-bold text-[11px]"
                  >
                    {tr('Generar Código 6 Dígitos', 'Generate 6-Digit Code')}
                  </button>
                </div>

                {issuedRecovery && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold text-emerald-800 uppercase">
                        {tr('Compártelo con el usuario:', 'Share with user:')}
                      </div>
                      <div className="font-mono text-base font-extrabold tracking-widest text-emerald-950">
                        {issuedRecovery.code}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(issuedRecovery.code);
                        setRecoveryCopied(true);
                      }}
                      className="px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-800 font-bold text-[11px]"
                    >
                      {recoveryCopied ? tr('Copiado', 'Copied') : tr('Copiar', 'Copy')}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalUser(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 font-bold"
                >
                  {tr('Cancelar', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  {tr('Guardar Contraseña', 'Save Password')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT / CREATE ROLE MODAL */}
      {editingRole && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {isNewRole ? tr('Crear Nuevo Rol', 'Create New Role') : `${tr('Editar Rol:', 'Edit Role:')} ${getRoleName(editingRole)}`}
              </h3>
              <button onClick={() => setEditingRole(null)} className="p-1 rounded hover:bg-blue-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveRole(editingRole);
                setEditingRole(null);
              }}
              className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Nombre del Rol', 'Role Name')}</label>
                  <input
                    required
                    value={editingRole.name}
                    onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value })}
                    className="w-full px-3 py-2 border border-blue-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Descripción', 'Description')}</label>
                  <input
                    required
                    value={editingRole.description}
                    onChange={(e) =>
                      setEditingRole({ ...editingRole, description: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-blue-200 rounded-md"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="font-bold text-blue-900">{tr('Permisos del Rol:', 'Role Permissions:')}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((perm) => {
                    const checked = editingRole.permissions.includes(perm.key);
                    const pText = getPermissionText(perm);
                    return (
                      <button
                        key={perm.key}
                        type="button"
                        onClick={() => {
                          const next = checked
                            ? editingRole.permissions.filter((k) => k !== perm.key)
                            : [...editingRole.permissions, perm.key];
                          setEditingRole({ ...editingRole, permissions: next });
                        }}
                        className={`text-left p-2.5 rounded-lg border flex items-start gap-2 ${
                          checked
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="font-bold text-slate-900">{pText.name}</div>
                          <div className="text-[10px] text-slate-500">{pText.category}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRole(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 font-bold"
                >
                  {tr('Cancelar', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-emerald-600 text-white font-bold"
                >
                  {tr('Guardar Rol', 'Save Role')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
