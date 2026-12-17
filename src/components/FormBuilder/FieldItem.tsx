import React from 'react';
import { GripVertical, Settings, Copy, Trash2, Star } from 'lucide-react';
import { FormField } from '../../types';
import { useI18n } from '../../i18n/I18nContext';

interface FieldItemProps {
  field: FormField;
  isSelected: boolean;
  readOnly?: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
}

export const FieldItem: React.FC<FieldItemProps> = ({
  field,
  isSelected,
  readOnly,
  onSelect,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
}) => {
  const { tr } = useI18n();
  const widthClass =
    field.width === 'half'
      ? 'col-span-12 md:col-span-6'
      : field.width === 'third'
      ? 'col-span-12 md:col-span-4'
      : 'col-span-12';

  return (
    <div
      draggable={!readOnly}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onSelect}
      className={`${widthClass} p-4 rounded-xl border-2 transition-all cursor-pointer group relative ${
        isSelected
          ? 'border-blue-600 bg-blue-50/40'
          : 'border-slate-200 bg-white hover:border-blue-300'
      }`}
    >
      {/* Toolbar */}
      {!readOnly && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-2 top-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white border border-blue-200 rounded-md px-1 py-0.5 shadow-xs"
        >
          <span className="p-1 text-slate-400 cursor-grab" title={tr('Arrastrar', 'Drag')}>
            <GripVertical className="w-3.5 h-3.5" />
          </span>
          <button
            type="button"
            onClick={onSelect}
            className="p-1 text-blue-600 hover:bg-blue-50 rounded"
            title={tr('Configurar campo', 'Configure field')}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
            title={tr('Duplicar', 'Duplicate')}
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="p-1 text-red-600 hover:bg-red-50 rounded"
            title={tr('Eliminar', 'Delete')}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {field.type === 'heading' ? (
        <div>
          <h4 className="text-sm font-extrabold text-blue-900">{field.label}</h4>
          {field.helpText && <p className="text-xs text-slate-500 mt-0.5">{field.helpText}</p>}
        </div>
      ) : field.type === 'divider' ? (
        <hr className="border-blue-200 my-2" />
      ) : (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-800">
            {field.label}
            {field.required && <span className="text-red-600 ml-1">*</span>}
          </div>

          {(field.type === 'text' ||
            field.type === 'email' ||
            field.type === 'phone' ||
            field.type === 'number' ||
            field.type === 'date') && (
            <input
              disabled
              type="text"
              placeholder={field.placeholder || `${tr('Campo', 'Field')} ${field.type}`}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 text-slate-500"
            />
          )}

          {field.type === 'textarea' && (
            <textarea
              disabled
              rows={2}
              placeholder={field.placeholder || tr('Texto largo...', 'Long text...')}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 text-slate-500"
            />
          )}

          {field.type === 'select' && (
            <select disabled className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 text-slate-500">
              <option>{tr('Seleccione una opción...', 'Select an option...')}</option>
            </select>
          )}

          {(field.type === 'radio' || field.type === 'checkbox') && (
            <div className="space-y-1">
              {(field.options || []).slice(0, 3).map((opt) => (
                <div key={opt.id} className="flex items-center gap-2 text-xs text-slate-600">
                  <input type={field.type} disabled />
                  <span>{opt.label}</span>
                </div>
              ))}
            </div>
          )}

          {field.type === 'rating' && (
            <div className="flex gap-1">
              {Array.from({ length: field.max || 5 }).map((_, i) => (
                <Star key={i} className="w-4 h-4 text-blue-300" />
              ))}
            </div>
          )}

          {field.type === 'nps' && (
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: 11 }).map((_, i) => (
                <span
                  key={i}
                  className="w-6 h-6 rounded border border-blue-200 bg-blue-50/40 text-[10px] font-bold flex items-center justify-center text-blue-800"
                >
                  {i}
                </span>
              ))}
            </div>
          )}

          {(field.type === 'file' || field.type === 'signature' || field.type === 'terms') && (
            <div className="px-3 py-2 border border-dashed border-blue-200 rounded bg-blue-50/30 text-[11px] text-blue-700 font-medium">
              {field.type === 'file'
                ? tr('Selector de archivo adjunto', 'File attachment picker')
                : field.type === 'signature'
                ? tr('Lienzo de firma digital', 'Digital signature canvas')
                : field.termsText || tr('Casilla de términos y condiciones', 'Terms and conditions checkbox')}
            </div>
          )}

          {field.helpText && <p className="text-[11px] text-slate-400">{field.helpText}</p>}
        </div>
      )}
    </div>
  );
};
