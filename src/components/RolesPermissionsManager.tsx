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
  ArrowRight,
  Clock,
  CalendarOff,
  SlidersHorizontal,
  AlertTriangle,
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
  const [activeSubtab, setActiveSubtab] = useState<'roles' | 'matrix' | 'users'>('users');
  const [selectedRoleId, setSelectedRoleId] = useState<string>(roles[0]?.id || 'owner');

  // Role Edit/Create Modal
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);
  const [isNewRole, setIsNewRole] = useState(false);

  // User Edit/Create Modal
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [isNewUser, setIsNewUser] = useState(false);

  // User Block / Time-Limited / Subscription Expiration Modal
  const [blockingUser, setBlockingUser] = useState<AppUser | null>(null);
  const [blockMode, setBlockMode] = useState<'temp_timeout' | 'subscription_expired' | 'manual'>('temp_timeout');
  const [tempDurationMinutes, setTempDurationMinutes] = useState<number>(60);
  const [customBlockedUntil, setCustomBlockedUntil] = useState<string>('');
  const [subscriptionExpDate, setSubscriptionExpDate] = useState<string>('');

  // Per-User Custom Access Modal (Superadmin quick access control)
  const [accessModalUser, setAccessModalUser] = useState<AppUser | null>(null);
  const [userCustomPerms, setUserCustomPerms] = useState<string[]>([]);
  const [useCustomMode, setUseCustomMode] = useState<boolean>(false);

  const isSuperadmin = currentUser.role === 'owner';
  const canManageRoles = isSuperadmin || getEffectivePermissions(currentUser, roles).includes('roles.manage');

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || roles[0];
  const categories = Array.from(new Set(ALL_PERMISSIONS.map((p) => p.category)));

  // Handlers for Role CRUD
  const handleOpenNewRole = () => {
    const newRole: RoleDefinition = {
      id: `role-custom-${Date.now()}`,
      name: 'Nuevo Rol Personalizado',
      description: 'Describe las responsabilidades y alcance de este rol...',
      badgeBg: 'bg-blue-600',
      badgeText: 'text-white',
      badgeBorder: 'border-blue-700',
      isSystem: false,
      permissions: ['forms.view'],
    };
    setEditingRole(newRole);
    setIsNewRole(true);
  };

  const handleOpenEditRole = (role: RoleDefinition) => {
    setEditingRole({ ...role });
    setIsNewRole(false);
  };

  const handleSaveRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;
    onSaveRole(editingRole);
    setSelectedRoleId(editingRole.id);
    setEditingRole(null);
  };

  // Handlers for Permission Toggling in the matrix
  const handleTogglePermission = (roleId: string, permKey: string) => {
    const target = roles.find((r) => r.id === roleId);
    if (!target) return;
    if (target.id === 'owner' && target.permissions.includes(permKey)) {
      alert('El rol Superadmin debe mantener todos los privilegios del sistema.');
      return;
    }

    const hasPerm = target.permissions.includes(permKey);
    const updatedPermissions = hasPerm
      ? target.permissions.filter((p) => p !== permKey)
      : [...target.permissions, permKey];

    onSaveRole({
      ...target,
      permissions: updatedPermissions,
    });
  };

  const handleToggleCategoryForRole = (roleId: string, category: string) => {
    const target = roles.find((r) => r.id === roleId);
    if (!target || target.id === 'owner') return;

    const catPerms = ALL_PERMISSIONS.filter((p) => p.category === category).map((p) => p.key);
    const allActive = catPerms.every((k) => target.permissions.includes(k));

    const newPerms = allActive
      ? target.permissions.filter((k) => !catPerms.includes(k))
      : Array.from(new Set([...target.permissions, ...catPerms]));

    onSaveRole({
      ...target,
      permissions: newPerms,
    });
  };

  // Handlers for User CRUD
  const handleOpenNewUser = () => {
    const defaultExp = new Date();
    defaultExp.setDate(defaultExp.getDate() + 30);
    const newUser: AppUser = {
      id: `usr-${Date.now()}`,
      name: '',
      email: '',
      department: 'Operaciones',
      role: 'user',
      status: 'active',
      subscriptionExpiresAt: defaultExp.toISOString(),
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    };
    setEditingUser(newUser);
    setIsNewUser(true);
  };

  const handleOpenEditUser = (user: AppUser) => {
    setEditingUser({ ...user });
    setIsNewUser(false);
  };

  const handleSaveUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !editingUser.name || !editingUser.email) {
      alert('Por favor completa el nombre y correo del usuario.');
      return;
    }
    onSaveUser(editingUser);
    setEditingUser(null);
  };

  // Open Block / Time-Limited / Subscription Modal
  const handleOpenBlockModal = (user: AppUser) => {
    if (user.role === 'owner') {
      alert('No se puede bloquear al usuario Superadmin.');
      return;
    }
    setBlockingUser(user);
    setBlockMode('temp_timeout');
    setTempDurationMinutes(60);

    const in24h = new Date(Date.now() + 24 * 60 * 60 * 1000);
    setCustomBlockedUntil(in24h.toISOString().slice(0, 16));

    const curExp = user.subscriptionExpiresAt
      ? new Date(user.subscriptionExpiresAt)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    setSubscriptionExpDate(curExp.toISOString().slice(0, 16));
  };

  const handleApplyBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockingUser) return;

    if (blockMode === 'temp_timeout') {
      let untilIso: string;
      if (tempDurationMinutes === -1 && customBlockedUntil) {
        untilIso = new Date(customBlockedUntil).toISOString();
      } else {
        untilIso = new Date(Date.now() + tempDurationMinutes * 60 * 1000).toISOString();
      }
      onSaveUser({
        ...blockingUser,
        status: 'blocked',
        lockReason: 'temp_timeout',
        blockedUntil: untilIso,
      });
    } else if (blockMode === 'subscription_expired') {
      const expIso = subscriptionExpDate
        ? new Date(subscriptionExpDate).toISOString()
        : new Date(Date.now() - 60000).toISOString();
      const isNowExpired = new Date(expIso).getTime() <= Date.now();
      onSaveUser({
        ...blockingUser,
        status: isNowExpired ? 'blocked' : 'active',
        lockReason: isNowExpired ? 'subscription_expired' : undefined,
        blockedUntil: null,
        subscriptionExpiresAt: expIso,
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
    const expTime = user.subscriptionExpiresAt ? new Date(user.subscriptionExpiresAt).getTime() : null;
    const needsExtension = expTime !== null && expTime <= Date.now();
    const newExp = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    onSaveUser({
      ...user,
      status: 'active',
      lockReason: undefined,
      blockedUntil: null,
      subscriptionExpiresAt: needsExtension ? newExp : user.subscriptionExpiresAt,
    });
  };

  // Open Direct User Access Modal (Superadmin)
  const handleOpenUserAccessModal = (user: AppUser) => {
    setAccessModalUser(user);
    const hasCustom = Array.isArray(user.customPermissions);
    setUseCustomMode(hasCustom);
    setUserCustomPerms(getEffectivePermissions(user, roles));
  };

  const handleSaveUserAccess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessModalUser) return;
    onSaveUser({
      ...accessModalUser,
      customPermissions: useCustomMode ? userCustomPerms : null,
    });
    setAccessModalUser(null);
  };

  const formatShortDate = (iso?: string | null) => {
    if (!iso) return 'Sin vencimiento';
    try {
      return new Date(iso).toLocaleString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Banner - Vibrant Blue / Red / Green / White */}
      <div className="bg-blue-700 text-white p-6 rounded-xl border border-blue-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-red-600 text-white border border-red-700 text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" />
                Control Superadmin & Seguridad RBAC
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Control de Accesos, Roles y Bloqueo de Usuarios
            </h1>
            <p className="text-xs text-blue-100 max-w-3xl">
              Limita estrictamente cada rol a sus módulos asignados, gestiona permisos individuales por usuario y configura bloqueos temporales o automáticos al terminar el tiempo de suscripción.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {canManageRoles && (
              <button
                onClick={handleOpenNewRole}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-white text-blue-700 rounded-md text-xs font-bold hover:bg-blue-50 transition-colors border border-white"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuevo Rol</span>
              </button>
            )}

            <button
              onClick={handleOpenNewUser}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white rounded-md text-xs font-bold hover:bg-emerald-700 transition-colors border border-emerald-700"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nuevo Usuario</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Subtabs */}
      <div className="flex border-b border-slate-200 bg-white px-4 rounded-t-xl overflow-x-auto">
        <button
          onClick={() => setActiveSubtab('users')}
          className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap ${
            activeSubtab === 'users'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-blue-700'
          }`}
        >
          <Users className="w-4 h-4" />
          Usuarios, Accesos y Bloqueos ({users.length})
        </button>

        {canManageRoles && (
          <>
            <button
              onClick={() => setActiveSubtab('roles')}
              className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap ${
                activeSubtab === 'roles'
                  ? 'border-red-600 text-red-600'
                  : 'border-transparent text-slate-500 hover:text-red-600'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Roles del Sistema ({roles.length})
            </button>

            <button
              onClick={() => setActiveSubtab('matrix')}
              className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap ${
                activeSubtab === 'matrix'
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-emerald-700'
              }`}
            >
              <Lock className="w-4 h-4" />
              Matriz de Permisos por Rol
            </button>
          </>
        )}
      </div>

      {/* Subtab 1: Users, Direct Access Control & Time-Limited / Subscription Locks */}
      {activeSubtab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-xs text-slate-600">
              Cambia roles al instante, personaliza permisos por usuario o aplica bloqueos por tiempo limitado y fin de suscripción.
            </p>
            <button
              onClick={handleOpenNewUser}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 text-white rounded-md text-xs font-bold hover:bg-blue-700 transition-colors shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Añadir Usuario</span>
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-blue-50/70 border-b border-blue-200 text-blue-900 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Usuario</th>
                    <th className="py-3 px-4">Rol Asignado</th>
                    <th className="py-3 px-4">Permisos Efectivos</th>
                    <th className="py-3 px-4">Estado / Bloqueo</th>
                    <th className="py-3 px-4">Fin de Suscripción</th>
                    <th className="py-3 px-4 text-right">Control Superadmin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const lockEval = evaluateUserLockStatus(u, globalSubscription);
                    const effPerms = getEffectivePermissions(u, roles);
                    const hasCustomPerms = Array.isArray(u.customPermissions);

                    return (
                      <tr key={u.id} className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={u.avatar}
                              alt={u.name}
                              className={`w-8 h-8 rounded-full object-cover border-2 ${
                                lockEval.isLocked ? 'border-red-500 grayscale' : 'border-emerald-500'
                              }`}
                            />
                            <div>
                              <div className="font-bold text-slate-900">{u.name}</div>
                              <div className="text-slate-500 text-[11px]">
                                {u.department} • {u.email}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <select
                            value={u.role}
                            disabled={u.role === 'owner' && !isSuperadmin}
                            onChange={(e) => {
                              onSaveUser({ ...u, role: e.target.value, customPermissions: null });
                            }}
                            className="text-xs font-bold px-2.5 py-1.5 bg-white border border-blue-300 rounded text-slate-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                          >
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                u.role === 'owner'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : hasCustomPerms
                                  ? 'bg-blue-600 text-white border-blue-700'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {u.role === 'owner'
                                ? 'Todos los CRUDs'
                                : `${effPerms.length} permisos${hasCustomPerms ? ' (Custom)' : ''}`}
                            </span>
                            {isSuperadmin && u.role !== 'owner' && (
                              <button
                                onClick={() => handleOpenUserAccessModal(u)}
                                className="text-[11px] font-bold text-blue-700 hover:text-blue-900 underline flex items-center gap-1"
                              >
                                <SlidersHorizontal className="w-3 h-3" />
                                Ajustar
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {lockEval.isLocked ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-red-600 text-white border border-red-700">
                                <Lock className="w-3 h-3" />
                                {lockEval.reason === 'temp_timeout'
                                  ? 'Bloqueo Temporal'
                                  : lockEval.reason === 'subscription_expired'
                                  ? 'Suscripción Terminada'
                                  : 'Bloqueado'}
                              </span>
                              {lockEval.until && lockEval.reason === 'temp_timeout' && (
                                <div className="text-[10px] text-red-600 font-semibold">
                                  Hasta: {formatShortDate(lockEval.until)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300">
                              <Check className="w-3 h-3" />
                              Activo
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-xs">
                          {u.role === 'owner' ? (
                            <span className="text-[11px] font-bold text-red-700">Ilimitado (Superadmin)</span>
                          ) : (
                            <span
                              className={`text-[11px] font-medium ${
                                u.subscriptionExpiresAt &&
                                new Date(u.subscriptionExpiresAt).getTime() <= Date.now()
                                  ? 'text-red-600 font-bold'
                                  : 'text-slate-600'
                              }`}
                            >
                              {formatShortDate(u.subscriptionExpiresAt)}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {u.role !== 'owner' && (
                              lockEval.isLocked ? (
                                <button
                                  onClick={() => handleUnblockUser(u)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors"
                                  title="Desbloquear usuario y reactivar acceso"
                                >
                                  <Unlock className="w-3 h-3" />
                                  <span>Desbloquear</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleOpenBlockModal(u)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-300 font-bold text-[11px] transition-colors"
                                  title="Bloquear por tiempo limitado o expiración de suscripción"
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>Bloquear / Expirar</span>
                                </button>
                              )
                            )}

                            <button
                              onClick={() => handleOpenEditUser(u)}
                              className="p-1.5 rounded text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-colors"
                              title="Editar Usuario"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {users.length > 1 && u.role !== 'owner' && (
                              <button
                                onClick={() => {
                                  if (confirm(`¿Eliminar al usuario ${u.name}?`)) {
                                    onDeleteUser(u.id);
                                  }
                                }}
                                className="p-1.5 rounded text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                                title="Eliminar Usuario"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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
        </div>
      )}

      {/* Subtab 2: Roles List & Overview */}
      {activeSubtab === 'roles' && canManageRoles && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((role) => {
            const usersWithRole = users.filter((u) => u.role === role.id);
            return (
              <div
                key={role.id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between hover:border-blue-300 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center border font-bold text-xs ${role.badgeBg} ${role.badgeText} ${role.badgeBorder}`}
                      >
                        {role.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{role.name}</h3>
                        <span className="text-[10px] text-slate-400 font-mono">ID: {role.id}</span>
                      </div>
                    </div>

                    {role.id === 'owner' ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-600 text-white">
                        Superadmin
                      </span>
                    ) : role.isSystem ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Sistema
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                        Personalizado
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 mt-3 leading-relaxed min-h-[36px]">
                    {role.description}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Permisos Asignados</span>
                      <span className="font-bold text-blue-700">
                        {role.permissions.length} de {ALL_PERMISSIONS.length}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Usuarios en este Rol</span>
                      <span className="font-bold text-emerald-700">
                        {usersWithRole.length} miembros
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={() => {
                      setSelectedRoleId(role.id);
                      setActiveSubtab('matrix');
                    }}
                    className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                  >
                    <span>Configurar Permisos</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditRole(role)}
                      className="p-1.5 rounded text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Editar Datos del Rol"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    {!role.isSystem && (
                      <button
                        onClick={() => {
                          if (confirm(`¿Eliminar el rol "${role.name}"?`)) {
                            onDeleteRole(role.id);
                          }
                        }}
                        className="p-1.5 rounded text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                        title="Eliminar Rol"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtab 3: Granular Permissions Matrix */}
      {activeSubtab === 'matrix' && canManageRoles && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-blue-800 mr-2 whitespace-nowrap">
                Editar Rol:
              </span>
              {roles.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedRoleId(r.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                    selectedRoleId === r.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  {r.name} ({r.permissions.length})
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-500 whitespace-nowrap hidden sm:block">
              Total: <strong className="text-blue-700">{selectedRole.permissions.length}</strong> permisos activos
            </div>
          </div>

          <div className="space-y-4">
            {categories.map((cat) => {
              const categoryPerms = ALL_PERMISSIONS.filter((p) => p.category === cat);
              const allChecked = categoryPerms.every((p) => selectedRole.permissions.includes(p.key));

              return (
                <div key={cat} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-blue-50/70 px-4 py-3 border-b border-blue-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs uppercase tracking-wider text-blue-900">
                        {cat}
                      </span>
                      <span className="text-[11px] text-blue-700 font-semibold">
                        ({categoryPerms.filter((p) => selectedRole.permissions.includes(p.key)).length} de {categoryPerms.length})
                      </span>
                    </div>

                    {selectedRole.id !== 'owner' && (
                      <button
                        onClick={() => handleToggleCategoryForRole(selectedRole.id, cat)}
                        className="text-xs font-bold text-blue-700 hover:text-blue-900"
                      >
                        {allChecked ? 'Desmarcar todos' : 'Marcar todos'}
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100">
                    {categoryPerms.map((perm) => {
                      const isGranted = selectedRole.permissions.includes(perm.key);
                      const isOwnerDisabled = selectedRole.id === 'owner';

                      return (
                        <div
                          key={perm.key}
                          onClick={() => {
                            if (!isOwnerDisabled) {
                              handleTogglePermission(selectedRole.id, perm.key);
                            }
                          }}
                          className={`p-3.5 flex items-start gap-3 transition-colors ${
                            isOwnerDisabled
                              ? 'cursor-not-allowed bg-red-50/20'
                              : 'cursor-pointer hover:bg-blue-50/30'
                          }`}
                        >
                          <div className="mt-0.5">
                            {isGranted ? (
                              <CheckSquare className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-300" />
                            )}
                          </div>

                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900">{perm.name}</span>
                              <code className="text-[10px] text-blue-700 font-mono bg-blue-50 px-1.5 py-0.2 rounded">
                                {perm.key}
                              </code>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                              {perm.description}
                            </p>
                          </div>

                          <div className="shrink-0">
                            {isGranted ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300">
                                <Check className="w-3 h-3" /> Permitido
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                                Restringido
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal: Block User (Temporary Timeout or Subscription Expiration) */}
      {blockingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-xl border border-red-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-red-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                <h3 className="text-sm font-bold">
                  Bloquear Acceso — {blockingUser.name}
                </h3>
              </div>
              <button onClick={() => setBlockingUser(null)} className="text-red-100 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApplyBlock} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setBlockMode('temp_timeout')}
                  className={`p-2.5 rounded-lg border text-left font-bold transition-colors ${
                    blockMode === 'temp_timeout'
                      ? 'bg-red-600 text-white border-red-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-red-50'
                  }`}
                >
                  <Clock className="w-4 h-4 mb-1" />
                  Tiempo Limitado
                </button>

                <button
                  type="button"
                  onClick={() => setBlockMode('subscription_expired')}
                  className={`p-2.5 rounded-lg border text-left font-bold transition-colors ${
                    blockMode === 'subscription_expired'
                      ? 'bg-red-600 text-white border-red-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-red-50'
                  }`}
                >
                  <CalendarOff className="w-4 h-4 mb-1" />
                  Por Suscripción
                </button>

                <button
                  type="button"
                  onClick={() => setBlockMode('manual')}
                  className={`p-2.5 rounded-lg border text-left font-bold transition-colors ${
                    blockMode === 'manual'
                      ? 'bg-red-600 text-white border-red-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-red-50'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 mb-1" />
                  Bloqueo Total
                </button>
              </div>

              {blockMode === 'temp_timeout' && (
                <div className="p-4 rounded-lg bg-red-50/50 border border-red-200 space-y-3">
                  <label className="block font-bold text-red-900">
                    Duración del Bloqueo Temporal
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { mins: 15, label: '15 Minutos' },
                      { mins: 60, label: '1 Hora' },
                      { mins: 1440, label: '24 Horas' },
                      { mins: 10080, label: '7 Días' },
                    ].map((opt) => (
                      <button
                        key={opt.mins}
                        type="button"
                        onClick={() => setTempDurationMinutes(opt.mins)}
                        className={`py-2 px-2 rounded border font-semibold text-[11px] ${
                          tempDurationMinutes === opt.mins
                            ? 'bg-red-600 text-white border-red-700'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="flex items-center gap-2 font-semibold text-slate-700 mt-2 mb-1">
                      <input
                        type="radio"
                        checked={tempDurationMinutes === -1}
                        onChange={() => setTempDurationMinutes(-1)}
                      />
                      <span>O elegir fecha y hora exacta de desbloqueo:</span>
                    </label>
                    <input
                      type="datetime-local"
                      value={customBlockedUntil}
                      onChange={(e) => {
                        setCustomBlockedUntil(e.target.value);
                        setTempDurationMinutes(-1);
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                </div>
              )}

              {blockMode === 'subscription_expired' && (
                <div className="p-4 rounded-lg bg-blue-50/60 border border-blue-200 space-y-3">
                  <label className="block font-bold text-blue-900">
                    Fecha y Hora de Término de Suscripción del Usuario
                  </label>
                  <p className="text-[11px] text-slate-600">
                    Cuando se alcance esta fecha y hora, el usuario será bloqueado automáticamente hasta renovar su suscripción.
                  </p>
                  <input
                    type="datetime-local"
                    value={subscriptionExpDate}
                    onChange={(e) => setSubscriptionExpDate(e.target.value)}
                    className="w-full px-3 py-2 border border-blue-300 rounded-md bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const past = new Date(Date.now() - 5 * 60 * 1000);
                      setSubscriptionExpDate(past.toISOString().slice(0, 16));
                    }}
                    className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-700 text-white font-bold text-[11px]"
                  >
                    Vencer Suscripción Inmediatamente
                  </button>
                </div>
              )}

              {blockMode === 'manual' && (
                <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs">
                  El usuario <strong>{blockingUser.name}</strong> perderá inmediatamente el acceso a todos los módulos hasta que el Superadmin lo desbloquee manualmente.
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBlockingUser(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-md font-bold"
                >
                  Aplicar Bloqueo / Expiración
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Direct Per-User Access Control (Superadmin) */}
      {accessModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-xl border border-blue-200 shadow-xl w-full max-w-xl overflow-hidden">
            <div className="px-5 py-4 bg-blue-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4" />
                <h3 className="text-sm font-bold">
                  Accesos Directos de {accessModalUser.name}
                </h3>
              </div>
              <button onClick={() => setAccessModalUser(null)} className="text-blue-100 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserAccess} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50 border border-blue-200">
                <div>
                  <div className="font-bold text-blue-900">Personalizar permisos solo para este usuario</div>
                  <div className="text-[11px] text-blue-700">
                    Si está desactivado, heredará exactamente los permisos del rol asignado.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={useCustomMode}
                  onChange={(e) => setUseCustomMode(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded"
                />
              </div>

              <div className={`space-y-2 ${!useCustomMode ? 'opacity-50 pointer-events-none' : ''}`}>
                {ALL_PERMISSIONS.map((perm) => {
                  const checked = userCustomPerms.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:bg-blue-50/40 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setUserCustomPerms((prev) =>
                              prev.includes(perm.key)
                                ? prev.filter((k) => k !== perm.key)
                                : [...prev, perm.key]
                            );
                          }}
                          className="w-4 h-4 text-emerald-600 rounded"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{perm.name}</div>
                          <div className="text-[11px] text-slate-500">{perm.category}</div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          checked ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {checked ? 'Permitido' : 'Bloqueado'}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAccessModalUser(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-bold"
                >
                  Guardar Accesos del Usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit or Create Role */}
      {editingRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-blue-700 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {isNewRole ? 'Crear Nuevo Rol' : `Editar Rol: ${editingRole.name}`}
              </h3>
              <button onClick={() => setEditingRole(null)} className="text-blue-100 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRoleSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Nombre del Rol</label>
                <input
                  type="text"
                  required
                  value={editingRole.name}
                  onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Descripción y Alcance</label>
                <textarea
                  rows={3}
                  value={editingRole.description}
                  onChange={(e) => setEditingRole({ ...editingRole, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRole(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-bold"
                >
                  Guardar Rol
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit or Create User */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-blue-700 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {isNewUser ? 'Añadir Nuevo Usuario' : `Editar Usuario: ${editingUser.name}`}
              </h3>
              <button onClick={() => setEditingUser(null)} className="text-blue-100 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Nombre Completo</label>
                <input
                  type="text"
                  required
                  value={editingUser.name}
                  onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  required
                  value={editingUser.email}
                  onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Departamento / Área</label>
                <input
                  type="text"
                  value={editingUser.department}
                  onChange={(e) => setEditingUser({ ...editingUser, department: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Rol de Acceso Asignado</label>
                <select
                  value={editingUser.role}
                  onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              {editingUser.role !== 'owner' && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Fecha Límite de Suscripción
                  </label>
                  <input
                    type="datetime-local"
                    value={
                      editingUser.subscriptionExpiresAt
                        ? new Date(editingUser.subscriptionExpiresAt).toISOString().slice(0, 16)
                        : ''
                    }
                    onChange={(e) =>
                      setEditingUser({
                        ...editingUser,
                        subscriptionExpiresAt: e.target.value
                          ? new Date(e.target.value).toISOString()
                          : null,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-bold"
                >
                  Guardar Usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
