import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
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
import type { TcHeroSlide, TcProker, TcSiteSettings, TcToast } from '../../tcTypes';
import { GoogleMarkIcon } from './TcBirthdayCalendarPanel';
import { ProkerImageLightbox } from './TcProkerExtras';
import { TcConfirmDialog, TcModal } from './TcUi';

type ToastFn = (msg: string, type?: TcToast['type']) => void;

/**
 * Renders the workspace logo safely: converts Google Drive sharing links,
 * supports compressed raster data URIs, and falls back to the emoji badge
 * when empty or if the image URL fails to load.
 */
export function SiteLogo({
  logoUrl,
  logoEmoji,
  title,
  sizeClass = 'w-10 h-10',
  roundedClass = 'rounded-2xl',
  textClass = 'text-lg',
}: {
  logoUrl?: string;
  logoEmoji?: string;
  title?: string;
  sizeClass?: string;
  roundedClass?: string;
  textClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = safeImageSrc(logoUrl || '');

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImg = Boolean(src && !failed);

  return (
    <div
      className={`${sizeClass} ${roundedClass} ${
        showImg ? 'bg-white/95 border theme-border' : 'btn-primary'
      } flex items-center justify-center shrink-0 overflow-hidden shadow-xs ${textClass}`}
    >
      {showImg ? (
        <img
          src={src}
          alt={title || 'Logo'}
          onError={() => setFailed(true)}
          className="w-full h-full object-contain p-0.5"
        />
      ) : (
        <span aria-hidden="true">{logoEmoji || '🌿'}</span>
      )}
    </div>
  );
}

/**
 * Auto-playing image slideshow for Beranda with manual arrows, dot navigation,
 * play/pause toggle, lightbox zoom, and admin slide manager trigger.
 */
export function TcHeroSlideshow({
  slides,
  isAdmin,
  onOpenManager,
  onNavigate,
}: {
  slides: TcHeroSlide[];
  isAdmin: boolean;
  onOpenManager: () => void;
  onNavigate?: (id: string) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{ url: string; caption: string } | null>(null);
  const touchStartX = useRef<number | null>(null);

  const safeSlides = useMemo(
    () => (slides || []).filter((s) => Boolean(safeImageSrc(s.url))),
    [slides]
  );

  useEffect(() => {
    if (activeIndex >= safeSlides.length && safeSlides.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, safeSlides.length]);

  useEffect(() => {
    if (safeSlides.length <= 1 || paused || hovered || lightbox) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeSlides.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [safeSlides.length, paused, hovered, lightbox]);

  // Empty state: only show compact prompt to admins so visitors stay uncluttered
  if (safeSlides.length === 0) {
    if (!isAdmin) return null;
    return (
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-3 border-dashed border-2 theme-border">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/45 flex items-center justify-center shrink-0">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm">Galeri Slide Beranda</p>
            <p className="text-xs theme-muted">
              Tambahkan beberapa foto kegiatan, poster, atau dokumentasi untuk tampil otomatis sebagai slide di Beranda.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenManager}
          className="px-4 py-2 rounded-xl btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Tambah Slide Gambar
        </button>
      </div>
    );
  }

  const current = safeSlides[activeIndex] || safeSlides[0];
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + safeSlides.length) % safeSlides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % safeSlides.length);

  const isInternalLink = (link: string) => Boolean(link && !/^https?:\/\//i.test(link) && !link.includes('.'));

  return (
    <div
      className="glass-card overflow-hidden relative group"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Top Floating Controls */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <span className="px-2.5 py-1 rounded-full bg-black/55 text-white text-[11px] font-bold backdrop-blur-xs tabular-nums">
            {activeIndex + 1} / {safeSlides.length}
          </span>
          {safeSlides.length > 1 && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="p-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white backdrop-blur-xs cursor-pointer transition"
              title={paused ? 'Putar slide otomatis' : 'Jeda slide otomatis'}
              aria-label={paused ? 'Putar slide' : 'Jeda slide'}
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenManager}
            className="pointer-events-auto px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white text-[11px] font-bold backdrop-blur-xs flex items-center gap-1.5 cursor-pointer transition"
          >
            <Pencil className="w-3 h-3" /> Kelola Slide
          </button>
        )}
      </div>

      {/* Main Slide Image Stage (clean, unobstructed image with touch swipe) */}
      <div
        className="relative h-56 sm:h-72 lg:h-80 w-full bg-black/[0.06] overflow-hidden"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null || safeSlides.length <= 1) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(delta) > 45) {
            if (delta < 0) goNext();
            else goPrev();
          }
        }}
      >
        {safeSlides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const src = safeImageSrc(slide.url);
          const hasFailed = Boolean(failedIds[slide.id]);
          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-all duration-500 ease-out ${
                isActive ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
              }`}
            >
              {hasFailed ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center bg-black/[0.04]">
                  <AlertCircle className="w-7 h-7 text-amber-600" />
                  <p className="text-xs font-bold">Gambar tidak dapat dimuat</p>
                  <p className="text-[11px] theme-muted max-w-sm">
                    Pastikan link gambar aktif atau file Google Drive disetel ke akses &ldquo;Siapa saja yang memiliki link&rdquo;.
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      url: src,
                      caption: slide.title || slide.subtitle || `Slide ${idx + 1}`,
                    })
                  }
                  className="block w-full h-full cursor-zoom-in"
                  title="Klik untuk memperbesar gambar"
                >
                  <img
                    src={src}
                    alt={slide.title || `Slide beranda ${idx + 1}`}
                    onError={() =>
                      setFailedIds((prev) => ({ ...prev, [slide.id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                </button>
              )}
            </div>
          );
        })}

        {/* Prev / Next Arrows */}
        {safeSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-xs flex items-center justify-center cursor-pointer transition sm:opacity-0 sm:group-hover:opacity-100"
              aria-label="Slide sebelumnya"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-xs flex items-center justify-center cursor-pointer transition sm:opacity-0 sm:group-hover:opacity-100"
              aria-label="Slide berikutnya"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Dedicated Full-Visibility Caption Panel (never truncated or clipped) */}
      {(current.title || current.subtitle || current.link) && (
        <div className="px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black/[0.02] border-t theme-border">
          <div className="min-w-0 flex-1 space-y-1">
            {current.title && (
              <h3 className="text-base sm:text-lg font-extrabold leading-snug break-words whitespace-normal">
                {current.title}
              </h3>
            )}
            {current.subtitle && (
              <p className="text-xs sm:text-sm theme-muted leading-relaxed break-words whitespace-pre-wrap">
                {current.subtitle}
              </p>
            )}
          </div>
          {current.link && (
            <div className="shrink-0">
              {isInternalLink(current.link) && onNavigate ? (
                <button
                  type="button"
                  onClick={() => onNavigate(current.link || 'dashboard')}
                  className="px-4 py-2 rounded-xl btn-primary text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Lihat Detail <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <a
                  href={safeUrl(current.link)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl btn-primary text-xs font-bold transition inline-flex items-center gap-1.5"
                >
                  Buka Tautan <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Dot Indicators */}
      {safeSlides.length > 1 && (
        <div className="px-4 py-2.5 flex items-center justify-center gap-1.5 bg-black/[0.02] border-t theme-border">
          {safeSlides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === activeIndex
                  ? 'w-7 bg-[var(--c-secondary)]'
                  : 'w-2 bg-black/20 hover:bg-black/35'
              }`}
              aria-label={`Tampilkan slide ${idx + 1}`}
            />
          ))}
        </div>
      )}

      <ProkerImageLightbox image={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}

/**
 * Admin modal for adding, editing, reordering, and deleting Beranda slideshow items.
 */
export function SlideManagerModal({
  open,
  site,
  prokers,
  driveToken,
  onConnectDrive,
  onDriveTokenExpired,
  onSaveSlides,
  onClose,
  onToast,
}: {
  open: boolean;
  site: TcSiteSettings;
  prokers: TcProker[];
  driveToken: string | null;
  onConnectDrive: () => Promise<string | null>;
  onDriveTokenExpired: () => void;
  onSaveSlides: (nextSlides: TcHeroSlide[]) => void;
  onClose: () => void;
  onToast: ToastFn;
}) {
  const [slides, setSlides] = useState<TcHeroSlide[]>(site.heroSlides || []);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [subtitleInput, setSubtitleInput] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);
  const [uploading, setUploading] = useState<'device' | 'drive' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingSlide, setDeletingSlide] = useState<TcHeroSlide | null>(null);
  const deviceInputRef = useRef<HTMLInputElement | null>(null);
  const driveInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setSlides(site.heroSlides || []);
      setEditingId(null);
      setUrlInput('');
      setTitleInput('');
      setSubtitleInput('');
      setLinkInput('');
      setPreviewFailed(false);
    }
  }, [open, site.heroSlides]);

  const previewSrc = safeImageSrc(urlInput);

  useEffect(() => {
    setPreviewFailed(false);
  }, [previewSrc]);

  // Estimate Firestore payload footprint for `site` doc (cap 245 KB)
  const approxSiteKb = useMemo(() => {
    const serialized = JSON.stringify({ site: { ...site, heroSlides: slides } });
    return Math.round((serialized.length / 1024) * 10) / 10;
  }, [site, slides]);

  const prokerImageOptions = useMemo(() => {
    const out: { url: string; label: string }[] = [];
    const seen = new Set<string>();
    prokers.forEach((p) => {
      if (p.imageUrl && !seen.has(p.imageUrl)) {
        seen.add(p.imageUrl);
        out.push({ url: p.imageUrl, label: p.name });
      }
      (p.images || []).forEach((img) => {
        if (img.url && !seen.has(img.url)) {
          seen.add(img.url);
          out.push({ url: img.url, label: img.caption || p.name });
        }
      });
    });
    return out.slice(0, 12);
  }, [prokers]);

  const resetForm = () => {
    setEditingId(null);
    setUrlInput('');
    setTitleInput('');
    setSubtitleInput('');
    setLinkInput('');
    setPreviewFailed(false);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = safeImageSrc(urlInput);
    if (!cleaned) {
      onToast('Masukkan link gambar yang valid atau unggah foto terlebih dahulu.', 'error');
      return;
    }
    if (editingId) {
      setSlides((prev) =>
        prev.map((s) =>
          s.id === editingId
            ? {
                ...s,
                url: urlInput.trim(),
                title: titleInput.trim(),
                subtitle: subtitleInput.trim(),
                link: linkInput.trim(),
              }
            : s
        )
      );
      onToast('Slide diperbarui (klik Simpan Semua untuk menerapkan).', 'info');
    } else {
      setSlides((prev) => [
        ...prev,
        {
          id: uid('slide'),
          url: urlInput.trim(),
          title: titleInput.trim(),
          subtitle: subtitleInput.trim(),
          link: linkInput.trim(),
        },
      ]);
      onToast('Slide ditambahkan ke daftar.', 'success');
    }
    resetForm();
  };

  const handleDeviceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (approxSiteKb > 185) {
      onToast(
        'Kapasitas penyimpanan slide di Firestore hampir penuh. Gunakan Upload ke Google Drive atau hapus slide lama.',
        'error'
      );
      return;
    }
    setUploading('device');
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDim: 960,
        quality: 0.68,
        maxBytes: 42000,
      });
      setUrlInput(dataUrl);
      if (!titleInput.trim()) {
        setTitleInput(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      }
      onToast('Foto berhasil dikompresi! Klik Tambah ke Slide untuk memasukkannya.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memproses foto.', 'error');
    } finally {
      setUploading(null);
    }
  };

  const handleDriveUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading('drive');
    try {
      let token = driveToken;
      if (!token) {
        token = await onConnectDrive();
      }
      if (!token) {
        setUploading(null);
        return;
      }
      const uploaded = await uploadFileToDrive(token, file);
      const shareUrl = `https://drive.google.com/file/d/${uploaded.id}/view`;
      setUrlInput(shareUrl);
      if (!titleInput.trim()) {
        setTitleInput(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      }
      onToast(
        'Foto terunggah ke Google Drive! Pastikan izin file disetel ke "Siapa saja yang memiliki link" agar tampil untuk semua pengurus.',
        'success'
      );
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onDriveTokenExpired();
      }
      onToast(err instanceof Error ? err.message : 'Gagal mengunggah ke Google Drive.', 'error');
    } finally {
      setUploading(null);
    }
  };

  const moveSlide = (index: number, dir: -1 | 1) => {
    setSlides((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      const tmp = next[index];
      next[index] = next[target];
      next[target] = tmp;
      return next;
    });
  };

  const handleCommit = () => {
    const estBytes = JSON.stringify({ site: { ...site, heroSlides: slides } }).length;
    if (estBytes > 240000) {
      onToast(
        'Total ukuran gambar terlalu besar untuk Firestore (>240 KB). Gunakan link Google Drive untuk sebagian slide.',
        'error'
      );
      return;
    }
    onSaveSlides(slides);
    onClose();
  };

  return (
    <>
      <TcModal
        open={open}
        title="Kelola Slide Gambar Beranda"
        onClose={onClose}
        maxWidth="max-w-2xl"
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
              type="button"
              onClick={handleCommit}
              className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Simpan Semua Slide ({slides.length})
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          {/* Storage Headroom Indicator */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-black/[0.03] border theme-border">
            <span className="theme-muted">
              Penyimpanan Otomatis Firestore · <strong className="text-[var(--c-text)]">{approxSiteKb} KB</strong> / 240 KB
            </span>
            <span className={`font-bold text-[10px] px-2 py-0.5 rounded-full ${approxSiteKb > 180 ? 'bg-amber-500/20 text-amber-800' : 'bg-emerald-500/15 text-emerald-700'}`}>
              {approxSiteKb > 180 ? 'Gunakan Drive' : 'Aman'}
            </span>
          </div>

          {/* Add / Edit Slide Form */}
          <form onSubmit={handleSaveForm} className="p-4 rounded-2xl border theme-border bg-black/[0.02] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-xs">{editingId ? 'Edit Slide Terpilih' : 'Tambah Slide Baru'}</p>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-semibold theme-muted hover:underline cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploading !== null}
                onClick={() => deviceInputRef.current?.click()}
                className="px-3 py-2 rounded-xl btn-secondary text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {uploading === 'device' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                Upload dari Perangkat
              </button>
              <button
                type="button"
                disabled={uploading !== null}
                onClick={() => {
                  if (driveToken) {
                    driveInputRef.current?.click();
                  } else {
                    onConnectDrive()
                      .then((tok) => {
                        if (tok) driveInputRef.current?.click();
                      })
                      .catch((err) =>
                        onToast(err instanceof Error ? err.message : 'Gagal terhubung ke Drive.', 'error')
                      );
                  }
                }}
                className="px-3 py-2 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {uploading === 'drive' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : driveToken ? (
                  <HardDrive className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <GoogleMarkIcon />
                )}
                {driveToken ? 'Upload ke Google Drive' : 'Hubungkan & Upload Drive'}
              </button>
              <input
                ref={deviceInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={handleDeviceUpload}
              />
              <input
                ref={driveInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleDriveUpload}
              />
            </div>

            <label className="block space-y-1">
              <span className="font-semibold flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5" /> Link Gambar / Google Drive Sharing Link
              </span>
              <input
                value={urlInput.startsWith('data:image/') ? '[Gambar terkompresi dari perangkat]' : urlInput}
                onChange={(e) => {
                  if (urlInput.startsWith('data:image/') && e.target.value !== '[Gambar terkompresi dari perangkat]') {
                    setUrlInput(e.target.value);
                  } else if (!urlInput.startsWith('data:image/')) {
                    setUrlInput(e.target.value);
                  }
                }}
                placeholder="https://... atau https://drive.google.com/file/d/.../view"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>

            {previewSrc && (
              <div className="rounded-xl overflow-hidden border theme-border bg-black/[0.04] h-36 relative">
                {previewFailed ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-1 p-3 text-center">
                    <AlertCircle className="w-5 h-5 text-amber-600" />
                    <p className="text-[11px] font-semibold">Preview gagal dimuat</p>
                    <p className="text-[10px] theme-muted">
                      Cek kembali link gambar atau ubah akses file Google Drive menjadi &ldquo;Siapa saja yang memiliki link&rdquo;.
                    </p>
                  </div>
                ) : (
                  <img
                    src={previewSrc}
                    alt="Preview slide"
                    onError={() => setPreviewFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="font-semibold">Judul Slide (opsional)</span>
                <input
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Contoh: Kegiatan Pendikab 2026"
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Link Tombol (opsional)</span>
                <input
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="proker atau https://..."
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold">Keterangan Singkat (opsional)</span>
              <input
                value={subtitleInput}
                onChange={(e) => setSubtitleInput(e.target.value)}
                placeholder="Deskripsi singkat foto yang tampil di bawah judul..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingId ? 'Perbarui Slide' : 'Tambah ke Slide'}
              </button>
            </div>

            {prokerImageOptions.length > 0 && !editingId && (
              <div className="pt-2 border-t theme-border space-y-1.5">
                <p className="text-[11px] font-semibold theme-muted">Atau ambil cepat dari foto Program Kerja:</p>
                <div className="flex flex-wrap gap-1.5">
                  {prokerImageOptions.map((opt, idx) => (
                    <button
                      key={`${opt.url}-${idx}`}
                      type="button"
                      onClick={() => {
                        setUrlInput(opt.url);
                        if (!titleInput.trim()) setTitleInput(opt.label);
                      }}
                      className="px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 text-[11px] font-semibold cursor-pointer truncate max-w-[180px]"
                    >
                      + {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>

          {/* Existing Slides List */}
          <div className="space-y-2">
            <p className="font-bold text-xs">Daftar Slide Aktif ({slides.length})</p>
            {slides.length === 0 ? (
              <p className="text-xs theme-muted py-4 text-center border border-dashed theme-border rounded-2xl">
                Belum ada slide. Tambahkan gambar di atas lalu klik Simpan Semua Slide.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {slides.map((s, idx) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-3 p-2.5 rounded-2xl border theme-border bg-black/[0.02]"
                  >
                    <div className="w-20 h-12 rounded-xl overflow-hidden bg-black/10 shrink-0 border theme-border">
                      <img
                        src={safeImageSrc(s.url)}
                        alt={s.title || `Slide ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-xs truncate">
                        {s.title || `Slide ${idx + 1}`}
                      </p>
                      <p className="text-[11px] theme-muted truncate">
                        {s.subtitle || (s.url.startsWith('data:') ? 'Foto dari perangkat' : s.url)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSlide(idx, -1)}
                        className="p-1.5 rounded-lg border theme-border hover:bg-black/5 disabled:opacity-30 cursor-pointer"
                        title="Geser ke atas"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === slides.length - 1}
                        onClick={() => moveSlide(idx, 1)}
                        className="p-1.5 rounded-lg border theme-border hover:bg-black/5 disabled:opacity-30 cursor-pointer"
                        title="Geser ke bawah"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(s.id);
                          setUrlInput(s.url);
                          setTitleInput(s.title || '');
                          setSubtitleInput(s.subtitle || '');
                          setLinkInput(s.link || '');
                        }}
                        className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                        title="Edit slide"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingSlide(s)}
                        className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                        title="Hapus slide"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </TcModal>

      <TcConfirmDialog
        open={Boolean(deletingSlide)}
        title="Hapus Slide"
        message={`Hapus slide "${deletingSlide?.title || 'tanpa judul'}" dari Beranda?`}
        confirmLabel="Hapus"
        onCancel={() => setDeletingSlide(null)}
        onConfirm={() => {
          if (deletingSlide) {
            setSlides((prev) => prev.filter((x) => x.id !== deletingSlide.id));
            if (editingId === deletingSlide.id) resetForm();
          }
          setDeletingSlide(null);
        }}
      />
    </>
  );
}
