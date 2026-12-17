import React from 'react';
import { FormTheme } from '../../types';
import { useI18n } from '../../i18n/I18nContext';

interface FormThemeSettingsProps {
  theme: FormTheme;
  onChange: (theme: FormTheme) => void;
}

export const FormThemeSettings: React.FC<FormThemeSettingsProps> = ({ theme, onChange }) => {
  const { tr } = useI18n();

  return (
    <div className="space-y-4 text-xs">
      <div>
        <label className="block font-bold text-slate-700 mb-1">{tr('Color Principal', 'Primary Color')}</label>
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
        <label className="block font-bold text-slate-700 mb-1">{tr('Redondeo de Bordes', 'Border Radius')}</label>
        <select
          value={theme.borderRadius}
          onChange={(e) =>
            onChange({ ...theme, borderRadius: e.target.value as FormTheme['borderRadius'] })
          }
          className="w-full px-3 py-2 border border-blue-200 rounded-md bg-white"
        >
          <option value="none">{tr('Cuadrado', 'Square')}</option>
          <option value="sm">{tr('Suave', 'Small')}</option>
          <option value="md">{tr('Medio', 'Medium')}</option>
          <option value="lg">{tr('Grande', 'Large')}</option>
          <option value="full">{tr('Extra Redondeado', 'Extra Rounded')}</option>
        </select>
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">{tr('Texto del Botón Enviar', 'Submit Button Text')}</label>
        <input
          value={theme.submitButtonText}
          onChange={(e) => onChange({ ...theme, submitButtonText: e.target.value })}
          className="w-full px-3 py-2 border border-blue-200 rounded-md"
        />
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">{tr('Título de Confirmación', 'Confirmation Title')}</label>
        <input
          value={theme.thankYouTitle}
          onChange={(e) => onChange({ ...theme, thankYouTitle: e.target.value })}
          className="w-full px-3 py-2 border border-blue-200 rounded-md"
        />
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">{tr('Mensaje de Agradecimiento', 'Thank You Message')}</label>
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
