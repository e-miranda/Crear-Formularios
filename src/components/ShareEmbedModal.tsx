import React, { useState } from 'react';
import { X, Link2, Code2, Copy, Check, ExternalLink, QrCode } from 'lucide-react';
import { Form } from '../types';
import { useI18n } from '../i18n/I18nContext';

interface ShareEmbedModalProps {
  form: Form;
  isOpen: boolean;
  onClose: () => void;
  onOpenPreview: () => void;
}

export const ShareEmbedModal: React.FC<ShareEmbedModalProps> = ({
  form,
  isOpen,
  onClose,
  onOpenPreview,
}) => {
  const { tr } = useI18n();
  const [activeTab, setActiveTab] = useState<'link' | 'embed' | 'qr'>('link');
  const [copied, setCopied] = useState<string | null>(null);

  if (!isOpen) return null;

  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://app.formcraft.io';
  const publicUrl = `${baseUrl}/?form=${encodeURIComponent(form.id)}`;
  const iframeCode = `<iframe src="${publicUrl}" width="100%" height="680" frameborder="0" title="${form.title}"></iframe>`;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border-2 border-blue-600 w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 bg-blue-700 text-white flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
              {tr('Compartir y Publicar', 'Share & Publish')}
            </span>
            <h3 className="text-sm font-extrabold">{form.title}</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-blue-800 text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-blue-200 bg-blue-50/40 px-4">
          {[
            { id: 'link' as const, label: tr('Enlace Directo', 'Direct Link'), icon: Link2 },
            { id: 'embed' as const, label: tr('Insertar HTML', 'Embed HTML'), icon: Code2 },
            { id: 'qr' as const, label: tr('Código QR', 'QR Code'), icon: QrCode },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-blue-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {activeTab === 'link' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                {tr(
                  'Comparte este enlace directo para que los usuarios completen el formulario en línea:',
                  'Share this direct link so users can complete the form online:'
                )}
              </p>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={publicUrl}
                  className="flex-1 px-3 py-2 border border-blue-200 rounded-lg text-xs bg-blue-50/40 font-mono"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(publicUrl, 'link')}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1"
                >
                  {copied === 'link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied === 'link' ? tr('Copiado', 'Copied') : tr('Copiar', 'Copy')}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPreview();
                }}
                className="w-full py-2.5 border border-blue-300 hover:bg-blue-50 text-blue-800 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> {tr('Probar en Pantalla Completa', 'Test Full Screen')}
              </button>
            </div>
          )}

          {activeTab === 'embed' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                {tr(
                  'Copia este fragmento HTML para incrustar el formulario en sitios WordPress, React, Vue o cualquier CMS web:',
                  'Copy this HTML snippet to embed the form into WordPress, React, Vue, or any web CMS:'
                )}
              </p>
              <textarea
                readOnly
                rows={4}
                value={iframeCode}
                className="w-full p-3 border border-blue-200 rounded-lg text-xs bg-slate-950 text-emerald-400 font-mono"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(iframeCode, 'embed')}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5"
              >
                {copied === 'embed' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copied === 'embed'
                    ? tr('Código iFrame Copiado', 'iFrame Code Copied')
                    : tr('Copiar Código de Inserción', 'Copy Embed Code')}
                </span>
              </button>
            </div>
          )}

          {activeTab === 'qr' && (
            <div className="flex flex-col items-center justify-center py-4 space-y-3">
              <svg
                viewBox="0 0 100 100"
                className="w-36 h-36 border-2 border-blue-600 rounded-xl p-2 bg-white"
              >
                <rect x="6" y="6" width="24" height="24" fill="#1d4ed8" />
                <rect x="11" y="11" width="14" height="14" fill="#fff" />
                <rect x="15" y="15" width="6" height="6" fill="#1d4ed8" />
                <rect x="70" y="6" width="24" height="24" fill="#1d4ed8" />
                <rect x="75" y="11" width="14" height="14" fill="#fff" />
                <rect x="79" y="15" width="6" height="6" fill="#1d4ed8" />
                <rect x="6" y="70" width="24" height="24" fill="#1d4ed8" />
                <rect x="11" y="75" width="14" height="14" fill="#fff" />
                <rect x="15" y="79" width="6" height="6" fill="#1d4ed8" />
                <rect x="42" y="42" width="16" height="16" fill="#059669" />
                <rect x="38" y="14" width="12" height="8" fill="#0f172a" />
                <rect x="66" y="64" width="22" height="22" fill="#0f172a" />
              </svg>
              <p className="text-xs text-slate-600 text-center">
                {tr('Escanea este código QR para abrir', 'Scan this QR code to open')} <strong>{form.title}</strong> {tr('en móvil.', 'on mobile.')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
