import React from 'react';
import {
  FileText,
  LayoutDashboard,
  Layers,
  TableProperties,
  Database,
  Plus,
  UserCheck,
  ChevronDown,
  Sparkles,
  ShieldCheck,
  CreditCard,
  Lock,
} from 'lucide-react';
import { AppUser, RoleDefinition, SubscriptionState } from '../types';
import { evaluateUserLockStatus } from '../utils/accessControl';

interface NavbarProps {
  currentTab: 'admin' | 'builder' | 'submissions' | 'templates' | 'laravel' | 'roles' | 'subscription';
  onSelectTab: (tab: 'admin' | 'builder' | 'submissions' | 'templates' | 'laravel' | 'roles' | 'subscription') => void;
  currentUser: AppUser;
  availableUsers: AppUser[];
  roles: RoleDefinition[];
  globalSubscription?: SubscriptionState;
  onSwitchUser: (user: AppUser) => void;
  onNewForm: () => void;
  userPermissions: string[];
  activePlanName?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  currentUser,
  availableUsers = [],
  roles = [],
  globalSubscription,
  onSwitchUser,
  onNewForm,
  userPermissions = [],
  activePlanName,
}) => {
  const [userDropdownOpen, setUserDropdownOpen] = React.useState(false);

  const currentRole = (roles || []).find((r) => r.id === currentUser?.role) || {
    id: currentUser?.role || 'user',
    name: currentUser?.role || 'Usuario',
    description: 'Rol de usuario',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    badgeBorder: 'border-emerald-300',
    permissions: [],
  };

  const currentLock = evaluateUserLockStatus(currentUser, globalSubscription);

  const canCreateForm = (userPermissions || []).includes('forms.create');
  const canEditForm = (userPermissions || []).includes('forms.edit') || canCreateForm;
  const canViewSubmissions = (userPermissions || []).includes('submissions.view');
  const canViewTemplates = (userPermissions || []).includes('templates.view') || canCreateForm;
  const canManageRolesOrUsers =
    (userPermissions || []).includes('roles.manage') ||
    (userPermissions || []).includes('users.manage');
  const canViewDatabase = (userPermissions || []).includes('database.view');
  const canManageBilling = (userPermissions || []).includes('billing.manage');

  return (
    <header className="bg-white border-b-2 border-blue-600 sticky top-0 z-40 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        {/* Brand */}
        <div className="flex items-center gap-5">
          <div
            onClick={() => onSelectTab('admin')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white border border-blue-700 transition-colors">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-blue-900 text-base tracking-tight">FormCraft</span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white uppercase tracking-wider">
                  Pro
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden sm:block">
                Plataforma Empresarial de Formularios
              </p>
            </div>
          </div>

          {/* Navigation Links (Strictly filtered by userPermissions & lock status) */}
          {!currentLock.isLocked && (
            <nav className="hidden md:flex items-center gap-1">
              <button
                onClick={() => onSelectTab('admin')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                  currentTab === 'admin'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Formularios
              </button>

              {canEditForm && (
                <button
                  onClick={() => onSelectTab('builder')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                    currentTab === 'builder'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Constructor
                </button>
              )}

              {canViewSubmissions && (
                <button
                  onClick={() => onSelectTab('submissions')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                    currentTab === 'submissions'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <TableProperties className="w-3.5 h-3.5" />
                  Respuestas
                </button>
              )}

              {canViewTemplates && (
                <button
                  onClick={() => onSelectTab('templates')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                    currentTab === 'templates'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Plantillas
                </button>
              )}

              {canManageRolesOrUsers && (
                <button
                  onClick={() => onSelectTab('roles')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                    currentTab === 'roles'
                      ? 'bg-red-600 text-white'
                      : 'text-slate-700 hover:text-red-700 hover:bg-red-50'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Roles y Accesos
                </button>
              )}

              {canViewDatabase && (
                <button
                  onClick={() => onSelectTab('laravel')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                    currentTab === 'laravel'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  MySQL & Laravel 13
                </button>
              )}

              {canManageBilling && (
                <button
                  onClick={() => onSelectTab('subscription')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                    currentTab === 'subscription'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 hover:text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Suscripción</span>
                  {activePlanName && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded font-bold border ${
                        currentTab === 'subscription'
                          ? 'bg-emerald-700 text-white border-emerald-500'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {activePlanName}
                    </span>
                  )}
                </button>
              )}
            </nav>
          )}
        </div>

        {/* Right side: Role selector & New Form CTA */}
        <div className="flex items-center gap-3">
          {canCreateForm && !currentLock.isLocked && (
            <button
              onClick={onNewForm}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition-colors border border-emerald-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nuevo Formulario</span>
            </button>
          )}

          {/* Role & User Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border bg-white transition-colors text-left ${
                currentLock.isLocked
                  ? 'border-red-500 bg-red-50 hover:bg-red-100'
                  : 'border-blue-200 hover:bg-blue-50'
              }`}
            >
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-6 h-6 rounded-full object-cover border border-blue-200"
              />
              <div className="hidden lg:block">
                <div className="text-xs font-bold text-slate-900 leading-tight flex items-center gap-1">
                  <span>{currentUser.name}</span>
                  {currentLock.isLocked && <Lock className="w-3 h-3 text-red-600" />}
                </div>
                <div className="flex items-center gap-1 mt-0.5">
                  <span
                    className={`inline-block text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                      currentLock.isLocked
                        ? 'bg-red-600 text-white border-red-700'
                        : `${currentRole.badgeBg} ${currentRole.badgeText} ${currentRole.badgeBorder}`
                    }`}
                  >
                    {currentLock.isLocked ? 'BLOQUEADO' : currentRole.name.split(' ')[0]}
                  </span>
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-blue-600 ml-1" />
            </button>

            {/* Dropdown Menu */}
            {userDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setUserDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border-2 border-blue-200 py-2 z-50">
                  <div className="px-4 py-2 border-b border-blue-100 bg-blue-50/50">
                    <p className="text-[11px] font-bold text-blue-800 uppercase tracking-wider">
                      Control de Acceso (RBAC)
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Cambia de usuario para verificar roles, permisos y bloqueos.
                    </p>
                  </div>

                  <div className="py-1 max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {availableUsers.map((user) => {
                      const isSelected = user.id === currentUser.id;
                      const uRole = roles.find((r) => r.id === user.role) || {
                        name: user.role,
                        description: '',
                        badgeBg: 'bg-blue-50',
                        badgeText: 'text-blue-800',
                        badgeBorder: 'border-blue-200',
                      };
                      const uLock = evaluateUserLockStatus(user, globalSubscription);

                      return (
                        <button
                          key={user.id}
                          onClick={() => {
                            onSwitchUser(user);
                            setUserDropdownOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 flex items-start gap-3 hover:bg-blue-50 transition-colors ${
                            isSelected ? 'bg-blue-50/80' : ''
                          }`}
                        >
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="w-7 h-7 rounded-full object-cover border border-blue-200 mt-0.5"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {user.name}
                              </span>
                              {isSelected && (
                                <UserCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${uRole.badgeBg} ${uRole.badgeText} ${uRole.badgeBorder}`}
                              >
                                {uRole.name}
                              </span>
                              {uLock.isLocked ? (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded bg-red-600 text-white">
                                  <Lock className="w-2.5 h-2.5" />
                                  {uLock.reason === 'subscription_expired'
                                    ? 'Suscripción Vencida'
                                    : uLock.reason === 'temp_timeout'
                                    ? 'Bloqueo Temporal'
                                    : 'Bloqueado'}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Activo
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {user.department} • {user.email}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="px-4 py-2 border-t border-blue-100 bg-blue-50 text-[11px] text-blue-900 rounded-b-lg">
                    <span className="font-bold">Rol activo:</span> {currentRole.name}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
