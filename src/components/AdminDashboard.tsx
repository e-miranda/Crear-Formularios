import React, { useState, useEffect } from 'react';
import {
  Plus,
  FileText,
  Users,
  CheckCircle2,
  TrendingUp,
  Edit3,
  Eye,
  Share2,
  Copy,
  Trash2,
  TableProperties,
  Search,
  Sparkles,
  ShieldCheck,
  Shield,
  CreditCard,
  Lock,
  Database,
  Download,
} from 'lucide-react';
import { Form, FormSubmission, AppUser, RoleDefinition } from '../types';
import { FormPreviewModal } from './FormPreviewModal';
import { ShareEmbedModal } from './ShareEmbedModal';
import { UserAvatar } from './UserAvatar';
import { useI18n } from '../i18n/I18nContext';

interface AdminDashboardProps {
  forms: Form[];
  submissions: FormSubmission[];
  users: AppUser[];
  currentUser: AppUser;
  roles: RoleDefinition[];
  userPermissions: string[];
  activePlanName?: string;
  initialSubtab?: 'forms' | 'users' | 'templates';
  onEditForm: (formId: string) => void;
  onViewSubmissions: (formId: string) => void;
  onNewForm: () => void;
  onDuplicateForm: (form: Form) => void;
  onDeleteForm: (formId: string) => void;
  onSelectTemplate: (templateType: string) => void;
  onNewSubmission: (submission: FormSubmission) => void;
  onOpenRolesTab: () => void;
  onOpenSubscriptionTab?: () => void;
  onDownloadPostgres?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  forms = [],
  submissions = [],
  users = [],
  currentUser,
  roles = [],
  userPermissions = [],
  activePlanName = 'Professional',
  initialSubtab = 'forms',
  onEditForm,
  onViewSubmissions,
  onNewForm,
  onDuplicateForm,
  onDeleteForm,
  onSelectTemplate,
  onNewSubmission,
  onOpenRolesTab,
  onOpenSubscriptionTab,
  onDownloadPostgres,
}) => {
  const { tr, locale, getRoleName, getRoleDescription } = useI18n();

  const canCreate = (userPermissions || []).includes('forms.create');
  const canEdit = (userPermissions || []).includes('forms.edit');
  const canDelete = (userPermissions || []).includes('forms.delete');
  const canViewSubmissions = (userPermissions || []).includes('submissions.view');
  const canManageRolesOrUsers =
    (userPermissions || []).includes('roles.manage') ||
    (userPermissions || []).includes('users.manage');
  const canViewTemplates = (userPermissions || []).includes('templates.view') || canCreate;
  const canManageBilling = (userPermissions || []).includes('billing.manage');
  const canDownloadDatabase = (userPermissions || []).includes('database.view');

  const isBasicRespondentOnly =
    !canCreate && !canEdit && !canDelete && !canViewSubmissions && !canManageRolesOrUsers;

  const [activeTab, setActiveTab] = useState<'forms' | 'users' | 'templates'>(initialSubtab);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'draft' | 'archived'>('all');

  useEffect(() => {
    setActiveTab(initialSubtab);
  }, [initialSubtab]);

  useEffect(() => {
    if (activeTab === 'users' && !canManageRolesOrUsers) {
      setActiveTab('forms');
    }
    if (activeTab === 'templates' && !canViewTemplates) {
      setActiveTab('forms');
    }
  }, [activeTab, canManageRolesOrUsers, canViewTemplates]);

  const [previewingForm, setPreviewingForm] = useState<Form | null>(null);
  const [sharingForm, setSharingForm] = useState<Form | null>(null);

  const visibleForms = isBasicRespondentOnly
    ? forms.filter((f) => f.status === 'active')
    : forms;

  const totalSubmissions = submissions.length;
  const activeFormsCount = forms.filter((f) => f.status === 'active').length;

  const filteredForms = visibleForms.filter((f) => {
    if (!isBasicRespondentOnly && statusFilter !== 'all' && f.status !== statusFilter) return false;
    if (!searchQuery) return true;
    return (
      f.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.description.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Executive Header Banner */}
      <div className="bg-blue-700 text-white rounded-xl p-6 sm:p-7 border-2 border-blue-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-blue-800 border border-blue-500 text-xs text-white font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span>{tr('Plataforma Corporativa de Formularios y Respuestas', 'Enterprise Forms & Responses Platform')}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              {isBasicRespondentOnly
                ? tr('Portal de Formularios Disponibles', 'Available Forms Portal')
                : tr('Panel de Administración y Control', 'Administration & Control Panel')}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              {tr('Bienvenido', 'Welcome')}, <strong className="text-white">{currentUser.name}</strong> ({currentUser.department}).{' '}
              {isBasicRespondentOnly
                ? tr(
                    'Tienes acceso restringido exclusivamente a visualizar y responder formularios activos asignados a tu rol.',
                    'Your access is restricted strictly to viewing and submitting active forms assigned to your role.'
                  )
                : tr(
                    'Administra formularios dinámicos, supervisa respuestas en tiempo real, exporta automáticamente a Excel (.xlsx), PDF y PostgreSQL (.sql).',
                    'Manage dynamic forms, monitor submissions in real time, and export automatically to Excel (.xlsx), PDF, and PostgreSQL (.sql).'
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canCreate && (
              <button
                onClick={onNewForm}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white hover:bg-emerald-500 rounded-md text-xs font-bold transition-colors border border-emerald-400"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr('Nuevo Formulario', 'New Form')}</span>
              </button>
            )}

            {canManageRolesOrUsers && (
              <button
                onClick={onOpenRolesTab}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-red-600 text-white hover:bg-red-500 rounded-md text-xs font-bold transition-colors border border-red-400"
              >
                <Shield className="w-3.5 h-3.5 text-white" />
                <span>{tr('Roles y Bloqueos', 'Roles & Locks')}</span>
              </button>
            )}

            {canManageBilling && onOpenSubscriptionTab && (
              <button
                onClick={onOpenSubscriptionTab}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-white text-blue-800 hover:bg-blue-50 rounded-md text-xs font-bold transition-colors border border-white"
              >
                <CreditCard className="w-3.5 h-3.5 text-blue-700" />
                <span>{tr('Plan', 'Plan')}: {activePlanName}</span>
              </button>
            )}

            {canDownloadDatabase && onDownloadPostgres && (
              <button
                onClick={onDownloadPostgres}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-900 text-white hover:bg-blue-950 rounded-md text-xs font-bold transition-colors border border-blue-400"
              >
                <Database className="w-3.5 h-3.5 text-emerald-300" />
                <Download className="w-3.5 h-3.5" />
                <span>{tr('Descargar PostgreSQL (.sql)', 'Download PostgreSQL (.sql)')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-blue-200 border-t-4 border-t-blue-600">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">
              {isBasicRespondentOnly ? tr('Formularios Activos', 'Active Forms') : tr('Formularios Creados', 'Created Forms')}
            </span>
            <div className="w-7 h-7 rounded bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {visibleForms.length}
          </div>
          <span className="text-xs text-blue-700 font-semibold mt-1 block">
            {activeFormsCount} {tr('activos en línea', 'active online')}
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-emerald-200 border-t-4 border-t-emerald-600">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
              {tr('Respuestas Recibidas', 'Submissions Received')}
            </span>
            <div className="w-7 h-7 rounded bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {canViewSubmissions ? totalSubmissions : '—'}
          </div>
          <span className="text-xs text-emerald-700 font-semibold mt-1 block">
            {canViewSubmissions ? tr('+14% vs. mes anterior', '+14% vs. last month') : tr('Acceso restringido por rol', 'Restricted by role')}
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-blue-200 border-t-4 border-t-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">
              {tr('Permisos Asignados', 'Assigned Permissions')}
            </span>
            <div className="w-7 h-7 rounded bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {userPermissions.length}
          </div>
          <span className="text-xs text-slate-600 mt-1 block">
            {tr('Capacidades habilitadas', 'Enabled capabilities')}
          </span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-red-200 border-t-4 border-t-red-600">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-red-800 uppercase tracking-wider">
              {tr('Miembros & Roles', 'Members & Roles')}
            </span>
            <div className="w-7 h-7 rounded bg-red-50 text-red-600 flex items-center justify-center border border-red-200">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {canManageRolesOrUsers ? users.length : '1'}
          </div>
          <span className="text-xs text-red-700 font-semibold mt-1 block">
            {canManageRolesOrUsers ? `${roles.length} ${tr('roles configurados', 'configured roles')}` : tr('Solo perfil propio', 'Own profile only')}
          </span>
        </div>
      </div>

      {/* Navigation Subtabs */}
      <div className="flex border-b border-blue-200 bg-white rounded-t-xl px-4 pt-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab('forms')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'forms'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-blue-700'
          }`}
        >
          <FileText className="w-4 h-4" />
          {tr('Formularios', 'Forms')} ({visibleForms.length})
        </button>

        {canManageRolesOrUsers && (
          <button
            onClick={() => setActiveTab('users')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'users'
                ? 'border-red-600 text-red-700'
                : 'border-transparent text-slate-500 hover:text-red-700'
            }`}
          >
            <Users className="w-4 h-4" />
            {tr('Equipo y Roles', 'Team & Roles')} ({users.length})
          </button>
        )}

        {canViewTemplates && (
          <button
            onClick={() => setActiveTab('templates')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'templates'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-emerald-700'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {tr('Plantillas Predefinidas', 'Predefined Templates')}
          </button>
        )}
      </div>

      {/* Tab: Forms List */}
      {activeTab === 'forms' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-blue-500 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder={tr('Buscar formularios por título o descripción...', 'Search forms by title or description...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              {!isBasicRespondentOnly && (
                <div className="flex items-center gap-1 bg-white p-1 rounded-md border border-blue-200">
                  {(['all', 'active', 'draft', 'archived'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors capitalize ${
                        statusFilter === st
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 hover:bg-blue-50'
                      }`}
                    >
                      {st === 'all'
                        ? tr('Todos', 'All')
                        : st === 'active'
                        ? tr('Activos', 'Active')
                        : st === 'draft'
                        ? tr('Borrador', 'Draft')
                        : tr('Archivado', 'Archived')}
                    </button>
                  ))}
                </div>
              )}

              {canCreate && (
                <button
                  onClick={onNewForm}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition-colors border border-emerald-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr('Crear Formulario', 'Create Form')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-blue-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-blue-50 border-b border-blue-200 text-blue-900 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-5">{tr('Título del Formulario', 'Form Title')}</th>
                    <th className="py-3 px-4">{tr('Estado', 'Status')}</th>
                    <th className="py-3 px-4">{tr('Campos', 'Fields')}</th>
                    {canViewSubmissions && <th className="py-3 px-4">{tr('Envíos', 'Submissions')}</th>}
                    <th className="py-3 px-4">{tr('Creador', 'Creator')}</th>
                    <th className="py-3 px-4">{tr('Última Actualización', 'Last Updated')}</th>
                    <th className="py-3 px-5 text-right">{tr('Acciones', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredForms.map((form) => {
                    const formSubCount = submissions.filter((s) => s.formId === form.id).length;

                    return (
                      <tr key={form.id} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-xs">{form.title}</span>
                            {form.subscriptionConfig?.enabled && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[10px] font-bold">
                                <CreditCard className="w-2.5 h-2.5" />
                                ${form.subscriptionConfig.priceUsd} USD
                              </span>
                            )}
                          </div>
                          <p className="text-slate-500 text-[11px] mt-0.5 line-clamp-1 max-w-sm">
                            {form.description}
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${
                              form.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                : form.status === 'draft'
                                ? 'bg-blue-50 text-blue-700 border-blue-300'
                                : 'bg-red-50 text-red-700 border-red-300'
                            }`}
                          >
                            {form.status === 'active'
                              ? tr('ACTIVO', 'ACTIVE')
                              : form.status === 'draft'
                              ? tr('BORRADOR', 'DRAFT')
                              : tr('ARCHIVADO', 'ARCHIVED')}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 font-semibold text-slate-700">
                          {form.fields.length} {tr('campos', 'fields')}
                        </td>

                        {canViewSubmissions && (
                          <td className="py-3.5 px-4">
                            <button
                              onClick={() => onViewSubmissions(form.id)}
                              className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900 hover:underline"
                            >
                              <TableProperties className="w-3.5 h-3.5" />
                              <span>{formSubCount} {tr('respuestas', 'submissions')}</span>
                            </button>
                          </td>
                        )}

                        <td className="py-3.5 px-4 text-slate-600 font-medium">
                          {form.creatorName}
                        </td>

                        <td className="py-3.5 px-4 text-slate-500">
                          {new Date(form.updatedAt).toLocaleDateString(locale, {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>

                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setPreviewingForm(form)}
                              className={`px-2 py-1 rounded text-xs font-bold transition-colors inline-flex items-center gap-1 ${
                                isBasicRespondentOnly
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'text-blue-600 hover:text-blue-800 hover:bg-blue-50'
                              }`}
                              title={tr('Probar o Responder Formulario', 'Preview or Submit Form')}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {isBasicRespondentOnly && <span>{tr('Responder', 'Respond')}</span>}
                            </button>

                            {canEdit && (
                              <button
                                onClick={() => onEditForm(form.id)}
                                className="p-1.5 rounded text-blue-600 hover:text-blue-900 hover:bg-blue-50 transition-colors"
                                title={tr('Editar en Constructor', 'Edit in Builder')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {!isBasicRespondentOnly && (
                              <button
                                onClick={() => setSharingForm(form)}
                                className="p-1.5 rounded text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 transition-colors"
                                title={tr('Compartir enlace o código de inserción', 'Share link or embed code')}
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {canCreate && (
                              <button
                                onClick={() => onDuplicateForm(form)}
                                className="p-1.5 rounded text-slate-600 hover:text-blue-800 hover:bg-blue-50 transition-colors"
                                title={tr('Duplicar / Clonar', 'Duplicate / Clone')}
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {canDelete && (
                              <button
                                onClick={() => onDeleteForm(form.id)}
                                className="p-1.5 rounded text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                                title={tr('Eliminar Formulario', 'Delete Form')}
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

      {/* Tab: Users and Roles Overview */}
      {activeTab === 'users' && canManageRolesOrUsers && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-blue-900 text-sm">
                {tr('Estructura de Roles, Accesos y Bloqueos', 'Roles, Access & Locks Structure')}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {tr(
                  'Los perfiles determinan exactamente qué CRUDs y acciones puede ejecutar cada usuario.',
                  'Profiles strictly define which CRUD operations and actions each user can perform.'
                )}
              </p>
            </div>

            <button
              onClick={onOpenRolesTab}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600 text-white rounded-md text-xs font-bold hover:bg-red-700 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{tr('Administrar Roles y Bloqueos', 'Manage Roles & Locks')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {users.map((user) => {
              const uRole = roles.find((r) => r.id === user.role) || {
                id: user.role,
                name: user.role,
                description: '',
                badgeBg: 'bg-blue-50',
                badgeText: 'text-blue-800',
                badgeBorder: 'border-blue-200',
                permissions: [],
              };
              const isBlocked = user.status !== 'active';

              return (
                <div
                  key={user.id}
                  className={`bg-white p-4 rounded-xl border flex flex-col justify-between ${
                    isBlocked ? 'border-red-300 bg-red-50/20' : 'border-blue-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <UserAvatar
                      name={user.name}
                      roleId={user.role}
                      isLocked={isBlocked}
                      size="lg"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-bold text-slate-900 text-xs truncate">{user.name}</h4>
                        {isBlocked && <Lock className="w-3 h-3 text-red-600 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{user.department}</p>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {tr('Rol Asignado', 'Assigned Role')}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${uRole.badgeBg} ${uRole.badgeText} ${uRole.badgeBorder}`}
                      >
                        {getRoleName(uRole)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                      {getRoleDescription(uRole)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: Templates Gallery */}
      {activeTab === 'templates' && canViewTemplates && (
        <div className="space-y-4">
          <div>
            <h3 className="font-bold text-blue-900 text-sm">{tr('Plantillas Preconstruidas', 'Prebuilt Templates')}</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {tr(
                'Selecciona una plantilla lista para implementar con esquemas normalizados.',
                'Select a ready-to-deploy template backed by normalized schemas.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                id: 'tpl-customer-feedback',
                title: tr('Encuesta de Satisfacción de Clientes', 'Customer Satisfaction Survey'),
                desc: tr(
                  'Mide el Net Promoter Score (NPS), calidad del servicio y comentarios de mejora continua.',
                  'Measure Net Promoter Score (NPS), service quality, and continuous improvement feedback.'
                ),
                fieldsCount: 8,
              },
              {
                id: 'tpl-job-application',
                title: tr('Postulación de Empleo con CV y Firma', 'Job Application with Resume & Signature'),
                desc: tr(
                  'Recibe currículums en PDF, datos personales, cargo al que postula y firma digital de conformidad.',
                  'Collect PDF resumes, personal details, applied position, and a consent digital signature.'
                ),
                fieldsCount: 9,
              },
              {
                id: 'tpl-event-registration',
                title: tr('Registro a Conferencia de Tecnología', 'Tech Conference Registration'),
                desc: tr(
                  'Inscripción de asistentes con selección de talleres, tipo de pase y requerimientos dietéticos.',
                  'Attendee registration with workshop choices, pass tier, and dietary requirements.'
                ),
                fieldsCount: 7,
              },
              {
                id: 'tpl-technical-support',
                title: tr('Solicitud de Soporte Técnico y Tickets', 'Technical Support & Ticket Request'),
                desc: tr(
                  'Reporte ágil de fallas con nivel de criticidad, captura de módulos afectados y descripción.',
                  'Fast issue reporting with severity level, affected modules, and detailed description.'
                ),
                fieldsCount: 5,
              },
              {
                id: 'tpl-lead-contact',
                title: tr('Formulario de Contacto Comercial B2B', 'B2B Sales Contact Form'),
                desc: tr(
                  'Generación de prospectos calificados, presupuesto estimado y canal preferido de reunión.',
                  'Qualified lead capture, estimated budget, and preferred meeting channel.'
                ),
                fieldsCount: 6,
              },
              {
                id: 'tpl-event-feedback',
                title: tr('Evaluación Posterior al Evento', 'Post-Event Evaluation'),
                desc: tr(
                  'Valoración de ponentes, logística y sugerencias para futuras ediciones de webinars o talleres.',
                  'Speaker ratings, logistics feedback, and suggestions for upcoming webinars or workshops.'
                ),
                fieldsCount: 6,
              },
            ].map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white rounded-xl border border-blue-200 border-t-4 border-t-emerald-600 p-5 flex flex-col justify-between hover:border-blue-400 transition-colors"
              >
                <div>
                  <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block mb-1">
                    {tpl.fieldsCount} {tr('Campos incluidos', 'Fields included')}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm mb-1.5">{tpl.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{tpl.desc}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end">
                  {canCreate ? (
                    <button
                      onClick={() => onSelectTemplate(tpl.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> {tr('Usar Plantilla', 'Use Template')}
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-400">
                      {tr('Solo lectura (requiere forms.create)', 'Read-only (requires forms.create)')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {previewingForm && (
        <FormPreviewModal
          form={previewingForm}
          isOpen={Boolean(previewingForm)}
          onClose={() => setPreviewingForm(null)}
          onSubmitSuccess={(sub) => {
            onNewSubmission(sub);
          }}
        />
      )}

      {sharingForm && (
        <ShareEmbedModal
          form={sharingForm}
          isOpen={Boolean(sharingForm)}
          onClose={() => setSharingForm(null)}
          onOpenPreview={() => {
            const f = sharingForm;
            setSharingForm(null);
            setPreviewingForm(f);
          }}
        />
      )}
    </div>
  );
};
