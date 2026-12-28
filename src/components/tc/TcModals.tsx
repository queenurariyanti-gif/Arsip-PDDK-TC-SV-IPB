import { useEffect, useRef, useState, useMemo } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  DriveAuthError,
  safeImageSrc,
  uploadFileToDrive,
} from '../../lib/googleDrive';
import { safeUrl, uid } from '../../tcData';
import type {
  TcArchiveState,
  TcHomeTexts,
  TcIconName,
  TcMenuItem,
  TcMenuType,
  TcSiteSettings,
  TcToast,
} from '../../tcTypes';
import { TcEmailAuthForm } from './TcEmailAuthForm';
import { TC_ICON_OPTIONS, TcIcon } from './TcIcons';
import { TcModal } from './TcUi';

export function AdminLoginModal({
  open,
  correctPin,
  onClose,
  onSuccess,
  onEmailAuthSuccess,
  onGoogleSignIn,
}: {
  open: boolean;
  correctPin: string;
  onClose: () => void;
  onSuccess: () => void;
  onEmailAuthSuccess?: (user: User, mode: 'login' | 'register') => void;
  onGoogleSignIn?: () => Promise<void>;
}) {
  const [tab, setTab] = useState<'email' | 'pin'>('email');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busyGoogle, setBusyGoogle] = useState(false);

  const resetAndClose = () => {
    setPin('');
    setError('');
    onClose();
  };

  const handleSubmitPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || pin.trim() !== correctPin) {
      setError('Kode/PIN Admin tidak sesuai. Gunakan kode yang aktif.');
      return;
    }
    setPin('');
    setError('');
    onSuccess();
  };

  return (
    <TcModal
      open={open}
      title="Masuk Admin & Pengurus"
      onClose={resetAndClose}
      maxWidth="max-w-md"
      footer={
        tab === 'pin' ? (
          <>
            <button
              type="button"
              onClick={resetAndClose}
              className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              form="admin-login-form"
              className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Aktifkan Admin
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={resetAndClose}
            className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
          >
            Tutup
          </button>
        )
      }
    >
      {/* Method Tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/[0.05] text-xs mb-1">
        <button
          type="button"
          onClick={() => {
            setTab('email');
            setError('');
          }}
          className={`py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            tab === 'email'
              ? 'theme-surface-solid shadow-xs'
              : 'theme-muted hover:text-[var(--c-text)]'
          }`}
        >
          <Mail className="w-3.5 h-3.5" /> Email &amp; Password
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('pin');
            setError('');
          }}
          className={`py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            tab === 'pin'
              ? 'theme-surface-solid shadow-xs'
              : 'theme-muted hover:text-[var(--c-text)]'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" /> Kode Admin
        </button>
      </div>

      {tab === 'email' ? (
        <div className="space-y-3.5">
          <p className="text-[11px] theme-muted leading-relaxed">
            Masuk atau daftar akun dengan Firebase Auth untuk terhubung langsung ke database Firestore yang sama.
          </p>
          <TcEmailAuthForm
            compact
            onSuccess={(user, mode) => {
              onEmailAuthSuccess?.(user, mode);
            }}
          />
          {onGoogleSignIn && (
            <>
              <div className="relative flex items-center gap-3 text-[11px] theme-muted">
                <div className="flex-1 h-px bg-[var(--c-border)]" />
                <span>atau</span>
                <div className="flex-1 h-px bg-[var(--c-border)]" />
              </div>
              <button
                type="button"
                disabled={busyGoogle}
                onClick={async () => {
                  setBusyGoogle(true);
                  try {
                    await onGoogleSignIn();
                    onClose();
                  } finally {
                    setBusyGoogle(false);
                  }
                }}
                className="w-full py-2.5 rounded-xl btn-secondary text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" /> Masuk dengan Google
              </button>
            </>
          )}
        </div>
      ) : (
        <form id="admin-login-form" onSubmit={handleSubmitPin} className="space-y-3">
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--c-secondary)]/12 border theme-border">
            <Lock className="w-4 h-4 text-[var(--c-secondary)] shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">
              Kode Admin (PIN) membuka mode edit lokal untuk tambah, ubah, dan hapus data, identitas website, serta menu dinamis. Kode bawaan adalah{' '}
              <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-black/10">2026</span> (dapat diganti di menu Identitas Web).
            </p>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold">Masukkan Kode Admin</span>
            <input
              type="password"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError('');
              }}
              placeholder="••••"
              className="w-full px-4 py-2.5 rounded-xl border theme-border bg-transparent font-mono tracking-widest text-center text-base focus:outline-none focus:ring-2 focus:ring-[var(--c-secondary)]/50"
            />
          </label>
          {error && <p className="text-xs font-semibold text-[#BA0001]">{error}</p>}
        </form>
      )}
    </TcModal>
  );
}

export function SiteSettingsModal({
  open,
  site,
  initialTab = 'identity',
  driveToken,
  onConnectDrive,
  onDriveTokenExpired,
  onOpenSlideManager,
  onToast,
  onClose,
  onSave,
}: {
  open: boolean;
  site: TcSiteSettings;
  initialTab?: 'identity' | 'home';
  driveToken?: string | null;
  onConnectDrive?: () => Promise<string | null>;
  onDriveTokenExpired?: () => void;
  onOpenSlideManager?: () => void;
  onToast?: (msg: string, type?: TcToast['type']) => void;
  onClose: () => void;
  onSave: (next: TcSiteSettings) => void;
}) {
  const [form, setForm] = useState<TcSiteSettings>(site);
  const [tab, setTab] = useState<'identity' | 'home'>(initialTab);
  const [logoError, setLogoError] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState<'device' | 'drive' | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const logoDriveRef = useRef<HTMLInputElement | null>(null);

  const homeTexts = form.homeTexts || {};
  const setHomeText = (key: keyof TcHomeTexts, value: string) => {
    setForm((prev) => ({
      ...prev,
      homeTexts: {
        ...(prev.homeTexts || {}),
        [key]: value,
      },
    }));
  };

  const previewLogoSrc = safeImageSrc(form.logoUrl || '');

  useEffect(() => {
    setLogoError(false);
  }, [previewLogoSrc]);

  const handleUploadLogoDevice = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingLogo('device');
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDim: 256,
        quality: 0.84,
        maxBytes: 28000,
      });
      setForm((prev) => ({ ...prev, logoUrl: dataUrl }));
      setLogoError(false);
      onToast?.('Logo berhasil dimuat! Klik Simpan Perubahan untuk menerapkan.', 'success');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Gagal membaca file logo.', 'error');
    } finally {
      setUploadingLogo(null);
    }
  };

  const handleUploadLogoDrive = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onConnectDrive) return;
    setUploadingLogo('drive');
    try {
      let token = driveToken || null;
      if (!token) token = await onConnectDrive();
      if (!token) return;
      const uploaded = await uploadFileToDrive(token, file);
      const shareUrl = `https://drive.google.com/file/d/${uploaded.id}/view`;
      setForm((prev) => ({ ...prev, logoUrl: shareUrl }));
      setLogoError(false);
      onToast?.(
        'Logo diunggah ke Google Drive! Pastikan izin file disetel ke "Siapa saja yang memiliki link".',
        'success'
      );
    } catch (err) {
      if (err instanceof DriveAuthError) onDriveTokenExpired?.();
      onToast?.(err instanceof Error ? err.message : 'Gagal mengunggah logo ke Google Drive.', 'error');
    } finally {
      setUploadingLogo(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSave({
      ...form,
      adminPin: form.adminPin.trim() || site.adminPin,
    });
    onClose();
  };

  const isDataUriLogo = form.logoUrl.startsWith('data:image/');

  return (
    <TcModal
      open={open}
      title="Edit Identitas & Konten Utama"
      onClose={onClose}
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="site-settings-form"
            className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan Perubahan
          </button>
        </>
      }
    >
      <form id="site-settings-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/[0.04] border theme-border">
          <button
            type="button"
            onClick={() => setTab('identity')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
              tab === 'identity' ? 'btn-primary' : 'hover:bg-black/5 theme-muted'
            }`}
          >
            Identitas &amp; Hero
          </button>
          <button
            type="button"
            onClick={() => setTab('home')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
              tab === 'home' ? 'btn-primary' : 'hover:bg-black/5 theme-muted'
            }`}
          >
            Teks Beranda Lainnya
          </button>
        </div>

        {tab === 'identity' ? (
          <>
        {/* Logo Upload & Preview Box */}
        <div className="p-3.5 rounded-2xl border theme-border bg-black/[0.02] space-y-3">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-14 h-14 rounded-2xl shrink-0 overflow-hidden flex items-center justify-center text-2xl shadow-xs ${
                previewLogoSrc && !logoError ? 'bg-white border theme-border' : 'btn-primary'
              }`}
            >
              {previewLogoSrc && !logoError ? (
                <img
                  src={previewLogoSrc}
                  alt="Preview logo"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <span>{form.logoEmoji || '🌿'}</span>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <p className="font-bold text-xs">Logo Aplikasi</p>
                <p className="text-[11px] theme-muted">
                  Unggah gambar dari perangkat (PNG/JPG/WebP) atau tempel link gambar / Google Drive.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={uploadingLogo !== null}
                  onClick={() => logoFileRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl btn-secondary text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {uploadingLogo === 'device' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  Upload Logo
                </button>
                {onConnectDrive && (
                  <button
                    type="button"
                    disabled={uploadingLogo !== null}
                    onClick={() => {
                      if (driveToken) {
                        logoDriveRef.current?.click();
                      } else {
                        onConnectDrive()
                          .then((tok) => {
                            if (tok) logoDriveRef.current?.click();
                          })
                          .catch((err) =>
                            onToast?.(err instanceof Error ? err.message : 'Gagal terhubung ke Drive.', 'error')
                          );
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {uploadingLogo === 'drive' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <HardDrive className="w-3.5 h-3.5" />
                    )}
                    {driveToken ? 'Upload ke Drive' : 'Lewat Drive'}
                  </button>
                )}
                {form.logoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, logoUrl: '' }));
                      setLogoError(false);
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[#BA0001]/35 text-[#BA0001] hover:bg-[#BA0001]/10 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Hapus Gambar
                  </button>
                )}
              </div>
              <input
                ref={logoFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={handleUploadLogoDevice}
              />
              <input
                ref={logoDriveRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadLogoDrive}
              />
            </div>
          </div>

          {logoError && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <p className="text-[11px] leading-relaxed">
                Gambar logo dari link ini gagal dimuat sehingga sementara diganti emoji. Jika memakai link Google Drive, pastikan akses file disetel ke <strong>&ldquo;Siapa saja yang memiliki link&rdquo;</strong> — atau gunakan tombol <strong>Upload Logo</strong> di atas agar selalu tampil.
              </p>
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-2.5">
            <label className="block space-y-1 sm:col-span-2">
              <span className="font-semibold">URL Logo Gambar / Link Drive (opsional)</span>
              <input
                value={isDataUriLogo ? '[Logo diunggah dari perangkat]' : form.logoUrl}
                onChange={(e) => {
                  if (isDataUriLogo && e.target.value !== '[Logo diunggah dari perangkat]') {
                    setForm({ ...form, logoUrl: e.target.value });
                  } else if (!isDataUriLogo) {
                    setForm({ ...form, logoUrl: e.target.value });
                  }
                }}
                placeholder="https://... atau https://drive.google.com/file/d/.../view"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Emoji Cadangan</span>
              <input
                value={form.logoEmoji}
                onChange={(e) => setForm({ ...form, logoEmoji: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent text-center"
              />
            </label>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="font-semibold">Nama Aplikasi</span>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Subjudul Sidebar</span>
            <input
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Badge Periode</span>
            <input
              value={form.periodeBadge}
              onChange={(e) => setForm({ ...form, periodeBadge: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">PIN Admin</span>
            <input
              value={form.adminPin}
              onChange={(e) => setForm({ ...form, adminPin: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent font-mono"
            />
          </label>
        </div>

        {onOpenSlideManager && (
          <div className="p-3 rounded-2xl border theme-border bg-[var(--c-secondary)]/8 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ImageIcon className="w-4 h-4 text-[var(--c-secondary)] shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-xs">Slide Gambar Beranda</p>
                <p className="text-[11px] theme-muted">
                  {(form.heroSlides || []).length} slide aktif ditampilkan otomatis di Beranda
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSlideManager();
              }}
              className="px-3 py-1.5 rounded-xl btn-secondary text-[11px] font-bold cursor-pointer shrink-0"
            >
              Kelola Slide
            </button>
          </div>
        )}

        <label className="block space-y-1">
          <span className="font-semibold">Teks Pengumuman (Banner Atas)</span>
          <input
            value={form.announcement}
            onChange={(e) => setForm({ ...form, announcement: e.target.value })}
            placeholder="Kosongkan untuk menyembunyikan banner"
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Label Hero Beranda</span>
          <input
            value={form.heroBadge}
            onChange={(e) => setForm({ ...form, heroBadge: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Judul Hero Beranda</span>
          <input
            value={form.heroTitle}
            onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Deskripsi Hero Beranda</span>
          <textarea
            rows={3}
            value={form.heroDesc}
            onChange={(e) => setForm({ ...form, heroDesc: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent resize-y"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Teks Footer</span>
          <input
            value={form.footerText}
            onChange={(e) => setForm({ ...form, footerText: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
          </>
        ) : (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl border theme-border bg-black/[0.02]">
              <p className="text-[11px] theme-muted leading-relaxed flex-1 min-w-[200px]">
                Kosongkan kolom untuk memakai teks bawaan. Kamu bisa pakai{' '}
                <code className="font-mono font-bold text-[var(--c-text)]">{'{periode}'}</code>{' '}
                untuk otomatis menampilkan badge periode ({form.periodeBadge || '2026/2027'}) dan{' '}
                <code className="font-mono font-bold text-[var(--c-text)]">{'{jumlah}'}</code>{' '}
                untuk jumlah anggota.
              </p>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, homeTexts: {} }))}
                className="px-2.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" /> Reset Bawaan
              </button>
            </div>

            {/* Kartu Ajakan / CTA Periode */}
            <div className="p-3.5 rounded-2xl border theme-border space-y-2.5">
              <p className="font-extrabold text-xs">Kartu Ajakan &ldquo;Siap Kelola Periode&rdquo;</p>
              <label className="block space-y-1">
                <span className="font-semibold">Judul Kartu Ajakan</span>
                <input
                  value={homeTexts.ctaCardTitle || ''}
                  onChange={(e) => setHomeText('ctaCardTitle', e.target.value)}
                  placeholder="Siap Kelola Periode {periode}?"
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Deskripsi Kartu Ajakan</span>
                <textarea
                  rows={2}
                  value={homeTexts.ctaCardDesc || ''}
                  onChange={(e) => setHomeText('ctaCardDesc', e.target.value)}
                  placeholder="Pantau timeline departemen, jadwal akademik IPB, dan dokumen penting dari satu dashboard."
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent resize-y"
                />
              </label>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold">Teks Tombol Utama</span>
                  <input
                    value={homeTexts.ctaCardPrimaryBtn || ''}
                    onChange={(e) => setHomeText('ctaCardPrimaryBtn', e.target.value)}
                    placeholder="Buka Kalender Dept"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Teks Tombol Kedua</span>
                  <input
                    value={homeTexts.ctaCardSecondaryBtn || ''}
                    onChange={(e) => setHomeText('ctaCardSecondaryBtn', e.target.value)}
                    placeholder="Arsip Periode Lalu"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
              </div>
            </div>

            {/* Tombol & Info Hero */}
            <div className="p-3.5 rounded-2xl border theme-border space-y-2.5">
              <p className="font-extrabold text-xs">Tombol &amp; Info Kecil di Hero</p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold">Tombol Hero Utama</span>
                  <input
                    value={homeTexts.heroCtaPrimaryLabel || ''}
                    onChange={(e) => setHomeText('heroCtaPrimaryLabel', e.target.value)}
                    placeholder="Lihat Program Kerja"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Tombol Hero Kedua</span>
                  <input
                    value={homeTexts.heroCtaSecondaryLabel || ''}
                    onChange={(e) => setHomeText('heroCtaSecondaryLabel', e.target.value)}
                    placeholder="Database Pengurus"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Label Jumlah Pengurus</span>
                  <input
                    value={homeTexts.heroSocialProofLabel || ''}
                    onChange={(e) => setHomeText('heroSocialProofLabel', e.target.value)}
                    placeholder="{jumlah}+ Pengurus Aktif & SC"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Keterangan Bawah Pengurus</span>
                  <input
                    value={homeTexts.heroSocialProofSub || ''}
                    onChange={(e) => setHomeText('heroSocialProofSub', e.target.value)}
                    placeholder="Arsip terpadu periode {periode}"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
              </div>
            </div>

            {/* Pengumuman & Judul Bagian */}
            <div className="p-3.5 rounded-2xl border theme-border space-y-2.5">
              <p className="font-extrabold text-xs">Pengumuman &amp; Judul Bagian</p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold">Label Banner Pengumuman</span>
                  <input
                    value={homeTexts.announcementTitle || ''}
                    onChange={(e) => setHomeText('announcementTitle', e.target.value)}
                    placeholder="Pengumuman Departemen"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Judul Bagian Akses Cepat</span>
                  <input
                    value={homeTexts.shortcutsSectionTitle || ''}
                    onChange={(e) => setHomeText('shortcutsSectionTitle', e.target.value)}
                    placeholder="Akses Cepat Departemen"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Judul Bagian Program Kerja</span>
                  <input
                    value={homeTexts.prokersSectionTitle || ''}
                    onChange={(e) => setHomeText('prokersSectionTitle', e.target.value)}
                    placeholder="Program Kerja"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Judul Bagian Progres</span>
                  <input
                    value={homeTexts.progressSectionTitle || ''}
                    onChange={(e) => setHomeText('progressSectionTitle', e.target.value)}
                    placeholder="Progres & Agenda Departemen"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
              </div>
            </div>

            {/* Kartu Cari Cepat & Notulensi */}
            <div className="p-3.5 rounded-2xl border theme-border space-y-2.5">
              <p className="font-extrabold text-xs">Kartu &ldquo;Cari Dokumen &amp; Arsip&rdquo;</p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold">Label Kecil</span>
                  <input
                    value={homeTexts.quickSearchBadge || ''}
                    onChange={(e) => setHomeText('quickSearchBadge', e.target.value)}
                    placeholder="Akses Kilat"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Judul Kartu</span>
                  <input
                    value={homeTexts.quickSearchTitle || ''}
                    onChange={(e) => setHomeText('quickSearchTitle', e.target.value)}
                    placeholder="Cari Dokumen & Arsip"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold">Deskripsi Kartu</span>
                <textarea
                  rows={2}
                  value={homeTexts.quickSearchDesc || ''}
                  onChange={(e) => setHomeText('quickSearchDesc', e.target.value)}
                  placeholder="Temukan proker, nama pengurus, nomor surat, atau notulensi rapat dalam hitungan detik."
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent resize-y"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Teks Tombol Bawah</span>
                <input
                  value={homeTexts.quickSearchBtnLabel || ''}
                  onChange={(e) => setHomeText('quickSearchBtnLabel', e.target.value)}
                  placeholder="Buka Notulensi Rapat"
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                />
              </label>
            </div>

            {/* Judul Kartu STNK & Panduan */}
            <div className="p-3.5 rounded-2xl border theme-border space-y-2.5">
              <p className="font-extrabold text-xs">Judul Kartu Bagian Bawah</p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold">Judul Kartu STNK</span>
                  <input
                    value={homeTexts.stnkCardTitle || ''}
                    onChange={(e) => setHomeText('stnkCardTitle', e.target.value)}
                    placeholder="Pemenang STNK"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">Judul Kartu Panduan &amp; Timeline</span>
                  <input
                    value={homeTexts.resourcesCardTitle || ''}
                    onChange={(e) => setHomeText('resourcesCardTitle', e.target.value)}
                    placeholder="Panduan & Timeline Terdekat"
                    className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </form>
    </TcModal>
  );
}

export function MenuManagerModal({
  open,
  menus,
  onClose,
  onReorder,
  onToggleVisible,
  onEditMenu,
  onAddMenu,
  onDeleteMenu,
}: {
  open: boolean;
  menus: TcMenuItem[];
  onClose: () => void;
  onReorder: (index: number, direction: -1 | 1) => void;
  onToggleVisible: (id: string) => void;
  onEditMenu: (menu: TcMenuItem) => void;
  onAddMenu: () => void;
  onDeleteMenu: (menu: TcMenuItem) => void;
}) {
  return (
    <TcModal
      open={open}
      title="Kelola Menu & Halaman Dinamis"
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onAddMenu}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl btn-secondary text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Halaman Baru
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Selesai
          </button>
        </>
      }
    >
      <p className="text-xs theme-muted">
        Atur urutan sidebar, sembunyikan/tampilkan menu, ubah nama, atau tambahkan halaman kustom baru (Tabel, Kartu, Catatan, atau Embed).
      </p>
      <div className="space-y-2">
        {menus.map((m, idx) => (
          <div
            key={m.id}
            className={`flex items-center justify-between gap-2 p-3 rounded-2xl border theme-border ${
              m.visible ? 'bg-black/[0.02]' : 'opacity-60 bg-black/[0.04]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-black/5 flex items-center justify-center shrink-0">
                <TcIcon name={m.icon} className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-xs truncate">
                  {m.label}{' '}
                  <span className="font-normal theme-muted text-[11px]">· {m.group}</span>
                </p>
                <p className="text-[11px] theme-muted truncate">{m.desc || m.type}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => onReorder(idx, -1)}
                className="p-1.5 rounded-lg border theme-border hover:bg-black/5 disabled:opacity-30 cursor-pointer"
                title="Geser naik"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === menus.length - 1}
                onClick={() => onReorder(idx, 1)}
                className="p-1.5 rounded-lg border theme-border hover:bg-black/5 disabled:opacity-30 cursor-pointer"
                title="Geser turun"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={m.id === 'dashboard'}
                onClick={() => onToggleVisible(m.id)}
                className="p-1.5 rounded-lg border theme-border hover:bg-black/5 disabled:opacity-30 cursor-pointer"
                title={m.visible ? 'Sembunyikan' : 'Tampilkan'}
              >
                {m.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => onEditMenu(m)}
                className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                title="Ubah menu"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              {m.id !== 'dashboard' && (
                <button
                  type="button"
                  onClick={() => onDeleteMenu(m)}
                  className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                  title="Hapus menu"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </TcModal>
  );
}

export function MenuFormModal({
  open,
  editing,
  onClose,
  onSave,
}: {
  open: boolean;
  editing: TcMenuItem | null;
  onClose: () => void;
  onSave: (menu: TcMenuItem, isNew: boolean) => void;
}) {
  const [label, setLabel] = useState(editing?.label ?? '');
  const [group, setGroup] = useState(editing?.group ?? 'Lainnya');
  const [desc, setDesc] = useState(editing?.desc ?? '');
  const [icon, setIcon] = useState<TcIconName>(editing?.icon ?? 'folder');
  const [type, setType] = useState<TcMenuType>(editing?.type ?? 'custom-table');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    if (editing) {
      onSave({ ...editing, label: label.trim(), group: group.trim() || 'Lainnya', desc: desc.trim(), icon }, false);
    } else {
      onSave(
        {
          id: uid('page'),
          label: label.trim(),
          group: group.trim() || 'Lainnya',
          icon,
          type,
          visible: true,
          desc: desc.trim(),
        },
        true
      );
    }
    onClose();
  };

  return (
    <TcModal
      open={open}
      title={editing ? 'Ubah Menu' : 'Tambah Halaman Dinamis'}
      onClose={onClose}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="menu-form"
            className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            {editing ? 'Simpan Menu' : 'Buat Halaman'}
          </button>
        </>
      }
    >
      <form id="menu-form" onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="font-semibold">Nama Menu</span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Contoh: Bank Soal Pajak"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Grup Sidebar</span>
            <input
              list="tc-menu-groups"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
            <datalist id="tc-menu-groups">
              <option value="Utama" />
              <option value="Anggota" />
              <option value="Akademik" />
              <option value="Administrasi" />
              <option value="Arsip" />
              <option value="Lainnya" />
            </datalist>
          </label>
        </div>
        <label className="block space-y-1">
          <span className="font-semibold">Deskripsi Singkat</span>
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Keterangan singkat halaman..."
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
        {!editing && (
          <label className="block space-y-1">
            <span className="font-semibold">Template Halaman</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as TcMenuType)}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            >
              <option value="custom-table">Tabel Dinamis (Kolom & Baris Bebas + CSV)</option>
              <option value="custom-cards">Grid Kartu & Tautan</option>
              <option value="custom-notes">Catatan & Checklist</option>
              <option value="custom-embed">Embed Iframe (Spreadsheet / Canva / Drive)</option>
            </select>
          </label>
        )}
        <div className="space-y-1.5">
          <span className="font-semibold block">Pilih Ikon</span>
          <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5">
            {TC_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.name}
                type="button"
                onClick={() => setIcon(opt.name)}
                title={opt.label}
                className={`h-9 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                  icon === opt.name ? 'btn-primary border-transparent' : 'theme-border hover:bg-black/5'
                }`}
              >
                <TcIcon name={opt.name} className="w-4 h-4" />
              </button>
            ))}
          </div>
        </div>
      </form>
    </TcModal>
  );
}

export function SearchModal({
  open,
  state,
  onClose,
  onNavigate,
}: {
  open: boolean;
  state: TcArchiveState;
  onClose: () => void;
  onNavigate: (viewId: string) => void;
}) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: { viewId: string; category: string; title: string; subtitle: string; url?: string }[] = [];

    state.prokers.forEach((p) => {
      if (`${p.name} ${p.fullName} ${p.desc} ${p.quarter}`.toLowerCase().includes(q)) {
        hits.push({ viewId: 'proker', category: 'Proker', title: p.name, subtitle: `${p.quarter} · ${p.status}` });
      }
    });
    state.members.forEach((m) => {
      if (`${m.name} ${m.nim} ${m.major} ${m.batch} ${m.ig} ${m.birthday}`.toLowerCase().includes(q)) {
        hits.push({ viewId: 'pengurus', category: 'Pengurus', title: m.name, subtitle: `${m.nim} · ${m.major} ${m.batch} · ${m.role}` });
      }
    });
    (state.deptEvents || []).forEach((ev) => {
      if (`${ev.title} ${ev.category} ${ev.pj} ${ev.location} ${ev.notes} ${ev.startDate}`.toLowerCase().includes(q)) {
        hits.push({
          viewId: 'kalender-dept',
          category: 'Timeline Dept',
          title: ev.title,
          subtitle: `${ev.category} · ${ev.startDate}${ev.pj ? ` · PJ: ${ev.pj}` : ''}`,
        });
      }
    });
    state.calendars.forEach((sem) => {
      sem.events.forEach((ev) => {
        if (`${ev.title} ${ev.category} ${ev.date} ${sem.name}`.toLowerCase().includes(q)) {
          hits.push({ viewId: 'kalender', category: 'Kalender', title: ev.title, subtitle: `${sem.name} · ${ev.date}` });
        }
      });
    });
    state.letters.forEach((l) => {
      if (`${l.number} ${l.activity} ${l.desc} ${l.type}`.toLowerCase().includes(q)) {
        hits.push({ viewId: 'surat', category: 'Surat', title: l.number, subtitle: `${l.activity} · ${l.status}` });
      }
    });
    state.guides.forEach((g) => {
      if (`${g.title} ${g.desc} ${g.tag}`.toLowerCase().includes(q)) {
        hits.push({ viewId: 'arsip', category: 'Panduan', title: g.title, subtitle: g.tag, url: g.url });
      }
    });
    state.archivePeriods.forEach((ap) => {
      ap.items.forEach((it) => {
        if (`${it.name} ${it.label} ${ap.title}`.toLowerCase().includes(q)) {
          hits.push({ viewId: 'arsip', category: 'Arsip', title: it.label, subtitle: ap.title, url: it.url });
        }
      });
    });
    (state.jobGuides || []).forEach((jg) => {
      if (
        `${jg.title} ${jg.level} ${jg.division} ${jg.summary} ${jg.responsibilities.join(' ')}`
          .toLowerCase()
          .includes(q)
      ) {
        hits.push({
          viewId: 'guidejob',
          category: 'Guide Job',
          title: jg.title,
          subtitle: `${jg.level} · ${jg.division}`,
          url: jg.sopUrl || undefined,
        });
      }
    });
    (state.stnkWinners || []).forEach((w) => {
      if (
        `${w.winnerName} ${w.role || ''} ${w.reason || ''} ${w.score || ''} ${w.month} ${w.year}`
          .toLowerCase()
          .includes(q)
      ) {
        hits.push({
          viewId: 'stnk',
          category: 'STNK',
          title: w.winnerName,
          subtitle: `Bulan ${w.month}/${w.year}${w.score ? ` · Skor ${w.score}` : ''}`,
          url: w.docUrl || state.stnkTransparencyUrl || undefined,
        });
      }
    });
    return hits.slice(0, 28);
  }, [query, state]);

  return (
    <TcModal
      open={open}
      title="Pencarian Cepat (Ctrl+K)"
      onClose={() => {
        setQuery('');
        onClose();
      }}
      maxWidth="max-w-xl"
    >
      <div className="relative">
        <Search className="w-4 h-4 theme-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama pengurus, NIM, proker, surat, jadwal UTS/UAS, atau arsip..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl border theme-border bg-black/[0.02] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--c-secondary)]/45"
        />
      </div>
      {!query.trim() ? (
        <p className="text-xs theme-muted py-4 text-center">
          Ketik kata kunci untuk mencari di seluruh data Departemen Pendidikan & Pengabdian.
        </p>
      ) : results.length === 0 ? (
        <p className="text-xs theme-muted py-6 text-center">Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;.</p>
      ) : (
        <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
          {results.map((r, i) => (
            <div
              key={`${r.category}-${i}`}
              className="flex items-center justify-between gap-2 p-2.5 rounded-xl border theme-border hover:bg-black/[0.04] transition"
            >
              <button
                type="button"
                onClick={() => {
                  onNavigate(r.viewId);
                  setQuery('');
                  onClose();
                }}
                className="flex-1 text-left min-w-0 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/50 shrink-0">
                    {r.category}
                  </span>
                  <span className="font-semibold text-xs truncate">{r.title}</span>
                </div>
                <p className="text-[11px] theme-muted truncate mt-0.5">{r.subtitle}</p>
              </button>
              {r.url && (
                <a
                  href={safeUrl(r.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 shrink-0"
                >
                  Buka
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </TcModal>
  );
}

export function AboutModal({
  open,
  isAdmin,
  onClose,
  onRequestReset,
}: {
  open: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onRequestReset: () => void;
}) {
  return (
    <TcModal
      open={open}
      title="Informasi Data & Penyimpanan"
      onClose={onClose}
      maxWidth="max-w-md"
      footer={
        <>
          {isAdmin && (
            <button
              type="button"
              onClick={onRequestReset}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#BA0001]/40 text-[#BA0001] text-xs font-bold hover:bg-[#BA0001]/10 cursor-pointer mr-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Data Awal
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Mengerti
          </button>
        </>
      }
    >
      <div className="space-y-3 text-xs leading-relaxed">
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-black/[0.03] border theme-border">
          <Database className="w-4 h-4 shrink-0 mt-0.5 text-[var(--c-secondary)]" />
          <p>
            Aplikasi terhubung dengan <strong className="text-[var(--c-text)]">Firebase Firestore</strong> untuk sinkronisasi real-time antar perangkat pengurus setelah login dengan akun Google terdaftar.
          </p>
        </div>
        <p className="theme-muted">
          Data juga dicadangkan secara lokal di browser (<span className="font-mono font-semibold">localStorage</span>). Gunakan tombol{' '}
          <strong className="text-[var(--c-text)]">Backup JSON</strong> dan{' '}
          <strong className="text-[var(--c-text)]">Restore</strong> pada bilah Admin untuk cadangan berkala.
        </p>
      </div>
    </TcModal>
  );
}
