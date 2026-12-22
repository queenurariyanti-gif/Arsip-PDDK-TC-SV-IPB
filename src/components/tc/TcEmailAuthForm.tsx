import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Mail,
  UserPlus,
} from 'lucide-react';
import {
  registerWithEmailPass,
  sendPasswordReset,
  signInWithEmailPass,
  translateFirebaseAuthError,
} from '../../lib/firebase';

export type EmailAuthMode = 'login' | 'register' | 'reset';

export function TcEmailAuthForm({
  initialMode = 'login',
  compact = false,
  onSuccess,
  onBusyChange,
}: {
  initialMode?: 'login' | 'register';
  compact?: boolean;
  onSuccess: (user: User, mode: 'login' | 'register') => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [mode, setMode] = useState<EmailAuthMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const setBusyAll = (val: boolean) => {
    setBusy(val);
    onBusyChange?.(val);
  };

  const switchMode = (next: EmailAuthMode) => {
    setMode(next);
    setPassword('');
    setConfirmPassword('');
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }

    if (mode === 'reset') {
      setBusyAll(true);
      try {
        await sendPasswordReset(cleanEmail);
        setNotice(
          'Tautan reset password sudah dikirim ke emailmu. Periksa kotak masuk atau folder Spam.'
        );
      } catch (err) {
        setError(translateFirebaseAuthError(err));
      } finally {
        setBusyAll(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }

    if (mode === 'register' && password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setBusyAll(true);
    try {
      const user =
        mode === 'login'
          ? await signInWithEmailPass(cleanEmail, password)
          : await registerWithEmailPass(cleanEmail, password, displayName);
      setPassword('');
      setConfirmPassword('');
      onSuccess(user, mode);
    } catch (err) {
      setError(translateFirebaseAuthError(err));
    } finally {
      setBusyAll(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/[0.05] text-xs">
        <button
          type="button"
          onClick={() => switchMode('login')}
          className={`py-1.5 px-2.5 rounded-lg font-bold transition cursor-pointer ${
            mode === 'login' || mode === 'reset'
              ? 'theme-surface-solid shadow-xs'
              : 'theme-muted hover:text-[var(--c-text)]'
          }`}
        >
          Masuk
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          className={`py-1.5 px-2.5 rounded-lg font-bold transition cursor-pointer ${
            mode === 'register'
              ? 'theme-surface-solid shadow-xs'
              : 'theme-muted hover:text-[var(--c-text)]'
          }`}
        >
          Daftar Akun
        </button>
      </div>

      <form onSubmit={handleSubmit} className={compact ? 'space-y-2.5 text-xs' : 'space-y-3 text-xs'}>
        {mode === 'register' && (
          <label className="block space-y-1">
            <span className="font-semibold">Nama Tampilan (opsional)</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Contoh: Nadia - Sekretaris"
              maxLength={80}
              autoComplete="name"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent focus:outline-none focus:ring-2 focus:ring-[var(--c-secondary)]/45"
            />
          </label>
        )}

        <label className="block space-y-1">
          <span className="font-semibold">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            placeholder="nama@email.com"
            autoComplete="email"
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent focus:outline-none focus:ring-2 focus:ring-[var(--c-secondary)]/45"
          />
        </label>

        {mode !== 'reset' && (
          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Password</span>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-[11px] font-semibold text-[var(--c-secondary)] hover:underline cursor-pointer"
                >
                  Lupa password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder={mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                className="w-full pl-3 pr-9 py-2 rounded-xl border theme-border bg-transparent focus:outline-none focus:ring-2 focus:ring-[var(--c-secondary)]/45"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="p-1.5 theme-muted hover:text-[var(--c-text)] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                title={showPass ? 'Sembunyikan password' : 'Lihat password'}
                aria-label={showPass ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </label>
        )}

        {mode === 'register' && (
          <label className="block space-y-1">
            <span className="font-semibold">Konfirmasi Password</span>
            <input
              type={showPass ? 'text' : 'password'}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError('');
              }}
              placeholder="Ulangi password"
              autoComplete="new-password"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent focus:outline-none focus:ring-2 focus:ring-[var(--c-secondary)]/45"
            />
          </label>
        )}

        {error && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-[#BA0001]/10 border border-[#BA0001]/25 text-[#BA0001] text-[11px] leading-snug">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-800 text-[11px] leading-snug">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <p>{notice}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 rounded-xl btn-primary font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : mode === 'login' ? (
            <LogIn className="w-4 h-4" />
          ) : mode === 'register' ? (
            <UserPlus className="w-4 h-4" />
          ) : (
            <Mail className="w-4 h-4" />
          )}
          {mode === 'login'
            ? 'Masuk dengan Email'
            : mode === 'register'
            ? 'Daftar & Kirim Verifikasi'
            : 'Kirim Link Reset Password'}
        </button>

        {mode === 'reset' && (
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="w-full py-1 text-[11px] font-semibold theme-muted hover:underline cursor-pointer"
          >
            Kembali ke form Masuk
          </button>
        )}
      </form>
    </div>
  );
}
