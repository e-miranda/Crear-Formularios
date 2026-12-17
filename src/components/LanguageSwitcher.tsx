import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface LanguageSwitcherProps {
  variant?: 'default' | 'compact';
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'default',
}) => {
  const { lang, setLang, tr } = useI18n();

  return (
    <div
      role="group"
      aria-label={tr('Cambiar idioma', 'Change language')}
      className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50/70 p-0.5 shrink-0"
    >
      <span className="px-1.5 text-blue-700 hidden sm:inline-flex items-center">
        <Globe className="w-3.5 h-3.5" />
      </span>
      <button
        type="button"
        onClick={() => setLang('es')}
        className={`px-2 py-1 rounded text-[11px] font-extrabold transition-colors ${
          lang === 'es'
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-700 hover:text-blue-700'
        }`}
        title="Español"
      >
        {variant === 'compact' ? 'ES' : 'ES'}
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2 py-1 rounded text-[11px] font-extrabold transition-colors ${
          lang === 'en'
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-700 hover:text-blue-700'
        }`}
        title="English"
      >
        {variant === 'compact' ? 'EN' : 'EN'}
      </button>
    </div>
  );
};
