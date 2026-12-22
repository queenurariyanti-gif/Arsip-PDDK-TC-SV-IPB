export const PERIOD_REGEX = /^[0-9]{4}-[0-9]{4}$/;
export const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const OPTIONAL_DATE_REGEX = /^([0-9]{4}-[0-9]{2}-[0-9]{2})?$/;
export const URL_REGEX = /^(https?:\/\/.*)?$/;

export const LIMITS = {
  departmentName: 120,
  cabinetName: 120,
  memberName: 100,
  nim: 40,
  division: 60,
  role: 80,
  notes: 500,
  email: 160,
  phone: 40,
  address: 300,
  title: 140,
  pic: 100,
  schedule: 80,
  target: 400,
  realization: 400,
  evaluation: 1200,
  followUp: 800,
  url: 400,
  letterNumber: 80,
  subject: 160,
  counterparty: 120,
  letterNotes: 800,
  templateSummary: 300,
  templateBody: 5000,
  location: 120,
  description: 600,
  jobdeskSummary: 500,
  cadence: 100,
  meetingSummary: 800,
  attendanceNote: 240,
} as const;

export function sanitizeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function cleanStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function cleanUrl(value: string): string {
  const trimmed = value.trim().slice(0, LIMITS.url);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatPeriodLabel(periodId: string): string {
  return periodId.replace('-', '/');
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatDateId(dateStr: string, short = false): string {
  if (!dateStr || !DATE_REGEX.test(dateStr)) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const monthLabel = short ? SHORT_MONTHS[m - 1] : MONTH_NAMES[m - 1];
  return `${d} ${monthLabel} ${y}`;
}

export function formatBirthDayMonth(dateStr: string): string {
  if (!dateStr || !DATE_REGEX.test(dateStr)) return '—';
  const [, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTH_NAMES[m - 1]}`;
}

export function daysUntilNextBirthday(birthDate: string, today = new Date()): number | null {
  if (!birthDate || !DATE_REGEX.test(birthDate)) return null;
  const [, m, d] = birthDate.split('-').map(Number);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let next = new Date(today.getFullYear(), m - 1, d);
  if (next < startOfToday) {
    next = new Date(today.getFullYear() + 1, m - 1, d);
  }
  const diffMs = next.getTime() - startOfToday.getTime();
  return Math.round(diffMs / 86400000);
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isValidHttpUrl(url: string): boolean {
  if (!url) return true;
  return /^https?:\/\/\S+$/i.test(url.trim());
}

export const DIVISIONS = [
  'BPH Departemen',
  'Divisi Pendidikan',
  'Divisi Pengabdian',
  'Sekretaris & Arsip',
  'Media & Dokumentasi',
];

export const LABEL_MAP = {
  memberStatus: {
    aktif: 'Aktif',
    demisioner: 'Demisioner',
    cuti: 'Cuti',
  },
  programCategory: {
    pendidikan: 'Pendidikan',
    pengabdian: 'Pengabdian',
    internal: 'Internal',
  },
  programStatus: {
    rencana: 'Rencana',
    berjalan: 'Berjalan',
    selesai: 'Selesai',
    ditunda: 'Ditunda',
  },
  letterType: {
    masuk: 'Surat Masuk',
    keluar: 'Surat Keluar',
  },
  trackerStatus: {
    draft: 'Draft',
    review: 'Review',
    ttd: 'Menunggu TTD',
    terkirim: 'Terkirim',
    diarsipkan: 'Diarsipkan',
  },
  templateCategory: {
    undangan: 'Undangan',
    peminjaman: 'Peminjaman',
    permohonan: 'Permohonan',
    keterangan: 'Keterangan',
    kerjasama: 'Kerja Sama',
    lainnya: 'Lainnya',
  },
  calendarCategory: {
    rapat: 'Rapat',
    proker: 'Proker',
    deadline: 'Deadline',
    ujian: 'Ujian',
    libur: 'Libur',
    krs: 'KRS & Akademik',
    lainnya: 'Lainnya',
  },
  attendanceStatus: {
    hadir: 'Hadir',
    izin: 'Izin',
    sakit: 'Sakit',
    alpa: 'Alpa',
  },
} as const;
