import * as XLSX from 'xlsx';
import { Form, FormSubmission } from '../types';

function formatFieldValue(field: Form['fields'][number], val: any): string {
  if (val === undefined || val === null || val === '') return '-';
  if (typeof val === 'boolean') return val ? 'Sí' : 'No';
  if (field.type === 'select' || field.type === 'radio') {
    const opt = field.options?.find((o) => o.value === val);
    return opt ? opt.label : String(val);
  }
  if (field.type === 'signature') return '[Firma Digital]';
  if (Array.isArray(val)) return val.join(', ');
  return String(val);
}

export function exportToExcel(form: Form, submissions: FormSubmission[]): void {
  const displayFields = form.fields.filter(
    (f) => f.type !== 'heading' && f.type !== 'divider'
  );

  const rows = submissions.map((sub, idx) => {
    const record: Record<string, string | number> = {
      '#': idx + 1,
      ID: sub.id,
      Fecha: new Date(sub.createdAt).toLocaleString('es-ES'),
      Estado: sub.status.toUpperCase(),
    };
    displayFields.forEach((field) => {
      record[field.label] = formatFieldValue(field, sub.data[field.id]);
    });
    return record;
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Respuestas');
  const safeTitle = form.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  XLSX.writeFile(workbook, `${safeTitle}_respuestas.xlsx`);
}

export function exportToCSV(form: Form, submissions: FormSubmission[]): void {
  const displayFields = form.fields.filter(
    (f) => f.type !== 'heading' && f.type !== 'divider'
  );

  const headers = ['#', 'ID', 'Fecha', 'Estado', ...displayFields.map((f) => f.label)];
  const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;

  const lines = [
    headers.map(escapeCsv).join(','),
    ...submissions.map((sub, idx) => {
      const cols = [
        String(idx + 1),
        sub.id,
        new Date(sub.createdAt).toLocaleString('es-ES'),
        sub.status.toUpperCase(),
        ...displayFields.map((f) => formatFieldValue(f, sub.data[f.id])),
      ];
      return cols.map(escapeCsv).join(',');
    }),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeTitle = form.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  a.download = `${safeTitle}_respuestas.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printSubmissionPDF(form: Form, submission: FormSubmission): void {
  // Uses safe DOM/print workflow without window.open or raw HTML injection
  const existing = document.getElementById('formcraft-print-receipt');
  if (existing) existing.remove();

  const container = document.createElement('div');
  container.id = 'formcraft-print-receipt';
  container.className = 'hidden print:block p-8 bg-white text-slate-900';

  const titleEl = document.createElement('h1');
  titleEl.className = 'text-xl font-bold mb-2';
  titleEl.textContent = form.title;
  container.appendChild(titleEl);

  const metaEl = document.createElement('p');
  metaEl.className = 'text-xs text-slate-600 mb-6';
  metaEl.textContent = `Registro: ${submission.id} • Fecha: ${new Date(
    submission.createdAt
  ).toLocaleString('es-ES')} • Estado: ${submission.status.toUpperCase()}`;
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
      val.textContent = formatFieldValue(f, submission.data[f.id]);
      row.appendChild(label);
      row.appendChild(val);
      list.appendChild(row);
    });
  container.appendChild(list);

  document.body.appendChild(container);
  window.print();
  setTimeout(() => container.remove(), 500);
}
