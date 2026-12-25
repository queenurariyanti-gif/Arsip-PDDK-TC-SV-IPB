import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createDriveFolder,
  deleteDriveFile,
  DriveAuthError,
  extractDriveFileId,
  extractDriveFolderId,
  formatDriveFileSize,
  getDriveFileMeta,
  isFolderMime,
  isImageMime,
  listDriveFolderFiles,
  listUserDriveFolders,
  safeImageSrc,
  toDirectImageUrl,
  uploadFileToDrive,
  type DriveFileItem,
} from '../../lib/googleDrive';
import { safeUrl, uid } from '../../tcData';
import type {
  TcProker,
  TcProkerEvaluation,
  TcProkerImage,
  TcToast,
} from '../../tcTypes';
import { GoogleMarkIcon } from './TcBirthdayCalendarPanel';
import { TcConfirmDialog, TcModal } from './TcUi';

export function ProkerCoverBanner({
  proker,
  onPreview,
}: {
  proker: TcProker;
  onPreview: (url: string, caption: string) => void;
}) {
  const rawUrl = (proker.imageUrl || '').trim();
  const driveId = extractDriveFileId(rawUrl);
  const candidates = [
    toDirectImageUrl(rawUrl),
    driveId ? `https://lh3.googleusercontent.com/d/${driveId}=w1200` : '',
  ].filter(Boolean);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [rawUrl]);

  if (!rawUrl) return null;

  const currentSrc = candidates[attempt] || '';
  if (!currentSrc) {
    return (
      <div className="w-full p-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0 text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="truncate font-semibold">
            Gambar cover tersimpan, tetapi gagal dimuat{driveId ? ' (cek izin Drive: "Siapa saja yang memiliki link")' : ''}.
          </span>
        </div>
        <a
          href={safeUrl(rawUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-amber-500/30 font-bold text-amber-900 inline-flex items-center gap-1 shrink-0"
        >
          Buka Gambar <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onPreview(currentSrc, proker.name)}
      className="block w-full h-44 -mx-0 rounded-2xl overflow-hidden border theme-border bg-black/[0.04] cursor-zoom-in group relative"
      title="Klik untuk memperbesar gambar"
    >
      <img
        src={safeImageSrc(currentSrc)}
        alt={proker.name}
        referrerPolicy="no-referrer"
        onError={() => setAttempt((n) => n + 1)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-black/55 text-white text-[10px] font-semibold backdrop-blur-xs opacity-0 group-hover:opacity-100 transition">
        Perbesar
      </span>
    </button>
  );
}

export function ProkerImageLightbox({
  image,
  onClose,
}: {
  image: { url: string; caption: string } | null;
  onClose: () => void;
}) {
  if (!image) return null;
  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="self-end p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          aria-label="Tutup gambar"
        >
          <X className="w-5 h-5" />
        </button>
        <img
          src={safeImageSrc(image.url)}
          alt={image.caption}
          className="max-h-[78vh] w-auto rounded-2xl shadow-2xl object-contain bg-black/30"
        />
        {image.caption && (
          <p className="text-xs font-semibold text-white/90 text-center px-3 py-1 rounded-full bg-white/10">
            {image.caption}
          </p>
        )}
      </div>
    </div>
  );
}

export function ProkerEvalModal({
  open,
  proker,
  isAdmin,
  onClose,
  onSaveEvaluation,
}: {
  open: boolean;
  proker: TcProker | null;
  isAdmin: boolean;
  onClose: () => void;
  onSaveEvaluation: (prokerId: string, evalData: TcProkerEvaluation) => void;
}) {
  const [form, setForm] = useState<TcProkerEvaluation>({
    score: 0,
    participants: '',
    achievements: '',
    issues: '',
    recommendations: '',
    evalLink: '',
  });

  useEffect(() => {
    if (!proker) return;
    setForm({
      score: proker.evaluation?.score || 0,
      participants: proker.evaluation?.participants || '',
      achievements: proker.evaluation?.achievements || '',
      issues: proker.evaluation?.issues || '',
      recommendations: proker.evaluation?.recommendations || '',
      evalLink: proker.evaluation?.evalLink || '',
      updatedAt: proker.evaluation?.updatedAt,
    });
  }, [proker, open]);

  if (!proker) return null;

  const hasContent = Boolean(
    form.score > 0 ||
      form.participants ||
      form.achievements ||
      form.issues ||
      form.recommendations ||
      form.evalLink
  );

  return (
    <TcModal
      open={open}
      title={`Evaluasi · ${proker.name}`}
      onClose={onClose}
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
          >
            {isAdmin ? 'Batal' : 'Tutup'}
          </button>
          {isAdmin && (
            <button
              type="submit"
              form="proker-eval-form"
              className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Simpan Evaluasi
            </button>
          )}
        </>
      }
    >
      {!isAdmin && !hasContent ? (
        <div className="p-6 text-center text-xs theme-muted rounded-2xl border theme-border bg-black/[0.02]">
          Belum ada catatan evaluasi untuk program kerja <strong>{proker.name}</strong>.
        </div>
      ) : (
        <form
          id="proker-eval-form"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveEvaluation(proker.id, {
              ...form,
              updatedAt: new Date().toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            });
            onClose();
          }}
          className="space-y-4 text-xs"
        >
          {/* Rating Stars */}
          <div className="p-3.5 rounded-2xl border theme-border bg-black/[0.02] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">Skor Keberhasilan Proker</p>
              <p className="text-[11px] theme-muted">
                {form.score > 0 ? `${form.score} dari 5 bintang` : 'Belum diberi nilai'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => setForm({ ...form, score: form.score === star ? 0 : star })}
                  className={`p-1 transition ${isAdmin ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
                  title={`${star} bintang`}
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= form.score
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-black/20'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold">Jumlah Peserta / Capaian Target</span>
            <input
              disabled={!isAdmin}
              value={form.participants}
              onChange={(e) => setForm({ ...form, participants: e.target.value })}
              placeholder="Contoh: 120 peserta (target 100 · tercapai 120%)"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent disabled:opacity-75"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-emerald-700">Keberhasilan / Hal yang Berjalan Baik</span>
            <textarea
              disabled={!isAdmin}
              rows={3}
              value={form.achievements}
              onChange={(e) => setForm({ ...form, achievements: e.target.value })}
              placeholder="Apa yang sudah berjalan lancar dan patut dipertahankan?"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent disabled:opacity-75"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-amber-700">Kendala &amp; Catatan Evaluasi</span>
            <textarea
              disabled={!isAdmin}
              rows={3}
              value={form.issues}
              onChange={(e) => setForm({ ...form, issues: e.target.value })}
              placeholder="Hambatan teknis, waktu, koordinasi, atau anggaran yang perlu dicatat..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent disabled:opacity-75"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[var(--c-secondary)]">Saran &amp; Rekomendasi Periode Berikutnya</span>
            <textarea
              disabled={!isAdmin}
              rows={3}
              value={form.recommendations}
              onChange={(e) => setForm({ ...form, recommendations: e.target.value })}
              placeholder="Perbaikan konkret untuk panitia tahun depan..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent disabled:opacity-75"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold">Tautan LPJ / Rekap Kuesioner Evaluasi</span>
            <div className="flex gap-2">
              <input
                disabled={!isAdmin}
                value={form.evalLink}
                onChange={(e) => setForm({ ...form, evalLink: e.target.value })}
                placeholder="https://drive.google.com/..."
                className="flex-1 px-3 py-2 rounded-xl border theme-border bg-transparent disabled:opacity-75"
              />
              {form.evalLink && (
                <a
                  href={safeUrl(form.evalLink)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl border theme-border hover:bg-black/5 flex items-center gap-1 font-semibold shrink-0"
                >
                  Buka <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </label>

          {form.updatedAt && (
            <p className="text-[10px] theme-muted text-right">
              Terakhir diperbarui: {form.updatedAt}
            </p>
          )}
        </form>
      )}
    </TcModal>
  );
}

export function ProkerDocsDriveModal({
  open,
  proker,
  isAdmin,
  driveToken,
  userEmail,
  onConnectDrive,
  onDriveTokenExpired,
  onUpdateProker,
  onPreviewImage,
  onClose,
  onToast,
}: {
  open: boolean;
  proker: TcProker | null;
  isAdmin: boolean;
  driveToken: string | null;
  userEmail: string;
  onConnectDrive: () => Promise<string | null>;
  onDriveTokenExpired: () => void;
  onUpdateProker: (updated: TcProker) => void;
  onPreviewImage: (url: string, caption: string) => void;
  onClose: () => void;
  onToast: (msg: string, type?: TcToast['type']) => void;
}) {
  const [connecting, setConnecting] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyFolder, setBusyFolder] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [folderUrlDraft, setFolderUrlDraft] = useState('');
  const [currentFolderName, setCurrentFolderName] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);

  // Folder picker view
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [driveFolders, setDriveFolders] = useState<DriveFileItem[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);

  // Confirm delete from Google Drive
  const [deletingDriveFile, setDeletingDriveFile] = useState<DriveFileItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeFolderId = extractDriveFolderId(proker?.driveFolderUrl || '');

  useEffect(() => {
    if (!open || !proker) return;
    setFolderUrlDraft(proker.driveFolderUrl || '');
    setErrorText(null);
    setPickerOpen(false);
  }, [open, proker]);

  const loadFolderContents = async (token: string, folderId: string) => {
    setLoadingFiles(true);
    setErrorText(null);
    try {
      const [meta, items] = await Promise.all([
        getDriveFileMeta(token, folderId).catch(() => null),
        listDriveFolderFiles(token, folderId),
      ]);
      setCurrentFolderName(meta?.name || 'Folder Dokumentasi PDDK');
      setFiles(items);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setErrorText(err.message);
        onDriveTokenExpired();
      } else {
        setErrorText(
          err instanceof Error ? err.message : 'Gagal memuat isi folder Google Drive.'
        );
      }
      setFiles([]);
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    if (!open || !proker || !driveToken || !activeFolderId) {
      setFiles([]);
      setCurrentFolderName('');
      return;
    }
    void loadFolderContents(driveToken, activeFolderId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, proker?.id, driveToken, activeFolderId]);

  const loadDriveFolders = async (queryText: string) => {
    if (!driveToken) return;
    setLoadingFolders(true);
    setErrorText(null);
    try {
      const list = await listUserDriveFolders(driveToken, queryText);
      setDriveFolders(list);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setErrorText(err.message);
        onDriveTokenExpired();
      } else {
        setErrorText(
          err instanceof Error ? err.message : 'Gagal memuat daftar folder Google Drive.'
        );
      }
    } finally {
      setLoadingFolders(false);
    }
  };

  const handleConnect = async () => {
    setConnecting(true);
    setErrorText(null);
    try {
      const token = await onConnectDrive();
      if (!token) {
        setErrorText('Izin akses Google Drive belum diterima. Coba klik hubungkan lagi.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorText('Gagal menghubungkan Google Drive. Pastikan pop-up diizinkan.');
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleCreateFolderForProker = async () => {
    if (!proker || !driveToken) return;
    setBusyFolder(true);
    setErrorText(null);
    try {
      const folder = await createDriveFolder(
        driveToken,
        `Dokumentasi PDDK - ${proker.name}`
      );
      const url = folder.webViewLink || `https://drive.google.com/drive/folders/${folder.id}`;
      setFolderUrlDraft(url);
      onUpdateProker({ ...proker, driveFolderUrl: url });
      onToast(`Folder "${folder.name}" berhasil dibuat di Google Drive!`, 'success');
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setErrorText(err.message);
        onDriveTokenExpired();
      } else {
        setErrorText(err instanceof Error ? err.message : 'Gagal membuat folder Google Drive.');
      }
    } finally {
      setBusyFolder(false);
    }
  };

  const handleSaveFolderLink = () => {
    if (!proker) return;
    const trimmed = folderUrlDraft.trim();
    onUpdateProker({ ...proker, driveFolderUrl: trimmed });
    onToast(
      trimmed
        ? 'Folder Dokumentasi PDDK berhasil ditautkan!'
        : 'Tautan folder Dokumentasi PDDK dihapus.',
      trimmed ? 'success' : 'info'
    );
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !proker || !driveToken) return;
    if (!activeFolderId) {
      onToast('Buat atau pilih folder Google Drive terlebih dahulu.', 'error');
      return;
    }
    setUploading(true);
    setErrorText(null);
    try {
      const uploadedItems: DriveFileItem[] = [];
      for (const file of Array.from(fileList)) {
        const saved = await uploadFileToDrive(driveToken, file, activeFolderId);
        uploadedItems.push(saved);
      }
      setFiles((prev) => [...uploadedItems, ...prev]);

      // Automatically attach uploaded images to the proker's gallery & cover if empty
      const uploadedImages: TcProkerImage[] = uploadedItems
        .filter((f) => isImageMime(f.mimeType))
        .map((f) => ({
          id: uid('img'),
          url: `https://drive.google.com/thumbnail?id=${f.id}&sz=w1200`,
          caption: f.name,
          driveFileId: f.id,
        }));
      if (uploadedImages.length > 0 && isAdmin) {
        const nextImages = [...(proker.images || []), ...uploadedImages];
        onUpdateProker({
          ...proker,
          imageUrl: proker.imageUrl || uploadedImages[0].url,
          images: nextImages,
        });
      }
      onToast(`${uploadedItems.length} berkas berhasil diunggah ke Google Drive!`, 'success');
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setErrorText(err.message);
        onDriveTokenExpired();
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal mengunggah berkas ke Google Drive.';
        setErrorText(msg);
        onToast(msg, 'error');
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmDeleteDriveFile = async () => {
    if (!deletingDriveFile || !driveToken) {
      setDeletingDriveFile(null);
      return;
    }
    const target = deletingDriveFile;
    setDeletingDriveFile(null);
    try {
      await deleteDriveFile(driveToken, target.id);
      setFiles((prev) => prev.filter((f) => f.id !== target.id));
      if (proker && isAdmin) {
        const filteredGallery = (proker.images || []).filter(
          (img) => img.driveFileId !== target.id
        );
        const clearCover =
          proker.imageUrl && proker.imageUrl.includes(target.id) ? '' : proker.imageUrl;
        onUpdateProker({ ...proker, images: filteredGallery, imageUrl: clearCover });
      }
      onToast(`"${target.name}" dihapus dari Google Drive.`, 'info');
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setErrorText(err.message);
        onDriveTokenExpired();
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal menghapus file di Google Drive.';
        setErrorText(msg);
        onToast(msg, 'error');
      }
    }
  };

  if (!proker) return null;

  const gallery = proker.images || [];

  return (
    <TcModal
      open={open}
      title={`Dokumentasi PDDK · ${proker.name}`}
      onClose={onClose}
      maxWidth="max-w-3xl"
      footer={
        <div className="flex flex-wrap items-center justify-between w-full gap-2">
          {proker.driveFolderUrl ? (
            <a
              href={safeUrl(proker.driveFolderUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5"
            >
              Buka di Google Drive <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Selesai
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Saved Proker Gallery Preview */}
        {gallery.length > 0 && (
          <div className="space-y-2">
            <p className="font-bold text-[11px] uppercase tracking-wider theme-muted">
              Galeri Foto Proker ({gallery.length})
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {gallery.map((img) => {
                const direct = toDirectImageUrl(img.url);
                return (
                  <div
                    key={img.id}
                    className="relative group rounded-xl overflow-hidden border theme-border aspect-video bg-black/[0.04]"
                  >
                    <button
                      type="button"
                      onClick={() => onPreviewImage(direct, img.caption || proker.name)}
                      className="w-full h-full block cursor-zoom-in"
                    >
                      <img
                        src={safeImageSrc(direct)}
                        alt={img.caption || proker.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProker({
                            ...proker,
                            images: gallery.filter((x) => x.id !== img.id),
                          })
                        }
                        className="absolute top-1 right-1 p-1 rounded-md bg-black/65 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                        title="Hapus dari galeri proker"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Folder URL Setup (Admin) */}
        {isAdmin && (
          <div className="p-3.5 rounded-2xl border theme-border bg-black/[0.02] space-y-2">
            <p className="font-bold text-xs">Tautan Folder Google Drive Dokumentasi PDDK</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={folderUrlDraft}
                onChange={(e) => setFolderUrlDraft(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
                className="flex-1 px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
              <button
                type="button"
                onClick={handleSaveFolderLink}
                className="px-4 py-2 rounded-xl btn-secondary font-bold shrink-0 cursor-pointer"
              >
                Simpan Link
              </button>
            </div>
          </div>
        )}

        {/* Google Drive Connection Gate */}
        {!driveToken ? (
          <div className="p-5 rounded-2xl border border-[var(--c-secondary)]/30 bg-[var(--c-secondary)]/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-extrabold text-sm">Hubungkan Google Drive</p>
              <p className="text-[11px] theme-muted leading-relaxed">
                Hubungkan akun Google kamu untuk melihat isi folder dokumentasi PDDK secara langsung, memilih folder Drive, dan mengunggah foto atau berkas langsung ke Google Drive.
              </p>
              {errorText && (
                <p className="text-[11px] text-[#BA0001] font-semibold flex items-center gap-1 pt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {errorText}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={connecting}
              onClick={() => void handleConnect()}
              className="px-4 py-2.5 rounded-xl bg-white text-[#1f1f1f] border border-[#dadce0] hover:bg-[#f8f9fa] shadow-xs text-xs font-semibold flex items-center justify-center gap-2.5 shrink-0 cursor-pointer disabled:opacity-60"
            >
              {connecting ? (
                <Loader2 className="w-4 h-4 animate-spin text-[var(--c-secondary)]" />
              ) : (
                <GoogleMarkIcon />
              )}
              <span>{connecting ? 'Menghubungkan...' : 'Hubungkan Google Drive'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Connected Drive Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b theme-border">
              <div className="min-w-0">
                <p className="font-bold flex items-center gap-1.5">
                  <Folder className="w-4 h-4 text-[var(--c-secondary)]" />
                  <span className="truncate">
                    {activeFolderId ? currentFolderName || 'Folder Terhubung' : 'Belum ada folder dipilih'}
                  </span>
                </p>
                <p className="text-[10px] theme-muted truncate">
                  Terhubung sebagai {userEmail || 'Akun Google'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPickerOpen((v) => !v);
                        if (!pickerOpen) void loadDriveFolders(pickerQuery);
                      }}
                      className="px-2.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Folder className="w-3.5 h-3.5" /> Pilih Folder
                    </button>
                    <button
                      type="button"
                      disabled={busyFolder}
                      onClick={() => void handleCreateFolderForProker()}
                      className="px-2.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      {busyFolder ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FolderPlus className="w-3.5 h-3.5" />
                      )}
                      Buat Folder Baru
                    </button>
                  </>
                )}
                {activeFolderId && (
                  <>
                    <button
                      type="button"
                      disabled={loadingFiles}
                      onClick={() => void loadFolderContents(driveToken, activeFolderId)}
                      className="px-2.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                      Segarkan
                    </button>
                    {isAdmin && (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept="image/*,application/pdf,video/*"
                          className="hidden"
                          onChange={(e) => void handleUploadFiles(e.target.files)}
                        />
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl btn-primary font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          {uploading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          {uploading ? 'Mengunggah...' : 'Upload ke Drive'}
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            {errorText && (
              <div className="p-3 rounded-xl border border-[#BA0001]/30 bg-[#BA0001]/8 text-[#BA0001] flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {errorText}
                </span>
                <button
                  type="button"
                  onClick={() => void handleConnect()}
                  className="px-3 py-1 rounded-lg bg-white text-[#1f1f1f] border border-[#dadce0] text-[11px] font-bold cursor-pointer"
                >
                  Hubungkan Ulang
                </button>
              </div>
            )}

            {/* Folder Picker */}
            {pickerOpen && (
              <div className="p-3.5 rounded-2xl border-2 border-[var(--c-secondary)]/40 bg-[var(--c-secondary)]/[0.04] space-y-2.5">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={pickerQuery}
                      onChange={(e) => setPickerQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void loadDriveFolders(pickerQuery);
                        }
                      }}
                      placeholder="Cari folder di Google Drive..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border theme-border bg-transparent"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadDriveFolders(pickerQuery)}
                    className="px-3 py-1.5 rounded-xl btn-secondary font-bold cursor-pointer"
                  >
                    Cari
                  </button>
                </div>
                {loadingFolders ? (
                  <p className="text-[11px] theme-muted py-2 text-center">Memuat folder Google Drive...</p>
                ) : driveFolders.length === 0 ? (
                  <p className="text-[11px] theme-muted py-2 text-center">
                    Tidak ada folder ditemukan di Google Drive.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {driveFolders.map((folder) => (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => {
                          const url =
                            folder.webViewLink ||
                            `https://drive.google.com/drive/folders/${folder.id}`;
                          setFolderUrlDraft(url);
                          onUpdateProker({ ...proker, driveFolderUrl: url });
                          setPickerOpen(false);
                          onToast(`Folder "${folder.name}" dipilih!`, 'success');
                        }}
                        className="p-2 rounded-xl border theme-border hover:bg-black/5 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <Folder className="w-4 h-4 text-[var(--c-secondary)] shrink-0" />
                        <span className="truncate font-semibold">{folder.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Live Drive Folder Files */}
            {!activeFolderId ? (
              <div className="p-8 text-center rounded-2xl border border-dashed theme-border space-y-2">
                <Folder className="w-8 h-8 theme-muted mx-auto opacity-60" />
                <p className="font-bold">Folder Dokumentasi PDDK belum ditautkan</p>
                <p className="text-[11px] theme-muted">
                  {isAdmin
                    ? 'Tempel link folder Google Drive di atas, pilih folder yang sudah ada, atau klik "Buat Folder Baru".'
                    : 'Pengurus belum menautkan folder Google Drive untuk program kerja ini.'}
                </p>
              </div>
            ) : loadingFiles ? (
              <div className="grid sm:grid-cols-3 gap-2.5">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-32 rounded-2xl bg-black/[0.05] animate-pulse"
                  />
                ))}
              </div>
            ) : files.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed theme-border space-y-2">
                <ImageIcon className="w-8 h-8 theme-muted mx-auto opacity-60" />
                <p className="font-bold">Folder Google Drive masih kosong</p>
                <p className="text-[11px] theme-muted">
                  {isAdmin
                    ? 'Klik "Upload ke Drive" untuk mengunggah foto atau berkas dokumentasi PDDK pertama.'
                    : 'Belum ada file dokumentasi di folder ini.'}
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
                {files.map((file) => {
                  const isImg = isImageMime(file.mimeType);
                  const isFolder = isFolderMime(file.mimeType);
                  const directThumb = isImg
                    ? `https://drive.google.com/thumbnail?id=${file.id}&sz=w800`
                    : '';
                  return (
                    <div
                      key={file.id}
                      className="rounded-xl border theme-border overflow-hidden bg-black/[0.02] flex flex-col"
                    >
                      {isImg ? (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewImage(
                              `https://drive.google.com/thumbnail?id=${file.id}&sz=w1600`,
                              file.name
                            )
                          }
                          className="h-28 w-full bg-black/[0.04] overflow-hidden cursor-zoom-in"
                        >
                          <img
                            src={safeImageSrc(directThumb)}
                            alt={file.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="h-20 flex items-center justify-center bg-black/[0.04]">
                          {isFolder ? (
                            <Folder className="w-7 h-7 text-[var(--c-secondary)]" />
                          ) : (
                            <FileText className="w-7 h-7 theme-muted" />
                          )}
                        </div>
                      )}
                      <div className="p-2.5 space-y-1.5 flex-1 flex flex-col justify-between">
                        <div className="min-w-0">
                          <p className="font-bold text-[11px] truncate" title={file.name}>
                            {file.name}
                          </p>
                          <p className="text-[10px] theme-muted">
                            {isFolder
                              ? 'Folder'
                              : formatDriveFileSize(file.size) || file.mimeType.split('/')[1] || 'File'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1 pt-1">
                          {file.webViewLink && (
                            <a
                              href={safeUrl(file.webViewLink)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-0.5 rounded-md border theme-border hover:bg-black/5 text-[10px] font-semibold"
                            >
                              Buka
                            </a>
                          )}
                          {isImg && isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                const imgUrl = `https://drive.google.com/thumbnail?id=${file.id}&sz=w1200`;
                                const alreadyInGallery = (proker.images || []).some(
                                  (x) => x.driveFileId === file.id
                                );
                                onUpdateProker({
                                  ...proker,
                                  imageUrl: imgUrl,
                                  images: alreadyInGallery
                                    ? proker.images
                                    : [
                                        ...(proker.images || []),
                                        {
                                          id: uid('img'),
                                          url: imgUrl,
                                          caption: file.name,
                                          driveFileId: file.id,
                                        },
                                      ],
                                });
                                onToast(`"${file.name}" dijadikan gambar utama ${proker.name}!`, 'success');
                              }}
                              className="px-2 py-0.5 rounded-md btn-secondary text-[10px] font-bold cursor-pointer"
                            >
                              Jadikan Cover
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeletingDriveFile(file)}
                              className="p-1 rounded-md text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer ml-auto"
                              title="Hapus file dari Google Drive"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <TcConfirmDialog
        open={!!deletingDriveFile}
        title="Hapus Berkas dari Google Drive?"
        message={`Berkas "${deletingDriveFile?.name || ''}" akan dihapus dari Google Drive kamu dan tautannya di galeri proker ini akan dilepas.`}
        confirmLabel="Ya, Hapus dari Drive"
        danger
        onCancel={() => setDeletingDriveFile(null)}
        onConfirm={() => void handleConfirmDeleteDriveFile()}
      />
    </TcModal>
  );
}
