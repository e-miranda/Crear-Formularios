import React, { useState } from 'react';
import {
  Type,
  AlignLeft,
  Mail,
  Phone,
  Hash,
  Calendar,
  ChevronDownSquare,
  CheckCircle,
  CheckSquare,
  Star,
  BarChart,
  Upload,
  PenTool,
  Heading,
  Minus,
  ShieldCheck,
  Eye,
  Share2,
  Save,
  Palette,
  Plus,
  ArrowLeft,
  CreditCard,
  X,
} from 'lucide-react';
import {
  Form,
  FormField,
  FieldType,
  FormSubscriptionConfig,
  USPaymentMethodType,
} from '../../types';
import { getUSPaymentMethodLabel } from '../../utils/paymentValidation';
import { FieldItem } from './FieldItem';
import { FieldPropertiesModal } from './FieldPropertiesModal';
import { FormThemeSettings } from './FormThemeSettings';
import { FormPreviewModal } from '../FormPreviewModal';
import { ShareEmbedModal } from '../ShareEmbedModal';

interface FormBuilderProps {
  form: Form;
  onSaveForm: (updatedForm: Form) => void;
  onBackToDashboard: () => void;
  readOnly?: boolean;
}

const AVAILABLE_ELEMENTS: {
  type: FieldType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultProps: Partial<FormField>;
}[] = [
  { type: 'text', label: 'Texto Corto', icon: Type, defaultProps: { label: 'Campo de Texto', placeholder: 'Escribe aquí...', required: false } },
  { type: 'textarea', label: 'Párrafo Largo', icon: AlignLeft, defaultProps: { label: 'Comentarios', placeholder: 'Detalles...', required: false } },
  { type: 'email', label: 'Correo Electrónico', icon: Mail, defaultProps: { label: 'Correo Electrónico', placeholder: 'usuario@empresa.com', required: true } },
  { type: 'phone', label: 'Teléfono', icon: Phone, defaultProps: { label: 'Teléfono', placeholder: '+1 305 000 0000', required: false } },
  { type: 'number', label: 'Número', icon: Hash, defaultProps: { label: 'Cantidad', placeholder: '0', required: false } },
  { type: 'date', label: 'Fecha', icon: Calendar, defaultProps: { label: 'Fecha', required: false } },
  {
    type: 'select',
    label: 'Desplegable',
    icon: ChevronDownSquare,
    defaultProps: {
      label: 'Selecciona una Opción',
      required: false,
      options: [
        { id: '1', label: 'Opción 1', value: 'opcion_1' },
        { id: '2', label: 'Opción 2', value: 'opcion_2' },
      ],
    },
  },
  {
    type: 'radio',
    label: 'Selección Única',
    icon: CheckCircle,
    defaultProps: {
      label: 'Pregunta Única',
      required: false,
      options: [
        { id: '1', label: 'Sí', value: 'si' },
        { id: '2', label: 'No', value: 'no' },
      ],
    },
  },
  {
    type: 'checkbox',
    label: 'Casillas Múltiples',
    icon: CheckSquare,
    defaultProps: {
      label: 'Selección Múltiple',
      required: false,
      options: [
        { id: '1', label: 'Elemento A', value: 'a' },
        { id: '2', label: 'Elemento B', value: 'b' },
      ],
    },
  },
  { type: 'rating', label: 'Calificación (Estrellas)', icon: Star, defaultProps: { label: 'Calificación', required: false, max: 5 } },
  { type: 'nps', label: 'Escala NPS (0-10)', icon: BarChart, defaultProps: { label: 'Recomendación NPS', required: false, min: 0, max: 10 } },
  { type: 'file', label: 'Subir Archivo', icon: Upload, defaultProps: { label: 'Adjuntar Archivo', required: false } },
  { type: 'signature', label: 'Firma Digital', icon: PenTool, defaultProps: { label: 'Firma de Conformidad', required: false } },
  { type: 'terms', label: 'Términos y Privacidad', icon: ShieldCheck, defaultProps: { label: 'Términos', termsText: 'Acepto las políticas de privacidad.', required: true } },
  { type: 'heading', label: 'Encabezado de Sección', icon: Heading, defaultProps: { label: 'Nueva Sección', required: false } },
  { type: 'divider', label: 'Separador', icon: Minus, defaultProps: { label: 'Separador', required: false } },
];

export const FormBuilder: React.FC<FormBuilderProps> = ({
  form,
  onSaveForm,
  onBackToDashboard,
  readOnly = false,
}) => {
  const [draft, setDraft] = useState<Form>(form);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [draggedNewType, setDraggedNewType] = useState<FieldType | null>(null);
  const [draggedFieldIndex, setDraggedFieldIndex] = useState<number | null>(null);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [isSubDrawerOpen, setIsSubDrawerOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedField = draft.fields.find((f) => f.id === selectedFieldId) || null;

  const defaultSub: FormSubscriptionConfig = draft.subscriptionConfig || {
    enabled: false,
    planTitle: 'Membresía Mensual',
    priceUsd: 29,
    interval: 'monthly',
    description: 'Acceso recurrente al servicio.',
    acceptedMethods: ['card', 'ach', 'qr_pay', 'bank_transfer', 'apple_pay', 'paypal'],
  };

  const allMethods: USPaymentMethodType[] = [
    'card',
    'qr_pay',
    'bank_transfer',
    'ach',
    'apple_pay',
    'google_pay',
    'paypal',
    'venmo',
    'cash_app',
  ];

  const addField = (type: FieldType) => {
    if (readOnly) return;
    const template = AVAILABLE_ELEMENTS.find((e) => e.type === type);
    const newField: FormField = {
      id: `fld-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type,
      label: template?.defaultProps.label || 'Nuevo Campo',
      placeholder: template?.defaultProps.placeholder,
      required: Boolean(template?.defaultProps.required),
      width: 'full',
      options: template?.defaultProps.options,
      min: template?.defaultProps.min,
      max: template?.defaultProps.max,
      termsText: template?.defaultProps.termsText,
    };
    setDraft((prev) => ({
      ...prev,
      fields: [...prev.fields, newField],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedFieldId(newField.id);
  };

  const handleSave = () => {
    onSaveForm({ ...draft, updatedAt: new Date().toISOString() });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col bg-blue-50/30">
      {/* Top Toolbar */}
      <div className="bg-white border-b border-blue-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToDashboard}
            className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-blue-200 hover:bg-blue-50 text-xs font-bold text-blue-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver</span>
          </button>

          <input
            disabled={readOnly}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="text-sm font-extrabold text-slate-900 border-b border-dashed border-blue-300 focus:outline-none focus:border-blue-600 px-1 py-0.5 bg-transparent"
          />

          <select
            disabled={readOnly}
            value={draft.status}
            onChange={(e) =>
              setDraft({ ...draft, status: e.target.value as Form['status'] })
            }
            className="text-xs font-bold px-2.5 py-1 rounded border border-blue-200 bg-blue-50 text-blue-900"
          >
            <option value="active">Activo</option>
            <option value="draft">Borrador</option>
            <option value="archived">Archivado</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <>
              <button
                onClick={() => setIsSubDrawerOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Cobro / Suscripción</span>
              </button>

              <button
                onClick={() => setIsThemeOpen(!isThemeOpen)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-300 bg-white hover:bg-blue-50 text-blue-800 text-xs font-bold"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Estilo</span>
              </button>
            </>
          )}

          <button
            onClick={() => setIsPreviewOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-300 bg-white hover:bg-blue-50 text-blue-800 text-xs font-bold"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Vista Previa</span>
          </button>

          <button
            onClick={() => setIsShareOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-300 bg-white hover:bg-blue-50 text-blue-800 text-xs font-bold"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Compartir</span>
          </button>

          {!readOnly && (
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold border border-emerald-700"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savedNotice ? '¡Guardado!' : 'Guardar Cambios'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Elements Palette */}
        {!readOnly && (
          <aside className="lg:col-span-3 bg-white rounded-xl border border-blue-200 p-4 h-fit space-y-3">
            <h3 className="text-xs font-extrabold text-blue-900 uppercase tracking-wider">
              Campos Arrastrables
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 max-h-[65vh] overflow-y-auto pr-1">
              {AVAILABLE_ELEMENTS.map((el) => {
                const Icon = el.icon;
                return (
                  <button
                    key={el.type}
                    type="button"
                    draggable
                    onDragStart={() => setDraggedNewType(el.type)}
                    onClick={() => addField(el.type)}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-blue-100 bg-blue-50/40 hover:bg-blue-100 hover:border-blue-400 text-left transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="text-xs font-bold text-slate-800 truncate">{el.label}</span>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Canvas */}
        <section
          className={`${readOnly ? 'lg:col-span-12' : isThemeOpen ? 'lg:col-span-6' : 'lg:col-span-9'}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => {
            if (draggedNewType) {
              addField(draggedNewType);
              setDraggedNewType(null);
            }
          }}
        >
          <div className="bg-white rounded-2xl border-2 border-blue-200 p-6 sm:p-8 space-y-5">
            <div className="border-b border-blue-100 pb-4 space-y-2">
              <input
                disabled={readOnly}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full text-xl font-extrabold text-slate-900 focus:outline-none bg-transparent"
              />
              <textarea
                disabled={readOnly}
                rows={2}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full text-xs text-slate-600 focus:outline-none bg-transparent resize-none"
              />
            </div>

            {draft.fields.length === 0 ? (
              <div className="py-16 border-2 border-dashed border-blue-300 rounded-xl text-center text-xs text-blue-700 font-bold">
                Arrastra o haz clic en un campo de la izquierda para comenzar.
              </div>
            ) : (
              <div className="grid grid-cols-12 gap-4">
                {draft.fields.map((field, idx) => (
                  <FieldItem
                    key={field.id}
                    field={field}
                    isSelected={selectedFieldId === field.id}
                    readOnly={readOnly}
                    onSelect={() => setSelectedFieldId(field.id)}
                    onDuplicate={() => {
                      const clone: FormField = { ...field, id: `fld-${Date.now()}` };
                      const next = [...draft.fields];
                      next.splice(idx + 1, 0, clone);
                      setDraft({ ...draft, fields: next });
                    }}
                    onDelete={() => {
                      setDraft({
                        ...draft,
                        fields: draft.fields.filter((f) => f.id !== field.id),
                      });
                      if (selectedFieldId === field.id) setSelectedFieldId(null);
                    }}
                    onDragStart={() => setDraggedFieldIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.stopPropagation();
                      if (draggedFieldIndex !== null && draggedFieldIndex !== idx) {
                        const updated = [...draft.fields];
                        const [moved] = updated.splice(draggedFieldIndex, 1);
                        updated.splice(idx, 0, moved);
                        setDraft({ ...draft, fields: updated });
                        setDraggedFieldIndex(null);
                      } else if (draggedNewType) {
                        addField(draggedNewType);
                        setDraggedNewType(null);
                      }
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Theme Drawer */}
        {isThemeOpen && !readOnly && (
          <aside className="lg:col-span-3 bg-white rounded-xl border border-blue-200 p-4 h-fit space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-blue-900 uppercase">Estilo Visual</h3>
              <button onClick={() => setIsThemeOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <FormThemeSettings
              theme={draft.theme}
              onChange={(theme) => setDraft({ ...draft, theme })}
            />
          </aside>
        )}
      </div>

      {/* Field Properties Modal */}
      <FieldPropertiesModal
        field={readOnly ? null : selectedField}
        allFields={draft.fields}
        onClose={() => setSelectedFieldId(null)}
        onUpdateField={(updated) =>
          setDraft({
            ...draft,
            fields: draft.fields.map((f) => (f.id === updated.id ? updated : f)),
          })
        }
      />

      {/* Per-Form Subscription & Payment Methods Drawer */}
      {isSubDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border-2 border-emerald-600 w-full max-w-lg overflow-hidden">
            <div className="bg-emerald-600 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Cobro y Suscripción en el Formulario</h3>
              <button onClick={() => setIsSubDrawerOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={defaultSub.enabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      subscriptionConfig: { ...defaultSub, enabled: e.target.checked },
                    })
                  }
                />
                <span>Habilitar cobro al enviar este formulario</span>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nombre del Plan</label>
                  <input
                    value={defaultSub.planTitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        subscriptionConfig: { ...defaultSub, planTitle: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-blue-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Precio (USD)</label>
                  <input
                    type="number"
                    min={1}
                    value={defaultSub.priceUsd}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        subscriptionConfig: {
                          ...defaultSub,
                          priceUsd: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-blue-200 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Métodos de Pago Aceptados (Tarjetas, QR y Abono Bancario)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {allMethods.map((m) => {
                    const active = defaultSub.acceptedMethods.includes(m);
                    return (
                      <label key={m} className="flex items-center gap-2 p-2 rounded border border-blue-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => {
                            const next = active
                              ? defaultSub.acceptedMethods.filter((x) => x !== m)
                              : [...defaultSub.acceptedMethods, m];
                            setDraft({
                              ...draft,
                              subscriptionConfig: { ...defaultSub, acceptedMethods: next },
                            });
                          }}
                        />
                        <span className="font-semibold text-[11px]">{getUSPaymentMethodLabel(m)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setIsSubDrawerOpen(false)}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-md font-bold"
                >
                  Aplicar Configuración
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <FormPreviewModal
        form={draft}
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        onSubmitSuccess={() => {}}
      />

      <ShareEmbedModal
        form={draft}
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        onOpenPreview={() => {
          setIsShareOpen(false);
          setIsPreviewOpen(true);
        }}
      />
    </div>
  );
};
