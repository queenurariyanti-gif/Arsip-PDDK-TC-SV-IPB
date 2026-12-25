import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  Info,
  Palette,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { COLOR_PALETTES, getContrastInk, WALLPAPER_PRESETS } from '../../tcData';
import type { TcColorPalette, TcThemeSettings, TcToast } from '../../tcTypes';

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function TcModal({
  open,
  title,
  onClose,
  children,
  footer,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs animate-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[88vh] flex flex-col rounded-3xl theme-surface-solid shadow-2xl overflow-hidden`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b theme-border shrink-0">
          <h3 className="text-base sm:text-lg font-bold tracking-tight">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 transition cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto space-y-4 text-sm">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 px-6 py-3.5 border-t theme-border shrink-0 bg-black/[0.02]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function TcConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <TcModal
      open={open}
      title={title}
      onClose={onCancel}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              danger ? 'bg-[#BA0001] text-white hover:brightness-95' : 'btn-primary'
            }`}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
            danger ? 'bg-[#BA0001]/12 text-[#BA0001]' : 'bg-black/10'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm leading-relaxed theme-muted pt-1">{message}</p>
      </div>
    </TcModal>
  );
}

export function TcToastStack({
  toasts,
  onDismiss,
}: {
  toasts: TcToast[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2 max-w-xs sm:max-w-sm w-full pointer-events-none">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : t.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-[#BA0001] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[var(--c-secondary)] shrink-0" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl theme-surface-solid shadow-xl border theme-border animate-in text-xs sm:text-sm font-medium"
          >
            {icon}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="p-0.5 rounded-full hover:bg-black/10 opacity-60 hover:opacity-100 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function ThemeStudioDrawer({
  open,
  theme,
  onClose,
  onChange,
  onApplyPalette,
  onResetTheme,
  onToast,
}: {
  open: boolean;
  theme: TcThemeSettings;
  onClose: () => void;
  onChange: (patch: Partial<TcThemeSettings>) => void;
  onApplyPalette: (palette: TcColorPalette) => void;
  onResetTheme: () => void;
  onToast: (message: string, type?: TcToast['type']) => void;
}) {
  const [urlInput, setUrlInput] = useState(theme.customWallpaperUrl || '');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Pilih file gambar (JPG, PNG, WebP).', 'error');
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      onToast('Ukuran gambar maksimal 3,5 MB agar penyimpanan lokal tetap lancar.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        onChange({ wallpaper: 'custom', customWallpaperUrl: result });
        setUrlInput('');
        onToast('Wallpaper foto berhasil diterapkan!', 'success');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="w-full max-w-sm h-full theme-surface-solid shadow-2xl border-l theme-border flex flex-col animate-in">
        <div className="flex items-center justify-between px-5 py-4 border-b theme-border shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl btn-secondary flex items-center justify-center">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Studio Tema & Wallpaper</h3>
              <p className="text-[11px] theme-muted">Kustomisasi tampilan ruang kerja secara langsung</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 cursor-pointer"
            aria-label="Tutup panel tema"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-xs">
          {/* Preset Palettes */}
          <section className="space-y-2.5">
            <p className="font-bold uppercase tracking-wider text-[10px] theme-muted">Palet Warna Preset</p>
            <div className="grid grid-cols-1 gap-2">
              {COLOR_PALETTES.map((pal) => {
                const active = theme.paletteId === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => onApplyPalette(pal)}
                    className={`flex items-center justify-between p-3 rounded-2xl border transition cursor-pointer text-left ${
                      active ? 'border-[var(--c-secondary)] ring-2 ring-[var(--c-secondary)]/30 bg-black/[0.03]' : 'theme-border hover:bg-black/[0.03]'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-xs flex items-center gap-1.5">
                        {pal.name}
                        {active && <Check className="w-3.5 h-3.5 text-[var(--c-secondary)]" />}
                      </p>
                      <p className="text-[11px] theme-muted">{pal.source}</p>
                    </div>
                    <div className="flex -space-x-1.5">
                      {[pal.primary, pal.secondary, pal.accent, pal.bg].map((c, idx) => (
                        <span
                          key={idx}
                          className="w-5 h-5 rounded-full border border-black/15 shadow-xs"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom Color Pickers */}
          <section className="space-y-2.5">
            <p className="font-bold uppercase tracking-wider text-[10px] theme-muted">Warna Utama &amp; Kartu</p>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { key: 'primary', label: 'Aksen & Tombol' },
                  { key: 'secondary', label: 'Sekunder' },
                  { key: 'accent', label: 'Hapus / Merah' },
                  { key: 'bg', label: 'Latar Dasar' },
                  { key: 'surface', label: 'Warna Kartu' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border theme-border bg-black/[0.02] cursor-pointer"
                >
                  <span className="font-medium truncate">{item.label}</span>
                  <input
                    type="color"
                    value={theme[item.key]}
                    onChange={(e) => onChange({ paletteId: 'custom', [item.key]: e.target.value })}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Text Color Pickers */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold uppercase tracking-wider text-[10px] theme-muted">Warna Teks</p>
              {(theme.navText ||
                theme.heroText ||
                theme.tableHeaderText ||
                theme.primaryText ||
                theme.secondaryText ||
                theme.greenText ||
                theme.accentText) && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      paletteId: 'custom',
                      navText: '',
                      heroText: '',
                      tableHeaderText: '',
                      primaryText: '',
                      secondaryText: '',
                      greenText: '',
                      accentText: '',
                    })
                  }
                  className="text-[10px] font-bold text-[var(--c-secondary)] hover:underline cursor-pointer"
                >
                  Otomatis Kontras
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { key: 'text', label: 'Teks Utama', fallback: '#1B2418' },
                  { key: 'muted', label: 'Teks Redup / Label', fallback: '#4E584B' },
                  {
                    key: 'navText',
                    label: 'Teks Navbar & Footer',
                    fallback: getContrastInk(theme.navBg || '#183B26'),
                  },
                  {
                    key: 'heroText',
                    label: 'Teks Hero & Kartu',
                    fallback: getContrastInk(theme.heroBg || '#2E1C59'),
                  },
                  {
                    key: 'tableHeaderText',
                    label: 'Teks Header Tabel',
                    fallback: getContrastInk(theme.tableHeaderBg || '#3B2475'),
                  },
                  {
                    key: 'primaryText',
                    label: 'Teks Tombol Utama',
                    fallback: getContrastInk(theme.primary),
                  },
                  {
                    key: 'secondaryText',
                    label: 'Teks Tombol Sekunder',
                    fallback: getContrastInk(theme.secondary),
                  },
                  {
                    key: 'greenText',
                    label: 'Teks Aksen Hijau',
                    fallback: getContrastInk(theme.greenAccent || '#1B5130'),
                  },
                  {
                    key: 'accentText',
                    label: 'Teks Tombol Hapus',
                    fallback: getContrastInk(theme.accent),
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border theme-border bg-black/[0.02] cursor-pointer"
                >
                  <span className="font-medium truncate">{item.label}</span>
                  <input
                    type="color"
                    value={theme[item.key] || item.fallback}
                    onChange={(e) => onChange({ paletteId: 'custom', [item.key]: e.target.value })}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] theme-muted leading-snug">
              Atur warna setiap teks sesuai kebutuhan. Jika memakai palet preset, kontras teks menyesuaikan otomatis.
            </p>
          </section>

          {/* Structural Dark Sections & Table Color Pickers */}
          <section className="space-y-2.5">
            <p className="font-bold uppercase tracking-wider text-[10px] theme-muted">Warna Bagian Gelap &amp; Tabel</p>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { key: 'navBg', label: 'Navbar & Footer', fallback: '#183B26' },
                  { key: 'heroBg', label: 'Hero & Kartu Aksi', fallback: '#2E1C59' },
                  { key: 'greenAccent', label: 'Aksen Hijau', fallback: '#1B5130' },
                  { key: 'tableHeaderBg', label: 'Header Tabel', fallback: '#3B2475' },
                  { key: 'tableStripeBg', label: 'Baris Belang Tabel', fallback: '#F4F2FA' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border theme-border bg-black/[0.02] cursor-pointer"
                >
                  <span className="font-medium truncate">{item.label}</span>
                  <input
                    type="color"
                    value={theme[item.key] || item.fallback}
                    onChange={(e) => onChange({ paletteId: 'custom', [item.key]: e.target.value })}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] theme-muted leading-snug">
              Perubahan diterapkan langsung &amp; tersimpan otomatis ke database untuk semua pengunjung.
            </p>
          </section>

          {/* Wallpaper Presets */}
          <section className="space-y-2.5">
            <p className="font-bold uppercase tracking-wider text-[10px] theme-muted">Motif Wallpaper</p>
            <div className="grid grid-cols-2 gap-2">
              {WALLPAPER_PRESETS.map((wp) => {
                const active = theme.wallpaper === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => onChange({ wallpaper: wp.id })}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      active ? 'btn-primary border-transparent font-semibold' : 'theme-border hover:bg-black/[0.03]'
                    }`}
                  >
                    <p className="font-bold text-[11px] leading-tight">{wp.name}</p>
                    <p className={`text-[10px] mt-0.5 leading-snug ${active ? 'opacity-80' : 'theme-muted'}`}>{wp.desc}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom Wallpaper URL / Upload */}
          <section className="space-y-2.5">
            <p className="font-bold uppercase tracking-wider text-[10px] theme-muted flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" /> Wallpaper Foto Sendiri
            </p>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://contoh.com/gambar.jpg"
                className="flex-1 px-3 py-2 rounded-xl border theme-border bg-transparent text-xs focus:outline-none focus:ring-2 focus:ring-[var(--c-secondary)]/40"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = urlInput.trim();
                  if (!trimmed) return;
                  onChange({ wallpaper: 'custom', customWallpaperUrl: trimmed });
                  onToast('Wallpaper URL diterapkan!', 'success');
                }}
                className="px-3 py-2 rounded-xl btn-secondary font-semibold cursor-pointer"
              >
                Pakai
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border theme-border hover:bg-black/5 font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Upload Foto
              </button>
              <select
                value={theme.wallpaperSize}
                onChange={(e) => onChange({ wallpaperSize: e.target.value as TcThemeSettings['wallpaperSize'] })}
                className="px-2.5 py-2 rounded-xl border theme-border bg-transparent text-xs cursor-pointer"
              >
                <option value="cover">Cover</option>
                <option value="contain">Contain</option>
                <option value="auto">Repeat</option>
              </select>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
            </div>
          </section>

          {/* Sliders */}
          <section className="space-y-3">
            <p className="font-bold uppercase tracking-wider text-[10px] theme-muted">Kaca, Blur & Sudut Kartu</p>
            {[
              {
                label: 'Transparansi Kartu',
                value: `${Math.round(theme.surfaceAlpha * 100)}%`,
                min: 0.4,
                max: 1,
                step: 0.02,
                current: theme.surfaceAlpha,
                onVal: (v: number) => onChange({ surfaceAlpha: v }),
              },
              {
                label: 'Blur Wallpaper',
                value: `${theme.wallpaperBlur}px`,
                min: 0,
                max: 20,
                step: 1,
                current: theme.wallpaperBlur,
                onVal: (v: number) => onChange({ wallpaperBlur: v }),
              },
              {
                label: 'Gelapkan Latar',
                value: `${Math.round(theme.wallpaperDim * 100)}%`,
                min: 0,
                max: 0.6,
                step: 0.02,
                current: theme.wallpaperDim,
                onVal: (v: number) => onChange({ wallpaperDim: v }),
              },
              {
                label: 'Lengkungan Kartu',
                value: `${theme.radius}px`,
                min: 6,
                max: 32,
                step: 1,
                current: theme.radius,
                onVal: (v: number) => onChange({ radius: v }),
              },
            ].map((s) => (
              <label key={s.label} className="block space-y-1">
                <div className="flex justify-between">
                  <span className="font-medium">{s.label}</span>
                  <span className="font-mono theme-muted tabular-nums">{s.value}</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={s.current}
                  onChange={(e) => s.onVal(Number(e.target.value))}
                  className="w-full accent-[var(--c-secondary)] cursor-pointer"
                />
              </label>
            ))}
          </section>
        </div>

        <div className="px-5 py-3.5 border-t theme-border flex items-center justify-between gap-2 shrink-0 bg-black/[0.02]">
          <button
            type="button"
            onClick={onResetTheme}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Tema
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </aside>
    </div>
  );
}
