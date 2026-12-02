import React from 'react';
import { FormTheme } from '../../types';

interface FormThemeSettingsProps {
  theme: FormTheme;
  onChange: (theme: FormTheme) => void;
}

export const FormThemeSettings: React.FC<FormThemeSettingsProps> = ({ theme, onChange }) => {
  return (
    <div className="space-y-4 text-xs">
      <div>
        <label className="block font-bold text-slate-700 mb-1">Color Principal</label>
        <div className="flex items-center gap-2">
          {['#2563eb', '#dc2626', '#059669', '#1d4ed8'].map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onChange({ ...theme, primaryColor: hex })}
              className={`w-7 h-7 rounded-full border-2 ${
                theme.primaryColor === hex ? 'border-slate-900 scale-110' : 'border-white'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">Redondeo de Bordes</label>
        <select
          value={theme.borderRadius}
          onChange={(e) =>
            onChange({ ...theme, borderRadius: e.target.value as FormTheme['borderRadius'] })
          }
          className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
        >
          <option value="none">Cuadrado</option>
          <option value="sm">Suave</option>
          <option value="md">Medio</option>
          <option value="lg">Grande</option>
          <option value="full">Extra Redondeado</option>
        </select>
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">Texto del Botón Enviar</label>
        <input
          value={theme.submitButtonText}
          onChange={(e) => onChange({ ...theme, submitButtonText: e.target.value })}
          className="w-full px-3 py-2 border border-blue-200 rounded-md"
        />
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">Título de Confirmación</label>
        <input
          value={theme.thankYouTitle}
          onChange={(e) => onChange({ ...theme, thankYouTitle: e.target.value })}
          className="w-full px-3 py-2 border border-blue-200 rounded-md"
        />
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">Mensaje de Agradecimiento</label>
        <textarea
          rows={3}
          value={theme.thankYouMessage}
          onChange={(e) => onChange({ ...theme, thankYouMessage: e.target.value })}
          className="w-full px-3 py-2 border border-blue-200 rounded-md"
        />
      </div>
    </div>
  );
};
