import React from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { FormField } from '../../types';
import { useI18n } from '../../i18n/I18nContext';

interface FieldPropertiesModalProps {
  field: FormField | null;
  allFields: FormField[];
  onClose: () => void;
  onUpdateField: (updated: FormField) => void;
}

export const FieldPropertiesModal: React.FC<FieldPropertiesModalProps> = ({
  field,
  onClose,
  onUpdateField,
}) => {
  const { tr } = useI18n();
  if (!field) return null;

  const hasOptions = field.type === 'select' || field.type === 'radio' || field.type === 'checkbox';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-md overflow-hidden">
        <div className="bg-blue-700 text-white px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-sm font-extrabold">{tr('Propiedades del Campo', 'Field Properties')} ({field.type})</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-blue-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">{tr('Etiqueta / Pregunta', 'Label / Question')}</label>
            <input
              type="text"
              value={field.label}
              onChange={(e) => onUpdateField({ ...field, label: e.target.value })}
              className="w-full px-3 py-2 border border-blue-200 rounded-md"
            />
          </div>

          {field.type !== 'heading' && field.type !== 'divider' && (
            <>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{tr('Texto de Ejemplo (Placeholder)', 'Placeholder Text')}</label>
                <input
                  type="text"
                  value={field.placeholder || ''}
                  onChange={(e) => onUpdateField({ ...field, placeholder: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{tr('Texto de Ayuda', 'Help Text')}</label>
                <input
                  type="text"
                  value={field.helpText || ''}
                  onChange={(e) => onUpdateField({ ...field, helpText: e.target.value })}
                  className="w-full px-3 py-2 border border-blue-200 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tr('Ancho', 'Width')}</label>
                  <select
                    value={field.width || 'full'}
                    onChange={(e) =>
                      onUpdateField({ ...field, width: e.target.value as FormField['width'] })
                    }
                    className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
                  >
                    <option value="full">{tr('Completo (100%)', 'Full (100%)')}</option>
                    <option value="half">{tr('Mitad (50%)', 'Half (50%)')}</option>
                    <option value="third">{tr('Un Tercio (33%)', 'One Third (33%)')}</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 font-bold text-slate-700 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(e) => onUpdateField({ ...field, required: e.target.checked })}
                  />
                  <span>{tr('Campo Obligatorio', 'Required Field')}</span>
                </label>
              </div>
            </>
          )}

          {field.type === 'terms' && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">{tr('Texto de Términos', 'Terms Text')}</label>
              <textarea
                rows={3}
                value={field.termsText || ''}
                onChange={(e) => onUpdateField({ ...field, termsText: e.target.value })}
                className="w-full px-3 py-2 border border-blue-200 rounded-md"
              />
            </div>
          )}

          {hasOptions && (
            <div className="space-y-2 pt-2 border-t border-blue-100">
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-900">{tr('Opciones', 'Options')}</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (field.options?.length || 0) + 1;
                    onUpdateField({
                      ...field,
                      options: [
                        ...(field.options || []),
                        { id: `opt-${Date.now()}`, label: `${tr('Opción', 'Option')} ${nextIdx}`, value: `opcion_${nextIdx}` },
                      ],
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-600 text-white rounded text-[11px] font-bold"
                >
                  <Plus className="w-3 h-3" /> {tr('Añadir', 'Add')}
                </button>
              </div>
              {(field.options || []).map((opt, idx) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <input
                    value={opt.label}
                    onChange={(e) => {
                      const next = [...(field.options || [])];
                      next[idx] = {
                        ...opt,
                        label: e.target.value,
                        value: e.target.value.toLowerCase().replace(/\s+/g, '_'),
                      };
                      onUpdateField({ ...field, options: next });
                    }}
                    className="flex-1 px-2.5 py-1.5 border border-blue-200 rounded"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField({
                        ...field,
                        options: (field.options || []).filter((o) => o.id !== opt.id),
                      })
                    }
                    className="p-1 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-blue-50 border-t border-blue-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold"
          >
            {tr('Listo', 'Done')}
          </button>
        </div>
      </div>
    </div>
  );
};
