import React from 'react';
import { X, Printer, CheckCircle2, Clock } from 'lucide-react';
import { Form, FormSubmission } from '../types';
import { printSubmissionPDF } from '../utils/exportUtils';
import { useI18n } from '../i18n/I18nContext';

interface SubmissionDetailModalProps {
  form: Form;
  submission: FormSubmission | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusChange?: (id: string, status: FormSubmission['status']) => void;
}

export const SubmissionDetailModal: React.FC<SubmissionDetailModalProps> = ({
  form,
  submission,
  isOpen,
  onClose,
  onStatusChange,
}) => {
  const { tr, lang, locale } = useI18n();
  if (!isOpen || !submission) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-2xl overflow-hidden my-8">
        <div className="bg-blue-700 text-white px-6 py-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
              {tr('Detalle de Respuesta', 'Submission Details')} • {submission.id}
            </span>
            <h3 className="text-base font-extrabold">{form.title}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-blue-800 text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-blue-50 border border-blue-200">
            <div className="flex items-center gap-2 text-blue-900 font-semibold">
              <Clock className="w-4 h-4 text-blue-600" />
              <span>{new Date(submission.createdAt).toLocaleString(locale)}</span>
            </div>

            {onStatusChange ? (
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">{tr('Estado:', 'Status:')}</span>
                <select
                  value={submission.status}
                  onChange={(e) =>
                    onStatusChange(submission.id, e.target.value as FormSubmission['status'])
                  }
                  className="px-2.5 py-1 rounded border border-blue-300 bg-white font-bold text-blue-900"
                >
                  <option value="new">{tr('Nuevo', 'New')}</option>
                  <option value="reviewed">{tr('Revisado', 'Reviewed')}</option>
                  <option value="approved">{tr('Aprobado', 'Approved')}</option>
                  <option value="rejected">{tr('Rechazado', 'Rejected')}</option>
                </select>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {submission.status === 'new'
                  ? tr('NUEVO', 'NEW')
                  : submission.status === 'reviewed'
                  ? tr('REVISADO', 'REVIEWED')
                  : submission.status === 'approved'
                  ? tr('APROBADO', 'APPROVED')
                  : tr('RECHAZADO', 'REJECTED')}
              </span>
            )}
          </div>

          <div className="divide-y divide-slate-100 border border-blue-100 rounded-xl overflow-hidden">
            {form.fields
              .filter((f) => f.type !== 'heading' && f.type !== 'divider')
              .map((field) => {
                const rawVal = submission.data[field.id];
                let formatted = '-';
                if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
                  if (typeof rawVal === 'boolean') formatted = rawVal ? tr('Sí', 'Yes') : 'No';
                  else if (field.type === 'select' || field.type === 'radio') {
                    const opt = field.options?.find((o) => o.value === rawVal);
                    formatted = opt ? opt.label : String(rawVal);
                  } else {
                    formatted = String(rawVal);
                  }
                }

                return (
                  <div key={field.id} className="p-3.5 bg-white">
                    <div className="text-[11px] font-bold text-blue-800 uppercase tracking-wider">
                      {field.label}
                    </div>
                    {field.type === 'signature' && typeof rawVal === 'string' && rawVal.startsWith('data:image/') ? (
                      <img
                        src={rawVal}
                        alt={tr('Firma digital', 'Digital signature')}
                        className="mt-2 h-16 border border-slate-200 rounded bg-slate-50 p-1"
                      />
                    ) : (
                      <div className="mt-1 text-sm font-semibold text-slate-900 break-words">
                        {formatted}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>

        <div className="px-6 py-4 bg-blue-50 border-t border-blue-200 flex justify-end gap-2">
          <button
            onClick={() => printSubmissionPDF(form, submission, lang)}
            className="flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-xs font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{tr('Imprimir / Exportar PDF', 'Print / Export PDF')}</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white border border-blue-300 text-blue-900 rounded-md text-xs font-bold hover:bg-blue-100"
          >
            {tr('Cerrar', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
