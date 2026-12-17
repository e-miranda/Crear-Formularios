import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  Search,
  Filter,
  Printer,
  Eye,
  AlertCircle,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import { Form, FormSubmission } from '../types';
import { exportToExcel, exportToCSV, printSubmissionPDF } from '../utils/exportUtils';
import { SubmissionDetailModal } from './SubmissionDetailModal';
import { useI18n } from '../i18n/I18nContext';

interface SubmissionsViewProps {
  forms: Form[];
  submissions: FormSubmission[];
  selectedFormId: string;
  userPermissions: string[];
  onSelectFormId: (id: string) => void;
  onUpdateSubmissionStatus: (submissionId: string, status: FormSubmission['status']) => void;
}

export const SubmissionsView: React.FC<SubmissionsViewProps> = ({
  forms = [],
  submissions = [],
  selectedFormId,
  userPermissions = [],
  onSelectFormId,
  onUpdateSubmissionStatus,
}) => {
  const { tr, lang, locale } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'reviewed' | 'approved' | 'rejected'>('all');
  const [detailModalSubmission, setDetailModalSubmission] = useState<FormSubmission | null>(null);

  const canExportExcel = (userPermissions || []).includes('submissions.export_excel');
  const canExportPdf = (userPermissions || []).includes('submissions.export_pdf');
  const canChangeStatus = (userPermissions || []).includes('submissions.change_status');

  const currentForm = forms.find((f) => f.id === selectedFormId) || forms[0] || {
    id: 'empty',
    title: tr('Sin Formularios', 'No Forms'),
    description: '',
    status: 'draft',
    createdAt: '',
    updatedAt: '',
    creatorId: '',
    creatorName: '',
    submissionCount: 0,
    theme: {
      primaryColor: '#2563eb',
      backgroundColor: '#f8fafc',
      cardColor: '#ffffff',
      textColor: '#0f172a',
      borderRadius: 'md',
      fontFamily: 'sans',
      submitButtonText: tr('Enviar', 'Submit'),
      thankYouTitle: tr('Listo', 'Done'),
      thankYouMessage: '',
    },
    fields: [],
  };

  const formSubmissions = submissions.filter((s) => s.formId === currentForm.id);

  const filteredSubmissions = formSubmissions.filter((sub) => {
    if (statusFilter !== 'all' && sub.status !== statusFilter) return false;
    if (!searchQuery) return true;

    const query = searchQuery.toLowerCase();
    const dataMatches = Object.values(sub.data).some((val) =>
      String(val || '').toLowerCase().includes(query)
    );
    const idMatches = sub.id.toLowerCase().includes(query);
    return dataMatches || idMatches;
  });

  const handleExportExcel = () => {
    if (!canExportExcel) return;
    exportToExcel(currentForm, filteredSubmissions, lang);
  };

  const handleExportCSV = () => {
    if (!canExportExcel) return;
    exportToCSV(currentForm, filteredSubmissions, lang);
  };

  const displayFields = currentForm.fields.filter(
    (f) => f.type !== 'heading' && f.type !== 'divider'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border-2 border-blue-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 border border-blue-700">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">
              {tr('Control de Respuestas y Tablas', 'Submissions & Data Tables')}
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <select
                value={currentForm.id}
                onChange={(e) => onSelectFormId(e.target.value)}
                className="text-sm font-extrabold text-slate-900 bg-transparent border-b-2 border-dashed border-blue-300 pb-0.5 focus:outline-none cursor-pointer"
              >
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title} ({submissions.filter((s) => s.formId === f.id).length})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canExportExcel ? (
            <>
              <button
                onClick={handleExportExcel}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold transition-colors border border-emerald-700"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{tr('Exportar a Excel (.xlsx)', 'Export to Excel (.xlsx)')}</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-2 bg-white border border-blue-300 hover:bg-blue-50 text-blue-700 rounded-md text-xs font-bold transition-colors"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>{tr('Exportar CSV', 'Export CSV')}</span>
              </button>
            </>
          ) : (
            <span className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-md font-bold flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" /> {tr('Exportación Excel/CSV no autorizada para tu rol', 'Excel/CSV export not authorized for your role')}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-blue-200 border-t-4 border-t-blue-600">
          <span className="text-xs font-bold text-blue-800 uppercase tracking-wider block">
            {tr('Total Respuestas', 'Total Submissions')}
          </span>
          <span className="text-2xl font-extrabold text-slate-900 mt-1 block">
            {formSubmissions.length}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-red-200 border-t-4 border-t-red-600">
          <span className="text-xs font-bold text-red-800 uppercase tracking-wider block">
            {tr('Nuevas Sin Revisar', 'New Unreviewed')}
          </span>
          <span className="text-2xl font-extrabold text-red-700 mt-1 block">
            {formSubmissions.filter((s) => s.status === 'new').length}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 border-t-4 border-t-emerald-600">
          <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">
            {tr('Aprobadas', 'Approved')}
          </span>
          <span className="text-2xl font-extrabold text-emerald-700 mt-1 block">
            {formSubmissions.filter((s) => s.status === 'approved').length}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-blue-200 border-t-4 border-t-blue-500">
          <span className="text-xs font-bold text-blue-800 uppercase tracking-wider block">
            {tr('Último Registro', 'Latest Entry')}
          </span>
          <span className="text-xs font-bold text-slate-700 mt-2 block truncate">
            {formSubmissions[0]
              ? new Date(formSubmissions[0].createdAt).toLocaleDateString(locale, {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : tr('Sin registros', 'No records')}
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-blue-200">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-blue-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder={tr('Buscar por nombre, correo, respuesta...', 'Search by name, email, answer...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <span className="text-xs font-bold text-blue-800 mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" /> {tr('Filtro:', 'Filter:')}
          </span>
          {[
            { id: 'all', label: tr('Todos', 'All') },
            { id: 'new', label: tr('Nuevos', 'New') },
            { id: 'reviewed', label: tr('Revisados', 'Reviewed') },
            { id: 'approved', label: tr('Aprobados', 'Approved') },
            { id: 'rejected', label: tr('Rechazados', 'Rejected') },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setStatusFilter(item.id as 'all' | 'new' | 'reviewed' | 'approved' | 'rejected')}
              className={`px-2.5 py-1 text-xs font-bold rounded transition-colors whitespace-nowrap ${
                statusFilter === item.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-blue-50 text-blue-800 hover:bg-blue-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-blue-200 overflow-hidden">
        {filteredSubmissions.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-blue-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">{tr('No se encontraron respuestas', 'No submissions found')}</p>
            <p className="text-xs text-slate-500">
              {tr(
                'Prueba cambiando los filtros o usa la "Vista Previa" para enviar una respuesta de prueba.',
                'Try adjusting filters or use "Preview" to submit a test entry.'
              )}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-blue-50 border-b border-blue-200 text-blue-900 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 w-12">#</th>
                  <th className="py-3 px-4">{tr('Fecha', 'Date')}</th>
                  <th className="py-3 px-4">{tr('Estado', 'Status')}</th>
                  {displayFields.slice(0, 5).map((field) => (
                    <th key={field.id} className="py-3 px-4 min-w-[140px] truncate">
                      {field.label}
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right">{tr('Acciones', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubmissions.map((sub, idx) => (
                  <tr
                    key={sub.id}
                    className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                    onClick={() => setDetailModalSubmission(sub)}
                  >
                    <td className="py-3 px-4 font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700">
                      {new Date(sub.createdAt).toLocaleDateString(locale, {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td
                      className="py-3 px-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canChangeStatus ? (
                        <select
                          value={sub.status}
                          onChange={(e) =>
                            onUpdateSubmissionStatus(sub.id, e.target.value as FormSubmission['status'])
                          }
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border cursor-pointer ${
                            sub.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : sub.status === 'reviewed'
                              ? 'bg-blue-50 text-blue-700 border-blue-300'
                              : sub.status === 'rejected'
                              ? 'bg-red-50 text-red-700 border-red-300'
                              : 'bg-white text-blue-900 border-blue-300'
                          }`}
                        >
                          <option value="new">{tr('Nuevo', 'New')}</option>
                          <option value="reviewed">{tr('Revisado', 'Reviewed')}</option>
                          <option value="approved">{tr('Aprobado', 'Approved')}</option>
                          <option value="rejected">{tr('Rechazado', 'Rejected')}</option>
                        </select>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-slate-100 text-slate-700 border-slate-200">
                          {sub.status === 'new'
                            ? tr('NUEVO', 'NEW')
                            : sub.status === 'reviewed'
                            ? tr('REVISADO', 'REVIEWED')
                            : sub.status === 'approved'
                            ? tr('APROBADO', 'APPROVED')
                            : tr('RECHAZADO', 'REJECTED')}
                        </span>
                      )}
                    </td>

                    {displayFields.slice(0, 5).map((field) => {
                      const val = sub.data[field.id];
                      let displayTxt = '-';
                      if (val !== undefined && val !== null) {
                        if (typeof val === 'boolean') displayTxt = val ? tr('Sí', 'Yes') : 'No';
                        else if (field.type === 'select' || field.type === 'radio') {
                          const opt = field.options?.find((o) => o.value === val);
                          displayTxt = opt ? opt.label : String(val);
                        } else if (field.type === 'signature') {
                          displayTxt = tr('[Firma Digital]', '[Digital Signature]');
                        } else {
                          displayTxt = String(val);
                        }
                      }

                      return (
                        <td key={field.id} className="py-3 px-4 text-slate-700 font-medium truncate max-w-[200px]">
                          {displayTxt}
                        </td>
                      );
                    })}

                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setDetailModalSubmission(sub)}
                          className="p-1 rounded text-blue-600 hover:text-blue-900 hover:bg-blue-50 transition-colors"
                          title={tr('Ver Detalle', 'View Details')}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canExportPdf && (
                          <button
                            onClick={() => printSubmissionPDF(currentForm, sub, lang)}
                            className="p-1 rounded text-red-600 hover:text-red-800 hover:bg-red-50 transition-colors"
                            title={tr('Imprimir / Exportar a PDF', 'Print / Export to PDF')}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SubmissionDetailModal
        form={currentForm}
        submission={detailModalSubmission}
        isOpen={Boolean(detailModalSubmission)}
        onClose={() => setDetailModalSubmission(null)}
        onStatusChange={canChangeStatus ? onUpdateSubmissionStatus : undefined}
      />
    </div>
  );
};
