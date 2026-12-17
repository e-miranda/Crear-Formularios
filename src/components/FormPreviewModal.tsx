import React, { useState, useRef } from 'react';
import { X, CheckCircle2, Star, Upload } from 'lucide-react';
import { Form, FormField, FormSubmission } from '../types';
import { useI18n } from '../i18n/I18nContext';

interface FormPreviewModalProps {
  form: Form;
  isOpen: boolean;
  onClose: () => void;
  onSubmitSuccess: (submission: FormSubmission) => void;
}

export const FormPreviewModal: React.FC<FormPreviewModalProps> = ({
  form,
  isOpen,
  onClose,
  onSubmitSuccess,
}) => {
  const { tr } = useI18n();
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  if (!isOpen) return null;

  const isFieldVisible = (field: FormField): boolean => {
    if (!field.conditionalRules || field.conditionalRules.length === 0) return true;
    return field.conditionalRules.every((rule) => {
      const targetVal = answers[rule.fieldId];
      const strVal = targetVal === undefined || targetVal === null ? '' : String(targetVal);
      let match = false;
      if (rule.operator === 'equals') match = strVal === rule.value;
      else if (rule.operator === 'not_equals') match = strVal !== rule.value;
      else if (rule.operator === 'contains') match = strVal.toLowerCase().includes(rule.value.toLowerCase());
      else if (rule.operator === 'is_empty') match = strVal.trim() === '';
      else if (rule.operator === 'is_not_empty') match = strVal.trim() !== '';
      return rule.action === 'show' ? match : !match;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    for (const field of form.fields) {
      if (!isFieldVisible(field) || field.type === 'heading' || field.type === 'divider') continue;
      if (field.required) {
        const val = answers[field.id];
        if (val === undefined || val === null || val === '' || val === false) {
          setErrorMsg(tr(`El campo "${field.label}" es obligatorio.`, `The field "${field.label}" is required.`));
          return;
        }
      }
    }

    const newSub: FormSubmission = {
      id: `sub-${Date.now()}`,
      formId: form.id,
      formTitle: form.title,
      data: answers,
      createdAt: new Date().toISOString(),
      status: 'new',
      ipAddress: '127.0.0.1',
    };
    onSubmitSuccess(newSub);
    setSubmitted(true);
  };

  const radiusClass =
    form.theme.borderRadius === 'none'
      ? 'rounded-none'
      : form.theme.borderRadius === 'sm'
      ? 'rounded-sm'
      : form.theme.borderRadius === 'lg'
      ? 'rounded-xl'
      : form.theme.borderRadius === 'full'
      ? 'rounded-2xl'
      : 'rounded-lg';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border-2 border-blue-600 w-full max-w-3xl overflow-hidden my-8">
        <div className="bg-blue-700 text-white px-6 py-3.5 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider">
            {tr('Vista Previa Interactiva', 'Interactive Preview')} — {form.title}
          </span>
          <button onClick={onClose} className="p-1 rounded hover:bg-blue-800 text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto bg-blue-50/40">
          {submitted ? (
            <div className="bg-white p-8 rounded-xl border-2 border-emerald-400 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">
                {form.theme.thankYouTitle}
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                {form.theme.thankYouMessage}
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <button
                  onClick={() => {
                    setAnswers({});
                    setSubmitted(false);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md text-xs font-bold"
                >
                  {tr('Enviar otra respuesta', 'Submit another response')}
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-md text-xs font-bold"
                >
                  {tr('Cerrar', 'Close')}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className={`bg-white p-6 sm:p-8 border border-blue-200 shadow-sm space-y-5 ${radiusClass}`}
            >
              <div className="border-b border-blue-100 pb-4">
                <h2 className="text-xl font-extrabold text-slate-900">{form.title}</h2>
                {form.description && (
                  <p className="text-xs text-slate-600 mt-1">{form.description}</p>
                )}
                {form.subscriptionConfig?.enabled && (
                  <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold">
                    <span>{tr('Suscripción:', 'Subscription:')} {form.subscriptionConfig.planTitle}</span>
                    <span>• ${form.subscriptionConfig.priceUsd} USD</span>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs font-bold">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-12 gap-4">
                {form.fields.map((field) => {
                  if (!isFieldVisible(field)) return null;
                  const colSpan =
                    field.width === 'half'
                      ? 'col-span-12 sm:col-span-6'
                      : field.width === 'third'
                      ? 'col-span-12 sm:col-span-4'
                      : 'col-span-12';

                  if (field.type === 'heading') {
                    return (
                      <div key={field.id} className="col-span-12 pt-2">
                        <h3 className="text-base font-extrabold text-blue-900">{field.label}</h3>
                        {field.helpText && (
                          <p className="text-xs text-slate-500 mt-0.5">{field.helpText}</p>
                        )}
                      </div>
                    );
                  }

                  if (field.type === 'divider') {
                    return <hr key={field.id} className="col-span-12 border-blue-100 my-2" />;
                  }

                  return (
                    <div key={field.id} className={`${colSpan} space-y-1.5`}>
                      <label className="block text-xs font-bold text-slate-800">
                        {field.label}
                        {field.required && <span className="text-red-600 ml-1">*</span>}
                      </label>

                      {(field.type === 'text' ||
                        field.type === 'email' ||
                        field.type === 'phone' ||
                        field.type === 'number' ||
                        field.type === 'date') && (
                        <input
                          type={field.type === 'phone' ? 'tel' : field.type}
                          placeholder={field.placeholder}
                          min={field.min}
                          max={field.max}
                          value={answers[field.id] ?? ''}
                          onChange={(e) =>
                            setAnswers({ ...answers, [field.id]: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
                        />
                      )}

                      {field.type === 'textarea' && (
                        <textarea
                          rows={3}
                          placeholder={field.placeholder}
                          value={answers[field.id] ?? ''}
                          onChange={(e) =>
                            setAnswers({ ...answers, [field.id]: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-blue-200 rounded-md focus:outline-none focus:border-blue-600"
                        />
                      )}

                      {field.type === 'select' && (
                        <select
                          value={answers[field.id] ?? ''}
                          onChange={(e) =>
                            setAnswers({ ...answers, [field.id]: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-blue-200 rounded-md bg-white"
                        >
                          <option value="">{tr('Selecciona una opción...', 'Select an option...')}</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt.id} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}

                      {field.type === 'radio' && (
                        <div className="space-y-1.5">
                          {(field.options || []).map((opt) => (
                            <label key={opt.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="radio"
                                name={field.id}
                                checked={answers[field.id] === opt.value}
                                onChange={() =>
                                  setAnswers({ ...answers, [field.id]: opt.value })
                                }
                              />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      {field.type === 'checkbox' && (
                        <div className="space-y-1.5">
                          {(field.options || []).map((opt) => {
                            const currentArr: string[] = Array.isArray(answers[field.id])
                              ? answers[field.id]
                              : [];
                            const checked = currentArr.includes(opt.value);
                            return (
                              <label key={opt.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    const next = checked
                                      ? currentArr.filter((v) => v !== opt.value)
                                      : [...currentArr, opt.value];
                                    setAnswers({ ...answers, [field.id]: next });
                                  }}
                                />
                                <span>{opt.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {field.type === 'rating' && (
                        <div className="flex items-center gap-1.5">
                          {Array.from({ length: field.max || 5 }).map((_, i) => {
                            const val = i + 1;
                            const active = (answers[field.id] || 0) >= val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() => setAnswers({ ...answers, [field.id]: val })}
                                className="p-1"
                              >
                                <Star
                                  className={`w-6 h-6 ${
                                    active ? 'text-blue-600 fill-blue-600' : 'text-slate-300'
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {field.type === 'nps' && (
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from({ length: 11 }).map((_, val) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => setAnswers({ ...answers, [field.id]: val })}
                              className={`w-8 h-8 rounded text-xs font-bold border ${
                                answers[field.id] === val
                                  ? 'bg-blue-600 text-white border-blue-700'
                                  : 'bg-white text-slate-700 border-blue-200 hover:bg-blue-50'
                              }`}
                            >
                              {val}
                            </button>
                          ))}
                        </div>
                      )}

                      {field.type === 'file' && (
                        <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-blue-300 rounded-md bg-blue-50/40 cursor-pointer text-xs text-blue-800 font-semibold">
                          <Upload className="w-4 h-4" />
                          <span>
                            {answers[field.id] ? String(answers[field.id]) : tr('Seleccionar archivo...', 'Select file...')}
                          </span>
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setAnswers({ ...answers, [field.id]: file.name });
                              }
                            }}
                          />
                        </label>
                      )}

                      {field.type === 'signature' && (
                        <div className="space-y-1.5">
                          <canvas
                            ref={canvasRef}
                            width={420}
                            height={110}
                            onMouseDown={(e) => {
                              const canvas = canvasRef.current;
                              if (!canvas) return;
                              const ctx = canvas.getContext('2d');
                              if (!ctx) return;
                              const rect = canvas.getBoundingClientRect();
                              ctx.beginPath();
                              ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
                              setIsDrawing(true);
                            }}
                            onMouseMove={(e) => {
                              if (!isDrawing) return;
                              const canvas = canvasRef.current;
                              if (!canvas) return;
                              const ctx = canvas.getContext('2d');
                              if (!ctx) return;
                              const rect = canvas.getBoundingClientRect();
                              ctx.lineWidth = 2;
                              ctx.strokeStyle = '#1d4ed8';
                              ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
                              ctx.stroke();
                            }}
                            onMouseUp={() => {
                              if (!isDrawing) return;
                              setIsDrawing(false);
                              const canvas = canvasRef.current;
                              if (canvas) {
                                setAnswers({ ...answers, [field.id]: canvas.toDataURL() });
                              }
                            }}
                            className="w-full max-w-md h-28 border border-blue-300 rounded-md bg-white cursor-crosshair"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const canvas = canvasRef.current;
                              if (canvas) {
                                const ctx = canvas.getContext('2d');
                                ctx?.clearRect(0, 0, canvas.width, canvas.height);
                              }
                              setAnswers({ ...answers, [field.id]: '' });
                            }}
                            className="text-[11px] font-bold text-red-600 hover:underline"
                          >
                            {tr('Limpiar firma', 'Clear signature')}
                          </button>
                        </div>
                      )}

                      {field.type === 'terms' && (
                        <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(answers[field.id])}
                            onChange={(e) =>
                              setAnswers({ ...answers, [field.id]: e.target.checked })
                            }
                            className="mt-0.5"
                          />
                          <span>{field.termsText || tr('Acepto los términos y condiciones.', 'I accept the terms and conditions.')}</span>
                        </label>
                      )}

                      {field.helpText && (
                        <p className="text-[11px] text-slate-500">{field.helpText}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-blue-100 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-extrabold transition-colors"
                >
                  {form.theme.submitButtonText || tr('Enviar Formulario', 'Submit Form')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
