import * as XLSX from 'xlsx';
import { Form, FormSubmission } from '../types';
import type { AppLanguage } from '../i18n/I18nContext';

function formatFieldValue(field: Form['fields'][number], val: any, lang: AppLanguage = 'es'): string {
  if (val === undefined || val === null || val === '') return '-';
  if (typeof val === 'boolean') return val ? (lang === 'en' ? 'Yes' : 'Sí') : 'No';
  if (field.type === 'select' || field.type === 'radio') {
    const opt = field.options?.find((o) => o.value === val);
    return opt ? opt.label : String(val);
  }
  if (field.type === 'signature') return lang === 'en' ? '[Digital Signature]' : '[Firma Digital]';
  if (Array.isArray(val)) return val.join(', ');
  return String(val);
}

export function exportToExcel(form: Form, submissions: FormSubmission[], lang: AppLanguage = 'es'): void {
  const displayFields = form.fields.filter(
    (f) => f.type !== 'heading' && f.type !== 'divider'
  );
  const locale = lang === 'en' ? 'en-US' : 'es-ES';
  const dateKey = lang === 'en' ? 'Date' : 'Fecha';
  const statusKey = lang === 'en' ? 'Status' : 'Estado';

  const rows = submissions.map((sub, idx) => {
    const record: Record<string, string | number> = {
      '#': idx + 1,
      ID: sub.id,
      [dateKey]: new Date(sub.createdAt).toLocaleString(locale),
      [statusKey]: sub.status.toUpperCase(),
    };
    displayFields.forEach((field) => {
      record[field.label] = formatFieldValue(field, sub.data[field.id], lang);
    });
    return record;
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, lang === 'en' ? 'Submissions' : 'Respuestas');
  const safeTitle = form.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  XLSX.writeFile(workbook, `${safeTitle}_${lang === 'en' ? 'submissions' : 'respuestas'}.xlsx`);
}

export function exportToCSV(form: Form, submissions: FormSubmission[], lang: AppLanguage = 'es'): void {
  const displayFields = form.fields.filter(
    (f) => f.type !== 'heading' && f.type !== 'divider'
  );
  const locale = lang === 'en' ? 'en-US' : 'es-ES';

  const headers = [
    '#',
    'ID',
    lang === 'en' ? 'Date' : 'Fecha',
    lang === 'en' ? 'Status' : 'Estado',
    ...displayFields.map((f) => f.label),
  ];
  const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;

  const lines = [
    headers.map(escapeCsv).join(','),
    ...submissions.map((sub, idx) => {
      const cols = [
        String(idx + 1),
        sub.id,
        new Date(sub.createdAt).toLocaleString(locale),
        sub.status.toUpperCase(),
        ...displayFields.map((f) => formatFieldValue(f, sub.data[f.id], lang)),
      ];
      return cols.map(escapeCsv).join(',');
    }),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeTitle = form.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  a.download = `${safeTitle}_${lang === 'en' ? 'submissions' : 'respuestas'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printSubmissionPDF(form: Form, submission: FormSubmission, lang: AppLanguage = 'es'): void {
  // Uses safe DOM/print workflow without window.open or raw HTML injection
  const existing = document.getElementById('formcraft-print-receipt');
  if (existing) existing.remove();
  const locale = lang === 'en' ? 'en-US' : 'es-ES';

  const container = document.createElement('div');
  container.id = 'formcraft-print-receipt';
  container.className = 'hidden print:block p-8 bg-white text-slate-900';

  const titleEl = document.createElement('h1');
  titleEl.className = 'text-xl font-bold mb-2';
  titleEl.textContent = form.title;
  container.appendChild(titleEl);

  const metaEl = document.createElement('p');
  metaEl.className = 'text-xs text-slate-600 mb-6';
  metaEl.textContent =
    lang === 'en'
      ? `Record: ${submission.id} • Date: ${new Date(
          submission.createdAt
        ).toLocaleString(locale)} • Status: ${submission.status.toUpperCase()}`
      : `Registro: ${submission.id} • Fecha: ${new Date(
          submission.createdAt
        ).toLocaleString(locale)} • Estado: ${submission.status.toUpperCase()}`;
  container.appendChild(metaEl);

  const list = document.createElement('div');
  list.className = 'space-y-3';
  form.fields
    .filter((f) => f.type !== 'heading' && f.type !== 'divider')
    .forEach((f) => {
      const row = document.createElement('div');
      row.className = 'border-b border-slate-200 pb-2';
      const label = document.createElement('div');
      label.className = 'text-xs font-bold text-slate-700';
      label.textContent = f.label;
      const val = document.createElement('div');
      val.className = 'text-sm text-slate-900 mt-0.5';
      val.textContent = formatFieldValue(f, submission.data[f.id], lang);
      row.appendChild(label);
      row.appendChild(val);
      list.appendChild(row);
    });
  container.appendChild(list);

  document.body.appendChild(container);
  window.print();
  setTimeout(() => container.remove(), 500);
}
