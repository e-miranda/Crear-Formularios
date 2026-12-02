import React, { useState } from 'react';
import {
  Layers,
  Mail,
  Lock,
  LogIn,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AppUser, RoleDefinition, SubscriptionState } from '../types';
import { evaluateUserLockStatus } from '../utils/accessControl';
import { generateSaltHex, hashPasswordWithSalt, verifyPasswordHash } from '../utils/authCrypto';

interface LoginViewProps {
  users: AppUser[];
  roles: RoleDefinition[];
  globalSubscription: SubscriptionState;
  onLoginSuccess: (user: AppUser, updatedCredential?: { passwordHash: string; passwordSalt: string }) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  roles,
  globalSubscription,
  onLoginSuccess,
}) => {
  const [email, setEmail] = useState(users[0]?.email || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const matchedUser = users.find(
    (u) => u.email.trim().toLowerCase() === email.trim().toLowerCase()
  );

  const needsFirstPasswordSetup = Boolean(matchedUser && !matchedUser.passwordHash);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim()) {
      setErrorMsg('Ingresa tu correo electrónico registrado.');
      return;
    }

    if (!matchedUser) {
      setErrorMsg('No existe ninguna cuenta registrada con ese correo electrónico.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (needsFirstPasswordSetup) {
        if (password !== confirmPassword) {
          setErrorMsg('Las contraseñas ingresadas no coinciden.');
          setIsSubmitting(false);
          return;
        }
        const salt = generateSaltHex();
        const hash = await hashPasswordWithSalt(password, salt);
        onLoginSuccess(matchedUser, { passwordHash: hash, passwordSalt: salt });
      } else if (matchedUser.passwordHash && matchedUser.passwordSalt) {
        const valid = await verifyPasswordHash(
          password,
          matchedUser.passwordSalt,
          matchedUser.passwordHash
        );
        if (!valid) {
          setErrorMsg('Contraseña incorrecta. Verifica tus credenciales.');
          setIsSubmitting(false);
          return;
        }
        onLoginSuccess(matchedUser);
      }
    } catch {
      setErrorMsg('Error al verificar las credenciales. Intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectUserCard = (user: AppUser) => {
    setEmail(user.email);
    setPassword('');
    setConfirmPassword('');
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-blue-50/50 flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Panel: Login Form */}
        <div className="lg:col-span-6 bg-white rounded-2xl border-2 border-blue-600 shadow-lg overflow-hidden flex flex-col">
          <div className="bg-blue-700 text-white px-6 py-5 border-b border-blue-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white text-blue-700 flex items-center justify-center font-bold shadow-xs">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-extrabold tracking-tight">FormCraft Enterprise</h1>
                  <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold uppercase">
                    Acceso
                  </span>
                </div>
                <p className="text-xs text-blue-100 mt-0.5">
                  Inicia sesión con tu cuenta corporativa o de usuario
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              {errorMsg && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-blue-900 mb-1.5">
                  Correo Electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-blue-500 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="usuario@empresa.com"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600 bg-white"
                  />
                </div>
              </div>

              {matchedUser && (
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={matchedUser.avatar}
                      alt={matchedUser.name}
                      className="w-8 h-8 rounded-full object-cover border border-blue-300"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {matchedUser.name}
                      </div>
                      <div className="text-[11px] text-blue-700 truncate">
                        {matchedUser.department}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                      needsFirstPasswordSetup
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 text-white'
                    }`}
                  >
                    {needsFirstPasswordSetup ? 'Primer Ingreso' : 'Clave Activa'}
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-blue-900 mb-1.5">
                  {needsFirstPasswordSetup
                    ? 'Crear Contraseña de Acceso (Primer Ingreso)'
                    : 'Contraseña'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-blue-500 absolute left-3 top-2.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-9 pr-9 py-2 text-xs border border-blue-200 rounded-lg focus:outline-none focus:border-blue-600 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-blue-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsFirstPasswordSetup && (
                <div>
                  <label className="block text-xs font-bold text-emerald-800 mb-1.5">
                    Confirmar Nueva Contraseña
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-emerald-600 absolute left-3 top-2.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repite la contraseña elegida"
                      className="w-full pl-9 pr-3 py-2 text-xs border border-emerald-300 rounded-lg focus:outline-none focus:border-emerald-600 bg-emerald-50/30"
                    />
                  </div>
                  <p className="text-[11px] text-emerald-700 mt-1">
                    Esta cuenta aún no tiene clave definida. Al ingresar quedará protegida con cifrado SHA-256.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 space-y-2.5">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors border border-emerald-700"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Verificando...'
                    : needsFirstPasswordSetup
                    ? 'Guardar Clave e Iniciar Sesión'
                    : 'Iniciar Sesión'}
                </span>
              </button>

              {needsFirstPasswordSetup && matchedUser && (
                <button
                  type="button"
                  onClick={() => onLoginSuccess(matchedUser)}
                  className="w-full py-2 px-4 bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-lg text-xs font-bold border border-blue-200 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Ingresar rápido sin definir clave (Modo Demo)</span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right Panel: All Users Directory */}
        <div className="lg:col-span-6 bg-white rounded-2xl border-2 border-blue-200 overflow-hidden flex flex-col">
          <div className="px-6 py-4 bg-blue-50 border-b border-blue-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-blue-950 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                Cuentas de Usuario Disponibles ({users.length})
              </h2>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Haz clic en cualquier usuario para seleccionarlo e iniciar sesión con su rol y permisos.
              </p>
            </div>
          </div>

          <div className="p-4 space-y-2.5 max-h-[460px] overflow-y-auto divide-y divide-slate-100">
            {users.map((user) => {
              const role = roles.find((r) => r.id === user.role);
              const lockStatus = evaluateUserLockStatus(user, globalSubscription);
              const isSelected = matchedUser?.id === user.id;

              return (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => handleSelectUserCard(user)}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-blue-50 border-blue-600 ring-1 ring-blue-600'
                      : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-blue-50/30'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-10 h-10 rounded-full object-cover border border-blue-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">{user.name}</span>
                        {role && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${role.badgeBg} ${role.badgeText} ${role.badgeBorder}`}
                          >
                            {role.name}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate mt-0.5">
                        {user.email} • {user.department}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {lockStatus.isLocked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                        <Lock className="w-2.5 h-2.5" />
                        Bloqueado
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                        Activo
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
