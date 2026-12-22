import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  DriveAuthError,
  safeImageSrc,
  uploadFileToDrive,
} from '../../lib/googleDrive';
import { extractSectionPayload, MAX_SECTION_BYTES } from '../../lib/tcCloudSync';
import type { TcArchiveState, TcToast } from '../../tcTypes';

type ToastFn = (msg: string, type?: TcToast['type']) => void;

export function MemberAvatar({
  name,
  photoUrl,
  sizeClass = 'w-11 h-11',
  textClass = 'text-xs',
  roundedClass = 'rounded-2xl',
  toneClass = 'btn-secondary',
  onPreview,
}: {
  name: string;
  photoUrl?: string;
  sizeClass?: string;
  textClass?: string;
  roundedClass?: string;
  toneClass?: string;
  onPreview?: (url: string, caption: string) => void;
}) {
  const [failed, setFailed] = useState(false);
  const src = safeImageSrc(photoUrl || '');

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initials = (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (src && !failed) {
    if (onPreview) {
      return (
        <button
          type="button"
          onClick={() => onPreview(src, name)}
          className={`${sizeClass} ${roundedClass} overflow-hidden border theme-border shrink-0 bg-black/[0.04] cursor-zoom-in shadow-xs`}
          title={`Lihat foto ${name}`}
        >
          <img
            src={src}
            alt={name}
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        </button>
      );
    }
    return (
      <div
        className={`${sizeClass} ${roundedClass} overflow-hidden border theme-border shrink-0 bg-black/[0.04] shadow-xs`}
      >
        <img
          src={src}
          alt={name}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} ${roundedClass} ${toneClass} flex items-center justify-center font-extrabold shrink-0 shadow-xs ${textClass}`}
    >
      {initials || '?'}
    </div>
  );
}

export function MembersStorageBar({ state }: { state: TcArchiveState }) {
  const { bytes, kb, pct } = useMemo(() => {
    const len = extractSectionPayload(state, 'members').length;
    return {
      bytes: len,
      kb: Math.round(len / 1024),
      pct: Math.min(100, Math.round((len / MAX_SECTION_BYTES) * 100)),
    };
  }, [state]);

  const isWarn = bytes > 170000;
  const isDanger = bytes > 215000;

  return (
    <div className="space-y-1 pt-1">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="theme-muted">
          Kapasitas data Pengurus, Birthday &amp; STNK (cloud)
        </span>
        <span
          className={`font-bold tabular-nums ${
            isDanger ? 'text-[#BA0001]' : isWarn ? 'text-amber-700' : 'theme-muted'
          }`}
        >
          {kb} / 245 KB ({pct}%)
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-black/8 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isDanger ? 'bg-[#BA0001]' : isWarn ? 'bg-amber-500' : 'bg-emerald-500'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {isWarn && (
        <p className="text-[10px] text-amber-800 leading-snug">
          Kapasitas mulai penuh — gunakan tombol <strong>Upload ke Drive</strong> agar foto tersimpan aman tanpa membebani database.
        </p>
      )}
    </div>
  );
}

export function MemberPhotoPicker({
  label = 'Foto',
  value,
  onChange,
  state,
  driveToken,
  onConnectDrive,
  onDriveTokenExpired,
  onToast,
  maxDim = 320,
  maxBytes = 22000,
}: {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  state?: TcArchiveState;
  driveToken?: string | null;
  onConnectDrive?: () => Promise<string | null>;
  onDriveTokenExpired?: () => void;
  onToast?: ToastFn;
  maxDim?: number;
  maxBytes?: number;
}) {
  const [busyDevice, setBusyDevice] = useState(false);
  const [busyDrive, setBusyDrive] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const deviceInputRef = useRef<HTMLInputElement | null>(null);
  const driveInputRef = useRef<HTMLInputElement | null>(null);

  const previewSrc = safeImageSrc(value);
  const isDataUri = value.startsWith('data:image/');

  useEffect(() => {
    setPreviewFailed(false);
  }, [previewSrc]);

  const handleDeviceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyDevice(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDim,
        quality: 0.72,
        maxBytes,
      });
      onChange(dataUrl);
      onToast?.('Foto dari perangkat berhasil dimuat & dikompresi!', 'success');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Gagal memproses foto.', 'error');
    } finally {
      setBusyDevice(false);
    }
  };

  const handleDriveClick = async () => {
    if (driveToken) {
      driveInputRef.current?.click();
      return;
    }
    if (!onConnectDrive) {
      onToast?.('Fitur koneksi Google Drive belum tersedia.', 'error');
      return;
    }
    setBusyDrive(true);
    try {
      const tok = await onConnectDrive();
      if (tok) {
        driveInputRef.current?.click();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        onToast?.('Gagal menghubungkan Google Drive.', 'error');
      }
    } finally {
      setBusyDrive(false);
    }
  };

  const handleDriveFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !driveToken) return;
    setBusyDrive(true);
    try {
      const uploaded = await uploadFileToDrive(driveToken, file);
      const url = uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`;
      onChange(url);
      onToast?.(
        'Foto diunggah ke Google Drive! Pastikan izin file diatur ke "Siapa saja yang memiliki link".',
        'success'
      );
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onDriveTokenExpired?.();
        onToast?.(err.message, 'error');
      } else {
        onToast?.(err instanceof Error ? err.message : 'Gagal mengunggah ke Google Drive.', 'error');
      }
    } finally {
      setBusyDrive(false);
    }
  };

  return (
    <div className="space-y-2 p-3 rounded-2xl border theme-border bg-black/[0.02]">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-xs">{label}</span>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[11px] font-semibold text-[#BA0001] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" /> Hapus Foto
          </button>
        )}
      </div>

      <div className="flex items-start gap-3">
        {/* Live Preview */}
        <div className="w-16 h-16 rounded-2xl border theme-border bg-black/[0.04] overflow-hidden flex items-center justify-center shrink-0">
          {previewSrc && !previewFailed ? (
            <img
              src={previewSrc}
              alt="Preview foto"
              onError={() => setPreviewFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <ImageIcon className="w-6 h-6 theme-muted opacity-50" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={busyDevice || busyDrive}
              onClick={() => deviceInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-xl btn-secondary text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busyDevice ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              Upload Perangkat
            </button>
            {onConnectDrive && (
              <button
                type="button"
                disabled={busyDevice || busyDrive}
                onClick={() => void handleDriveClick()}
                className="px-2.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busyDrive ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <HardDrive className="w-3.5 h-3.5" />
                )}
                {driveToken ? 'Upload ke Drive' : 'Hubungkan Drive'}
              </button>
            )}
          </div>

          <input
            value={isDataUri ? '[Foto diunggah dari perangkat]' : value}
            onChange={(e) => {
              const next = e.target.value;
              if (isDataUri && next === '[Foto diunggah dari perangkat]') return;
              onChange(next);
            }}
            placeholder="Atau tempel URL gambar / link Google Drive..."
            className="w-full px-3 py-1.5 rounded-xl border theme-border bg-transparent text-xs"
          />

          <input
            ref={deviceInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={handleDeviceFile}
          />
          <input
            ref={driveInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={handleDriveFile}
          />
        </div>
      </div>

      {previewFailed && value.trim() && (
        <div className="flex items-start gap-1.5 text-[10px] text-amber-800 bg-amber-500/12 border border-amber-500/25 rounded-xl px-2.5 py-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <p>
            Gambar dari link ini gagal dimuat. Jika memakai Google Drive, pastikan akses berbagi diatur ke{' '}
            <strong>&quot;Siapa saja yang memiliki link&quot;</strong>.
          </p>
        </div>
      )}

      {state && <MembersStorageBar state={state} />}
    </div>
  );
}
