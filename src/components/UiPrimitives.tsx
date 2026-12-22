import { useState, type ReactNode } from 'react';
import { Lock, X, AlertCircle, CheckCircle2 } from 'lucide-react';

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E142D]/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[88vh] flex flex-col bg-white border border-[#E5DDF0] rounded-xl shadow-lg overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5DDF0]">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#231932] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#6E6084] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#231932] hover:bg-[#F3EEF9] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Hapus',
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm text-[#4A3E5D] leading-relaxed">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg text-sm font-medium text-[#4A3E5D] bg-[#F3EEF9] hover:bg-[#EAE2F4] transition-colors cursor-pointer whitespace-nowrap"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {busy ? 'Memproses...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function PinUnlockModal({
  open,
  hasPinConfigured,
  isAdmin,
  onClose,
  onVerify,
  onGoSettings,
}: {
  open: boolean;
  hasPinConfigured: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onVerify: (pin: string) => Promise<boolean>;
  onGoSettings: () => void;
}) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Masukkan PIN pengurus terlebih dahulu.');
      return;
    }
    setChecking(true);
    setError('');
    try {
      const ok = await onVerify(pin.trim());
      if (ok) {
        setPin('');
        onClose();
      } else {
        setError('PIN tidak cocok. Silakan periksa kembali.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Buka Mode Edit"
      subtitle="Masukkan PIN pengurus untuk mengaktifkan tambah, ubah, dan hapus data."
      onClose={() => {
        setPin('');
        setError('');
        onClose();
      }}
      maxWidth="max-w-sm"
    >
      {!hasPinConfigured ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-lg bg-[#F3EEF9] text-sm text-[#4A3E5D]">
            <Lock className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              PIN Mode Edit belum diatur.{' '}
              {isAdmin
                ? 'Silakan buat PIN pertama melalui menu Pengaturan.'
                : 'Hubungi admin departemen untuk mengatur PIN Mode Edit.'}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[#4A3E5D] bg-[#F3EEF9] hover:bg-[#EAE2F4] cursor-pointer"
            >
              Tutup
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoSettings();
                }}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-[#6D28D9] hover:bg-[#5B21B6] cursor-pointer"
              >
                Atur PIN
              </button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="pin-input" className="block text-xs font-medium text-[#4A3E5D] mb-1.5">
              PIN Pengurus
            </label>
            <input
              id="pin-input"
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={12}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••••"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DDF0] bg-[#FAF8FC] text-center font-mono text-lg tracking-[0.3em] text-[#231932] focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/30 focus:border-[#6D28D9]"
            />
            {error && <p className="mt-2 text-xs text-[#BE123C]">{error}</p>}
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError('');
                onClose();
              }}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[#4A3E5D] bg-[#F3EEF9] hover:bg-[#EAE2F4] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={checking}
              className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 cursor-pointer"
            >
              {checking ? 'Memverifikasi...' : 'Buka Kunci'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { type: 'success' | 'error'; message: string } | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  const isError = toast.type === 'error';
  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm">
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-lg border text-sm shadow-sm ${
          isError
            ? 'bg-white border-[#FECDD3] text-[#9F1239]'
            : 'bg-white border-[#DDD6FE] text-[#231932]'
        }`}
        role="status"
      >
        {isError ? (
          <AlertCircle className="w-4 h-4 text-[#BE123C] shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-[#6D28D9] shrink-0" />
        )}
        <span className="flex-1 leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="text-[#6E6084] hover:text-[#231932] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5DDF0]">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-[#231932] text-balance">{title}</h1>
        <p className="mt-1.5 text-sm text-[#6E6084] max-w-2xl leading-relaxed">{description}</p>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="py-16 px-6 text-center bg-white border border-[#E5DDF0] rounded-xl">
      <h3 className="text-base font-semibold text-[#231932]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#6E6084] max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-[#4A3E5D] mb-1.5">
        {label}
        {required && <span className="text-[#BE123C] ml-0.5">*</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-[#6E6084] mt-1">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'w-full px-3 py-2 rounded-lg border border-[#E5DDF0] bg-white text-sm text-[#231932] placeholder:text-[#9A8DB0] focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/25 focus:border-[#6D28D9] transition-colors';

export const btnPrimaryCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#6D28D9] text-white text-sm font-medium hover:bg-[#5B21B6] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0';

export const btnSecondaryCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#F3EEF9] text-[#4A3E5D] text-sm font-medium hover:bg-[#EAE2F4] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0';

export const btnOutlineCls =
  'inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5DDF0] bg-white text-[#4A3E5D] text-sm font-medium hover:bg-[#F3EEF9] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0';

export function statusColorText(status: string): string {
  switch (status) {
    case 'aktif':
    case 'selesai':
    case 'terkirim':
    case 'diarsipkan':
    case 'hadir':
      return 'text-[#15803D] font-medium';
    case 'berjalan':
    case 'review':
    case 'ttd':
    case 'izin':
    case 'sakit':
    case 'cuti':
      return 'text-[#B45309] font-medium';
    case 'alpa':
    case 'ditunda':
      return 'text-[#BE123C] font-medium';
    default:
      return 'text-[#6E6084] font-medium';
  }
}
