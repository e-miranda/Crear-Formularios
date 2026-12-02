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
} from 'lucide-react';
import { AppUser, RoleDefinition, SubscriptionState } from '../types';
import { ALL_PERMISSIONS } from '../mockData';
import { evaluateUserLockStatus, getEffectivePermissions } from '../utils/accessControl';

interface RolesPermissionsManagerProps {
  roles: RoleDefinition[];
  users: AppUser[];
  currentUser: AppUser;
  globalSubscription?: SubscriptionState;
  onSaveRole: (role: RoleDefinition) => void;
  onDeleteRole: (roleId: string) => void;
  onSaveUser: (user: AppUser) => void;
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
  onDeleteUser,
}) => {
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

  const canManageRoles =
    currentUser.role === 'owner' ||
    getEffectivePermissions(currentUser, roles).includes('roles.manage');
  const canManageUsers =
    currentUser.role === 'owner' ||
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
    setEditingUser({
      id: `usr-${Date.now()}`,
      name: '',
      email: '',
      role: 'user',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      department: 'Operaciones',
      status: 'active',
      subscriptionExpiresAt: '2027-06-30T23:59:59Z',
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
            <span>Administración de Accesos, Roles y Bloqueos</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            Roles, Permisos Granulares y Bloqueo de Usuarios
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">
            Superadmin tiene acceso a todos los CRUDs. Limita cada rol estrictamente a sus funciones, ajusta accesos directos por usuario y configura bloqueos temporales o por vencimiento de suscripción.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          {canManageUsers && (
            <button
              onClick={openNewUserModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-bold border border-emerald-400"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nuevo Usuario</span>
            </button>
          )}
          {canManageRoles && (
            <button
              onClick={openNewRoleModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-blue-50 text-blue-800 rounded-md text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo Rol</span>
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
          Usuarios, Accesos Directos y Bloqueos ({users.length})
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
          Roles del Sistema ({roles.length})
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
          Matriz Comparativa de Permisos
        </button>
      </div>

      {/* SUBTAB 1: USERS */}
      {activeSubtab === 'users' && (
        <div className="bg-white rounded-xl border border-blue-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-blue-50 border-b border-blue-200 text-blue-900 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Usuario</th>
                  <th className="py-3 px-4">Rol Asignado</th>
                  <th className="py-3 px-4">Estado / Bloqueo</th>
                  <th className="py-3 px-4">Vigencia Suscripción</th>
                  <th className="py-3 px-4">Accesos Directos</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => {
                  const uRole = roles.find((r) => r.id === user.role);
                  const lockEval = evaluateUserLockStatus(user, globalSubscription);
                  const effPerms = getEffectivePermissions(user, roles);

                  return (
                    <tr key={user.id} className="hover:bg-blue-50/30">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="w-8 h-8 rounded-full object-cover border border-blue-200"
                          />
                          <div>
                            <div className="font-bold text-slate-900">{user.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {user.email} • {user.department}
                            </div>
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
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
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
                            {uRole?.name || user.role}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {lockEval.isLocked ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                              <Lock className="w-2.5 h-2.5" />
                              {lockEval.reason === 'subscription_expired'
                                ? 'Suscripción Expirada'
                                : lockEval.reason === 'temp_timeout'
                                ? 'Bloqueo Temporal'
                                : 'Bloqueado'}
                            </span>
                            {lockEval.until && (
                              <div className="text-[10px] text-red-700 font-medium">
                                {new Date(lockEval.until).toLocaleString('es-ES')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300 text-[10px] font-bold">
                            <Check className="w-2.5 h-2.5" />
                            Activo
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-600 text-[11px]">
                        {user.role === 'owner'
                          ? 'Vitalicio (Superadmin)'
                          : user.subscriptionExpiresAt
                          ? new Date(user.subscriptionExpiresAt).toLocaleDateString('es-ES')
                          : 'Plan Global'}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-blue-800">
                            {effPerms.length} permisos
                          </span>
                          {Array.isArray(user.customPermissions) && (
                            <span className="px-1.5 py-0.2 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                              Personalizado
                            </span>
                          )}
                          {canManageUsers && user.role !== 'owner' && (
                            <button
                              onClick={() => openDirectAccessModal(user)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-300 bg-white hover:bg-blue-50 text-blue-700 text-[10px] font-bold"
                            >
                              <SlidersHorizontal className="w-2.5 h-2.5" />
                              Ajustar
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canManageUsers && user.role !== 'owner' && (
                          <div className="inline-flex items-center gap-1">
                            {lockEval.isLocked ? (
                              <button
                                onClick={() => handleUnblockUser(user)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                              >
                                <Unlock className="w-3 h-3" />
                                Desbloquear
                              </button>
                            ) : (
                              <button
                                onClick={() => openBlockModal(user)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold"
                              >
                                <Lock className="w-3 h-3" />
                                Bloquear / Expirar
                              </button>
                            )}

                            <button
                              onClick={() => {
                                setIsNewUser(false);
                                setEditingUser(user);
                              }}
                              className="p-1.5 rounded text-blue-600 hover:bg-blue-50"
                              title="Editar usuario"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                if (confirm(`¿Eliminar a ${user.name}?`)) {
                                  onDeleteUser(user.id);
                                }
                              }}
                              className="p-1.5 rounded text-red-600 hover:bg-red-50"
                              title="Eliminar usuario"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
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
                    {role.name}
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
                            if (confirm(`¿Eliminar el rol ${role.name}?`)) {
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
                <p className="text-xs text-slate-600 mt-2">{role.description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-[11px] font-bold text-blue-900 mb-2">
                  Permisos activos ({role.permissions.length} / {ALL_PERMISSIONS.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {role.permissions.map((pk) => {
                    const info = ALL_PERMISSIONS.find((p) => p.key === pk);
                    return (
                      <span
                        key={pk}
                        className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold"
                      >
                        {info?.name || pk}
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
                <th className="py-3 px-4">Permiso / Acción</th>
                {roles.map((r) => (
                  <th key={r.id} className="py-3 px-3 text-center whitespace-nowrap">
                    {r.name.split(' ')[0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ALL_PERMISSIONS.map((perm) => (
                <tr key={perm.key} className="hover:bg-blue-50/30">
                  <td className="py-2.5 px-4">
                    <div className="font-bold text-slate-900">{perm.name}</div>
                    <div className="text-[10px] text-slate-500">{perm.category}</div>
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
              ))}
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
                  Bloquear o Expirar Suscripción — {blockingUser.name}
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
                  <span>Tiempo Limitado</span>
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
                  <span>Fin Suscripción</span>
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
                  <span>Bloqueo Directo</span>
                </button>
              </div>

              {blockMode === 'temp_timeout' && (
                <div className="space-y-3 p-4 rounded-xl bg-blue-50/50 border border-blue-200">
                  <div className="font-bold text-blue-900">Duración rápida:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '15 min', mins: 15 },
                      { label: '1 hora', mins: 60 },
                      { label: '24 horas', mins: 60 * 24 },
                      { label: '7 días', mins: 60 * 24 * 7 },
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
                      Bloqueado hasta (fecha y hora exacta):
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
                      Fecha límite de suscripción del usuario:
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
                    Vencer Suscripción Inmediatamente
                  </button>
                </div>
              )}

              {blockMode === 'manual' && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 font-semibold">
                  El usuario quedará bloqueado inmediatamente hasta que un Superadmin lo desbloquee manualmente.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBlockingUser(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold"
                >
                  Aplicar Bloqueo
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
                  Accesos Directos para {accessModalUser.name}
                </h3>
                <p className="text-[11px] text-blue-100">
                  Personaliza los permisos de este usuario o hereda los de su rol asignado.
                </p>
              </div>
              <button onClick={() => setAccessModalUser(null)} className="p-1 rounded hover:bg-blue-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50 border border-blue-200">
                <span className="font-bold text-blue-900">
                  Modo actual:{' '}
                  {customPermsDraft === null
                    ? 'Heredando permisos del rol'
                    : `Permisos personalizados (${customPermsDraft.length})`}
                </span>
                {customPermsDraft !== null && (
                  <button
                    type="button"
                    onClick={() => setCustomPermsDraft(null)}
                    className="px-2.5 py-1 rounded bg-white border border-blue-300 text-blue-800 font-bold text-[11px]"
                  >
                    Restablecer al Rol
                  </button>
                )}
              </div>

              {Object.entries(groupedPermissions).map(([cat, perms]) => (
                <div key={cat} className="space-y-2">
                  <h4 className="font-extrabold text-blue-900 uppercase tracking-wider text-[11px] border-b border-blue-100 pb-1">
                    {cat}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {perms.map((p) => {
                      const activeList =
                        customPermsDraft !== null
                          ? customPermsDraft
                          : getEffectivePermissions(accessModalUser, roles);
                      const checked = activeList.includes(p.key);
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
                            <div className="font-bold">{p.name}</div>
                            <div className="text-[10px] text-slate-500">{p.description}</div>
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
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveDirectAccess}
                className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                Guardar Accesos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT / CREATE USER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-md overflow-hidden">
            <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {isNewUser ? 'Crear Nuevo Usuario' : 'Editar Usuario'}
              </h3>
              <button onClick={() => setEditingUser(null)} className="p-1 rounded hover:bg-blue-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveUser(editingUser);
                setEditingUser(null);
              }}
              className="p-6 space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nombre Completo</label>
                <input
                  required
                  value={editingUser.name}
                  onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  required
                  value={editingUser.email}
                  onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Departamento</label>
                <input
                  required
                  value={editingUser.department}
                  onChange={(e) => setEditingUser({ ...editingUser, department: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Rol</label>
                <select
                  value={editingUser.role}
                  onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Expiración de Suscripción (opcional)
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
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-emerald-600 text-white font-bold"
                >
                  Guardar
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
                {isNewRole ? 'Crear Nuevo Rol' : `Editar Rol: ${editingRole.name}`}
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
                  <label className="block font-bold text-slate-700 mb-1">Nombre del Rol</label>
                  <input
                    required
                    value={editingRole.name}
                    onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value })}
                    className="w-full px-3 py-2 border border-blue-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Descripción</label>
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
                <div className="font-bold text-blue-900">Permisos del Rol:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((perm) => {
                    const checked = editingRole.permissions.includes(perm.key);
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
                          <div className="font-bold text-slate-900">{perm.name}</div>
                          <div className="text-[10px] text-slate-500">{perm.category}</div>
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
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-emerald-600 text-white font-bold"
                >
                  Guardar Rol
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
