import React from 'react';
import {
  FileText,
  LayoutDashboard,
  Layers,
  TableProperties,
  Database,
  Download,
  Plus,
  ChevronDown,
  Sparkles,
  ShieldCheck,
  CreditCard,
  Lock,
  User,
  LogOut,
} from 'lucide-react';
import { AppUser, RoleDefinition, SubscriptionState } from '../types';
import { UserAvatar } from './UserAvatar';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useI18n } from '../i18n/I18nContext';

export type NavbarTab =
  | 'admin'
  | 'builder'
  | 'submissions'
  | 'templates'
  | 'roles'
  | 'subscription'
  | 'profile';

interface NavbarProps {
  currentTab: NavbarTab;
  onSelectTab: (tab: NavbarTab) => void;
  currentUser: AppUser;
  roles: RoleDefinition[];
  globalSubscription?: SubscriptionState;
  onNewForm: () => void;
  onDownloadPostgres: () => void;
  onLogout: () => void;
  userPermissions: string[];
  activePlanName?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  currentUser,
  roles = [],
  globalSubscription,
  onNewForm,
  onDownloadPostgres,
  onLogout,
  userPermissions = [],
  activePlanName = 'Professional',
}) => {
  const [userDropdownOpen, setUserDropdownOpen] = React.useState(false);
  const { tr, getRoleName, getLockInfo } = useI18n();

  const currentRole = (roles || []).find((r) => r.id === currentUser?.role) || {
    id: currentUser?.role || 'user',
    name: currentUser?.role || tr('Usuario', 'User'),
    description: tr('Rol de usuario', 'User role'),
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    badgeBorder: 'border-emerald-300',
    permissions: [],
  };

  const translatedRoleName = getRoleName(currentRole);
  const currentLock = getLockInfo(currentUser, globalSubscription);

  const canCreateForm = (userPermissions || []).includes('forms.create');
  const canEditForm = (userPermissions || []).includes('forms.edit') || canCreateForm;
  const canViewSubmissions = (userPermissions || []).includes('submissions.view');
  const canViewTemplates = (userPermissions || []).includes('templates.view') || canCreateForm;
  const canManageRolesOrUsers =
    (userPermissions || []).includes('roles.manage') ||
    (userPermissions || []).includes('users.manage');
  const canDownloadDatabase = (userPermissions || []).includes('database.view');
  const canManageBilling = (userPermissions || []).includes('billing.manage');

  return (
    <header className="bg-white border-b-2 border-blue-600 sticky top-0 z-40 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16 gap-2">
        {/* Brand */}
        <div className="flex items-center gap-4 min-w-0">
          <div
            onClick={() => onSelectTab('admin')}
            className="flex items-center gap-2.5 cursor-pointer shrink-0"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white border border-blue-700 transition-colors">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-blue-900 text-base tracking-tight">FormCraft</span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white uppercase tracking-wider">
                  Pro
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden xl:block">
                {tr('Plataforma Empresarial de Formularios', 'Enterprise Forms Platform')}
              </p>
            </div>
          </div>

          {/* Navigation Links (Strictly filtered by userPermissions & lock status) */}
          {!currentLock.isLocked && (
            <nav className="hidden md:flex items-center gap-1 overflow-x-auto">
              <button
                onClick={() => onSelectTab('admin')}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  currentTab === 'admin'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                {tr('Formularios', 'Forms')}
              </button>

              {canEditForm && (
                <button
                  onClick={() => onSelectTab('builder')}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    currentTab === 'builder'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  {tr('Constructor', 'Builder')}
                </button>
              )}

              {canViewSubmissions && (
                <button
                  onClick={() => onSelectTab('submissions')}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    currentTab === 'submissions'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <TableProperties className="w-3.5 h-3.5" />
                  {tr('Respuestas', 'Submissions')}
                </button>
              )}

              {canViewTemplates && (
                <button
                  onClick={() => onSelectTab('templates')}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    currentTab === 'templates'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {tr('Plantillas', 'Templates')}
                </button>
              )}

              {canManageRolesOrUsers && (
                <button
                  onClick={() => onSelectTab('roles')}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    currentTab === 'roles'
                      ? 'bg-red-600 text-white'
                      : 'text-slate-700 hover:text-red-700 hover:bg-red-50'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {tr('Roles y Accesos', 'Roles & Access')}
                </button>
              )}

              {canManageBilling && (
                <button
                  onClick={() => onSelectTab('subscription')}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    currentTab === 'subscription'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 hover:text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{tr('Suscripción', 'Billing')}</span>
                </button>
              )}

              <button
                onClick={() => onSelectTab('profile')}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  currentTab === 'profile'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>{tr('Mi Perfil', 'My Profile')}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded font-bold border ${
                    currentTab === 'profile'
                      ? 'bg-blue-700 text-white border-blue-400'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {activePlanName}
                </span>
              </button>
            </nav>
          )}
        </div>

        {/* Right side: Language Switcher, PostgreSQL Download, New Form CTA, User Menu & Logout */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher variant="compact" />

          {canDownloadDatabase && !currentLock.isLocked && (
            <button
              onClick={onDownloadPostgres}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold transition-colors border border-blue-700"
              title={tr(
                'Descargar script y respaldo completo en PostgreSQL (.sql)',
                'Download full PostgreSQL schema and backup script (.sql)'
              )}
            >
              <Database className="w-3.5 h-3.5" />
              <Download className="w-3 h-3" />
              <span className="hidden lg:inline">PostgreSQL</span>
            </button>
          )}

          {canCreateForm && !currentLock.isLocked && (
            <button
              onClick={onNewForm}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition-colors border border-emerald-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{tr('Nuevo Formulario', 'New Form')}</span>
            </button>
          )}

          {/* Profile & Account Menu Dropdown */}
          <div className="relative">
            <button
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border bg-white transition-colors text-left ${
                currentLock.isLocked
                  ? 'border-red-500 bg-red-50 hover:bg-red-100'
                  : 'border-blue-200 hover:bg-blue-50'
              }`}
            >
              <UserAvatar
                name={currentUser.name}
                roleId={currentUser.role}
                isLocked={currentLock.isLocked}
                size="sm"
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
                    {currentLock.isLocked
                      ? tr('BLOQUEADO', 'LOCKED')
                      : translatedRoleName.split(' ')[0]}
                  </span>
                  <span className="inline-block text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {activePlanName}
                  </span>
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-blue-600 ml-0.5" />
            </button>

            {/* Dropdown Menu */}
            {userDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setUserDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-lg border-2 border-blue-200 overflow-hidden z-50">
                  <div className="px-4 py-3 bg-blue-50 border-b border-blue-100">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        name={currentUser.name}
                        roleId={currentUser.role}
                        isLocked={currentLock.isLocked}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {currentUser.name}
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          {currentUser.email}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${currentRole.badgeBg} ${currentRole.badgeText} ${currentRole.badgeBorder}`}
                      >
                        {translatedRoleName}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                        {tr('Plan', 'Plan')}: {activePlanName}
                      </span>
                    </div>
                  </div>

                  <div className="p-2 space-y-1">
                    {!currentLock.isLocked && (
                      <button
                        onClick={() => {
                          onSelectTab('profile');
                          setUserDropdownOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-blue-900 hover:bg-blue-50 flex items-center gap-2 transition-colors"
                      >
                        <User className="w-4 h-4 text-blue-600" />
                        <div>
                          <div>{tr('Ver Perfil y Suscripción', 'View Profile & Subscription')}</div>
                          <div className="text-[10px] font-normal text-slate-500">
                            {tr(
                              'Tipo de plan, vigencia, permisos y contraseña',
                              'Plan type, validity, permissions, and password'
                            )}
                          </div>
                        </div>
                      </button>
                    )}

                    {canDownloadDatabase && !currentLock.isLocked && (
                      <button
                        onClick={() => {
                          onDownloadPostgres();
                          setUserDropdownOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-blue-900 hover:bg-blue-50 flex items-center gap-2 transition-colors"
                      >
                        <Database className="w-4 h-4 text-blue-600" />
                        <div>
                          <div>{tr('Descargar BD PostgreSQL (.sql)', 'Download PostgreSQL DB (.sql)')}</div>
                          <div className="text-[10px] font-normal text-slate-500">
                            {tr('Esquema completo + datos actuales', 'Full schema + current data')}
                          </div>
                        </div>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onLogout();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-red-700 hover:bg-red-50 flex items-center gap-2 transition-colors border-t border-slate-100 mt-1 pt-2.5"
                    >
                      <LogOut className="w-4 h-4 text-red-600" />
                      <span>{tr('Cerrar Sesión (Salir)', 'Sign Out')}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Direct Logout Button */}
          <button
            onClick={onLogout}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-md text-xs font-bold transition-colors border border-red-700"
            title={tr('Cerrar sesión y salir', 'Sign out and exit')}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tr('Salir', 'Logout')}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
