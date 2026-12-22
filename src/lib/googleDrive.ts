const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export class DriveAuthError extends Error {
  constructor(message = 'Sesi akses Google Drive berakhir. Silakan hubungkan ulang.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  webViewLink?: string;
  webContentLink?: string;
  modifiedTime?: string;
  size?: string;
  parents?: string[];
}

export function extractDriveFolderId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  const folderMatch = /\/folders\/([a-zA-Z0-9_-]{10,})/.exec(trimmed);
  if (folderMatch) return folderMatch[1];
  const idParamMatch = /[?&]id=([a-zA-Z0-9_-]{10,})/.exec(trimmed);
  if (idParamMatch) return idParamMatch[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed) && !trimmed.includes('/')) return trimmed;
  return null;
}

export function extractDriveFileId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  const fileMatch = /\/file\/d\/([a-zA-Z0-9_-]{10,})/.exec(trimmed);
  if (fileMatch) return fileMatch[1];
  const openIdMatch = /[?&]id=([a-zA-Z0-9_-]{10,})/.exec(trimmed);
  if (openIdMatch && !trimmed.includes('/folders/')) return openIdMatch[1];
  return null;
}

/**
 * Converts Google Drive sharing links into direct embeddable image thumbnails
 * so cover photos and gallery items render cleanly in <img> tags.
 */
export function toDirectImageUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^data:image\//i.test(trimmed)) return trimmed;
  const fileId = extractDriveFileId(trimmed);
  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`;
  }
  return trimmed;
}

/**
 * Validates image src safely for <img> tags. Allows https/http URLs,
 * same-origin relative paths, Google Drive sharing links (auto-converted),
 * and base64 raster data URIs (png/jpeg/webp/gif) while rejecting svg/script URIs.
 */
export function safeImageSrc(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^data:/i.test(trimmed) || /^javascript:/i.test(trimmed)) {
    return '';
  }
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  const direct = toDirectImageUrl(trimmed);
  if (/^https?:\/\//i.test(direct)) return direct;
  return `https://${direct}`;
}

/**
 * Compresses a local image file on an offscreen canvas so logos and slides
 * remain small enough for Firestore (under the 245 KB section cap) and localStorage.
 */
export async function compressImageToDataUrl(
  file: File,
  options: { maxDim?: number; quality?: number; maxBytes?: number } = {}
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File yang dipilih bukan gambar (gunakan PNG, JPG, atau WebP).');
  }
  const maxDim = options.maxDim ?? 960;
  let quality = options.quality ?? 0.72;
  const maxBytes = options.maxBytes ?? 45000;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar dari perangkat.'));
      el.src = objectUrl;
    });

    let width = img.naturalWidth || img.width || maxDim;
    let height = img.naturalHeight || img.height || maxDim;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    const encode = (w: number, h: number, q: number, mime: string) => {
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL(mime, q);
    };

    // Prefer WebP when supported (better transparency & smaller size); fallback to JPEG
    let result = encode(width, height, quality, 'image/webp');
    if (!result.startsWith('data:image/webp')) {
      result = encode(width, height, quality, 'image/jpeg');
    }

    let attempt = 0;
    let curW = width;
    let curH = height;
    while (result.length > maxBytes && attempt < 5) {
      attempt += 1;
      quality = Math.max(0.42, quality - 0.1);
      if (result.length > maxBytes * 1.35) {
        curW = Math.max(96, Math.round(curW * 0.78));
        curH = Math.max(96, Math.round(curH * 0.78));
      }
      const mime = result.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
      result = encode(curW, curH, quality, mime);
    }

    if (result.length > maxBytes * 1.5) {
      throw new Error(
        'Ukuran gambar masih terlalu besar setelah dikompresi. Coba pilih gambar yang lebih kecil atau unggah lewat Google Drive.'
      );
    }
    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function isImageMime(mimeType: string): boolean {
  return mimeType.startsWith('image/');
}

export function isFolderMime(mimeType: string): boolean {
  return mimeType === 'application/vnd.google-apps.folder';
}

export function formatDriveFileSize(sizeStr?: string): string {
  const bytes = Number(sizeStr || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function handleDriveResponse(res: Response): Promise<unknown> {
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (res.status === 403) {
    throw new Error(
      'Izin Google Drive belum diberikan atau file tidak dapat diakses. Hubungkan ulang akun Google dan pastikan izin Drive dicentang.'
    );
  }
  if (res.status === 204) {
    return null;
  }
  if (!res.ok) {
    let detail = '';
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      detail = json.error?.message || '';
    } catch {
      detail = '';
    }
    throw new Error(detail || `Permintaan Google Drive gagal (kode ${res.status}).`);
  }
  return res.json();
}

export async function listUserDriveFolders(
  accessToken: string,
  searchQuery = ''
): Promise<DriveFileItem[]> {
  const safeQ = searchQuery.trim().replace(/'/g, "\\'");
  const nameFilter = safeQ ? ` and name contains '${safeQ}'` : '';
  const q = `mimeType = 'application/vnd.google-apps.folder' and trashed = false${nameFilter}`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,webViewLink,modifiedTime,parents)',
    orderBy: 'modifiedTime desc',
    pageSize: '40',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await handleDriveResponse(res)) as { files?: DriveFileItem[] };
  return data.files || [];
}

export async function listDriveFolderFiles(
  accessToken: string,
  folderId: string
): Promise<DriveFileItem[]> {
  const safeId = folderId.replace(/'/g, '');
  const q = `'${safeId}' in parents and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,thumbnailLink,webViewLink,webContentLink,modifiedTime,size,parents)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await handleDriveResponse(res)) as { files?: DriveFileItem[] };
  return data.files || [];
}

export async function getDriveFileMeta(
  accessToken: string,
  fileId: string
): Promise<DriveFileItem> {
  const params = new URLSearchParams({
    fields: 'id,name,mimeType,webViewLink,thumbnailLink,modifiedTime',
    supportsAllDrives: 'true',
  });
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return (await handleDriveResponse(res)) as DriveFileItem;
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: name.trim() || 'Dokumentasi PDDK',
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) metadata.parents = [parentId];

  const res = await fetch(`${DRIVE_API_BASE}/files?fields=id,name,mimeType,webViewLink,modifiedTime`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });
  return (await handleDriveResponse(res)) as DriveFileItem;
}

export async function uploadFileToDrive(
  accessToken: string,
  file: File,
  folderId?: string
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: file.name,
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  const params = new URLSearchParams({
    uploadType: 'multipart',
    fields: 'id,name,mimeType,thumbnailLink,webViewLink,webContentLink,modifiedTime,size',
    supportsAllDrives: 'true',
  });

  const res = await fetch(`${DRIVE_UPLOAD_BASE}/files?${params.toString()}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: form,
  });
  return (await handleDriveResponse(res)) as DriveFileItem;
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res);
}
