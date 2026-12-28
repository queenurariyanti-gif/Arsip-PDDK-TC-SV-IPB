import type { CSSProperties } from 'react';
import type {
  TcArchiveState,
  TcCalendarSemester,
  TcColorPalette,
  TcJobGuide,
  TcThemeSettings,
} from './tcTypes';

export const STORAGE_KEY = 'arsip_pendikab_tc_sv_ipb_v1';

export const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const MONTH_NAMES = [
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

export const COLOR_PALETTES: TcColorPalette[] = [
  {
    id: 'solid-pddk',
    name: 'Ungu Hutan Emas',
    source: 'Solid · Hijau Tua · Ungu Tua · Kuning',
    primary: '#F5C518',
    secondary: '#5B38B5',
    accent: '#B91C1C',
    bg: '#EAECE6',
    surface: '#FFFFFF',
    text: '#1B2418',
    muted: '#4E584B',
    wallpaper: 'solid',
    navBg: '#183B26',
    heroBg: '#2E1C59',
    greenAccent: '#1B5130',
    tableHeaderBg: '#3B2475',
    tableStripeBg: '#F4F2FA',
  },
  {
    id: 'meadow-lavender',
    name: 'Meadow Lavender',
    source: 'Pear · Indigo · Ivory',
    primary: '#CBD83B',
    secondary: '#7C5CD6',
    accent: '#B91C1C',
    bg: '#F4F5EA',
    surface: '#FFFFFF',
    text: '#162311',
    muted: '#4D5A46',
    wallpaper: 'mesh-meadow',
    navBg: '#233819',
    heroBg: '#412C7A',
    greenAccent: '#2E5E24',
    tableHeaderBg: '#4A3288',
    tableStripeBg: '#F3F1FA',
  },
  {
    id: 'iris-blossom',
    name: 'Iris Blossom',
    source: 'Light Iris · Seashell · June Bud',
    primary: '#EAB308',
    secondary: '#6D48C7',
    accent: '#B91C1C',
    bg: '#F6EFEA',
    surface: '#FFFFFF',
    text: '#1F1B2E',
    muted: '#5D556D',
    wallpaper: 'waves-iris',
    navBg: '#322059',
    heroBg: '#4B2F87',
    greenAccent: '#2D6A43',
    tableHeaderBg: '#3E2573',
    tableStripeBg: '#F5F0FA',
  },
  {
    id: 'tea-garden-bold',
    name: 'Tea Garden Bold',
    source: 'Tea Green · Dark Green · Gold',
    primary: '#FACC15',
    secondary: '#1B5130',
    accent: '#B91C1C',
    bg: '#E8ECD8',
    surface: '#FFFFFF',
    text: '#162311',
    muted: '#44523B',
    wallpaper: 'botanical-grid',
    navBg: '#162311',
    heroBg: '#1B4D2E',
    greenAccent: '#256B3E',
    tableHeaderBg: '#1B4D2E',
    tableStripeBg: '#EFF5F0',
  },
  {
    id: 'botanical-night',
    name: 'Forest Night',
    source: 'Dark Green · Pear · Indigo',
    primary: '#F5C518',
    secondary: '#8A6AE8',
    accent: '#DC2626',
    bg: '#142318',
    surface: '#1F3323',
    text: '#F8FAFC',
    muted: '#B8C8BC',
    wallpaper: 'dark-meadow',
    navBg: '#0E1A11',
    heroBg: '#27184A',
    greenAccent: '#23633A',
    tableHeaderBg: '#311E63',
    tableStripeBg: '#253D2A',
  },
];

export const WALLPAPER_PRESETS = [
  { id: 'mesh-meadow', name: 'Meadow Mesh', desc: 'Gradasi lembut Pear & Indigo' },
  { id: 'waves-iris', name: 'Iris Waves', desc: 'Ombak pastel lavender & seashell' },
  { id: 'botanical-grid', name: 'Dot Journal', desc: 'Pola titik estetik buku catatan' },
  { id: 'floral-svg', name: 'Bunga Lavender', desc: 'Motif siluet botani halus' },
  { id: 'dark-meadow', name: 'Forest Glow', desc: 'Gradasi malam hijau tua' },
  { id: 'solid', name: 'Polos Bersih', desc: 'Warna latar solid minimalis' },
];

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function safeUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function toWhatsAppUrl(input?: string): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  let digits = trimmed.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8') && digits.length >= 8 && digits.length <= 14) {
    digits = `62${digits}`;
  }
  digits = digits.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 16) return '';
  return `https://wa.me/${digits}`;
}

export function hexToRgbTuple(hex: string): string {
  const clean = (hex || '#ffffff').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, 'f');
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return '255, 255, 255';
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

export function hexToRgba(hex: string, alpha = 1): string {
  return `rgba(${hexToRgbTuple(hex)}, ${alpha})`;
}

export function getContrastInk(hex: string): string {
  const clean = (hex || '#ffffff').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, 'f');
  const r = parseInt(full.substring(0, 2), 16) || 0;
  const g = parseInt(full.substring(2, 4), 16) || 0;
  const b = parseInt(full.substring(4, 6), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#162311' : '#FFFFFF';
}

export function daysUntilBirthday(bMonth: number, bDay: number): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), bMonth - 1, bDay);
  if (next < today) next = new Date(now.getFullYear() + 1, bMonth - 1, bDay);
  return Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function getWallpaperStyle(theme: TcThemeSettings): CSSProperties {
  const { wallpaper, customWallpaperUrl, bg, primary, secondary, wallpaperSize } = theme;
  if (wallpaper === 'custom' && customWallpaperUrl) {
    return {
      backgroundColor: bg,
      backgroundImage: `url("${customWallpaperUrl}")`,
      backgroundSize: wallpaperSize || 'cover',
      backgroundRepeat: wallpaperSize === 'auto' ? 'repeat' : 'no-repeat',
      backgroundPosition: 'center',
    };
  }
  if (wallpaper === 'solid') {
    return { backgroundColor: bg, backgroundImage: 'none' };
  }
  if (wallpaper === 'mesh-meadow') {
    return {
      backgroundColor: bg,
      backgroundImage: `
        radial-gradient(at 8% 12%, ${hexToRgba(primary, 0.36)} 0px, transparent 48%),
        radial-gradient(at 92% 10%, ${hexToRgba(secondary, 0.32)} 0px, transparent 46%),
        radial-gradient(at 82% 88%, ${hexToRgba(primary, 0.28)} 0px, transparent 50%),
        radial-gradient(at 15% 85%, ${hexToRgba(secondary, 0.22)} 0px, transparent 46%)
      `,
      backgroundSize: 'cover',
    };
  }
  if (wallpaper === 'waves-iris') {
    const s1 = encodeURIComponent(secondary);
    const p1 = encodeURIComponent(primary);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 900' preserveAspectRatio='none'>
      <path fill='${s1}' fill-opacity='0.22' d='M0,260 C320,160 520,380 860,290 C1150,210 1280,100 1440,180 L1440,0 L0,0 Z'/>
      <path fill='${p1}' fill-opacity='0.24' d='M0,690 C280,580 560,810 920,660 C1180,550 1320,640 1440,600 L1440,900 L0,900 Z'/>
    </svg>`;
    return {
      backgroundColor: bg,
      backgroundImage: `url("data:image/svg+xml,${svg}")`,
      backgroundSize: 'cover',
    };
  }
  if (wallpaper === 'botanical-grid') {
    return {
      backgroundColor: bg,
      backgroundImage: `radial-gradient(${hexToRgba(primary, 0.22)} 1.5px, transparent 1.5px), radial-gradient(${hexToRgba(secondary, 0.25)} 1.5px, transparent 1.5px)`,
      backgroundSize: '28px 28px',
      backgroundPosition: '0 0, 14px 14px',
    };
  }
  if (wallpaper === 'floral-svg') {
    const s1 = encodeURIComponent(secondary);
    const p1 = encodeURIComponent(primary);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'>
      <g fill='${s1}' fill-opacity='0.18'>
        <circle cx='30' cy='24' r='6'/><circle cx='38' cy='30' r='6'/><circle cx='30' cy='36' r='6'/><circle cx='22' cy='30' r='6'/>
      </g>
      <circle cx='30' cy='30' r='3.5' fill='${p1}' fill-opacity='0.55'/>
      <g fill='${p1}' fill-opacity='0.22'>
        <ellipse cx='90' cy='85' rx='12' ry='5' transform='rotate(-35 90 85)'/>
        <ellipse cx='95' cy='93' rx='11' ry='4.5' transform='rotate(25 95 93)'/>
      </g>
    </svg>`;
    return {
      backgroundColor: bg,
      backgroundImage: `url("data:image/svg+xml,${svg}")`,
      backgroundSize: '120px 120px',
      backgroundRepeat: 'repeat',
    };
  }
  if (wallpaper === 'dark-meadow') {
    return {
      backgroundColor: bg,
      backgroundImage: `
        radial-gradient(at 15% 20%, ${hexToRgba(primary, 0.2)} 0px, transparent 50%),
        radial-gradient(at 88% 15%, ${hexToRgba(secondary, 0.24)} 0px, transparent 48%),
        radial-gradient(at 50% 95%, ${hexToRgba(primary, 0.14)} 0px, transparent 50%)
      `,
      backgroundSize: 'cover',
    };
  }
  return { backgroundColor: bg };
}

export function createDefaultState(): TcArchiveState {
  return {
    site: {
      title: 'PDDK TC SV IPB',
      subtitle: 'Arsip 2026/2027',
      logoEmoji: '🌿',
      logoUrl: '',
      periodeBadge: '2026/2027',
      heroBadge: 'Departemen Pendidikan & Pengabdian',
      heroTitle: 'Selamat Datang di Pusat Arsip Pendidiskuy!',
      heroDesc:
        'Seluruh data program kerja, kalender akademik IPB, database pengurus, presensi rapat, pelacak surat, notulensi, hingga perayaan ulang tahun dalam satu ruang kerja interaktif yang bebas diedit.',
      announcement:
        '✨ Pengingat: Periode UAS Gasal 2026/2027 (9–22 Des 2026) sedang berlangsung. Semangat ujian semuanya!',
      footerText: '© 2026/2027 Departemen Pendidikan dan Pengabdian — Tax Center Sekolah Vokasi IPB University',
      adminPin: '2026',
      showQuickStats: true,
    },
    theme: {
      paletteId: 'solid-pddk',
      primary: '#F5C518',
      secondary: '#5B38B5',
      accent: '#B91C1C',
      bg: '#EAECE6',
      surface: '#FFFFFF',
      surfaceAlpha: 1,
      text: '#1B2418',
      muted: '#4E584B',
      radius: 14,
      wallpaper: 'solid',
      customWallpaperUrl: '',
      wallpaperSize: 'cover',
      wallpaperBlur: 0,
      wallpaperDim: 0,
      navBg: '#183B26',
      heroBg: '#2E1C59',
      greenAccent: '#1B5130',
      tableHeaderBg: '#3B2475',
      tableStripeBg: '#F4F2FA',
    },
    menus: [
      { id: 'dashboard', label: 'Beranda', group: 'Utama', icon: 'home', type: 'dashboard', visible: true, desc: 'Ringkasan divisi, statistik & pengingat cepat' },
      { id: 'proker', label: 'Program Kerja', group: 'Utama', icon: 'briefcase', type: 'proker', visible: true, desc: 'Daftar proker bulanan & triwulan 2026/2027' },
      { id: 'panitia', label: 'Struktur Panitia', group: 'Utama', icon: 'network', type: 'panitia', visible: true, desc: 'Penugasan BPH setiap proker bulanan & triwulan' },
      { id: 'guidejob', label: 'Guide Job', group: 'Utama', icon: 'star', type: 'guidejob', visible: true, desc: 'Panduan jobdesk BPH Proker, Kadiv & Staff Divisi' },
      { id: 'pengurus', label: 'Database Pengurus', group: 'Anggota', icon: 'users', type: 'pengurus', visible: true, desc: '21 Pengurus + 1 Steering Committee (AKN & MAB)' },
      { id: 'birthday', label: "Fams's Birthday", group: 'Anggota', icon: 'cake', type: 'birthday', visible: true, desc: 'Kalender ulang tahun Pendidiskuy & progres ucapan' },
      { id: 'stnk', label: 'Pemenang STNK', group: 'Anggota', icon: 'sparkles', type: 'stnk', visible: true, desc: 'Apresiasi pemenang STNK bulanan & dokumen transparansi penilaian' },
      { id: 'kalender-dept', label: 'Kalender Departemen', group: 'Akademik', icon: 'calendar', type: 'kalender-dept', visible: true, desc: 'Timeline bulanan departemen terhubung ke akademik & libur nasional' },
      { id: 'kalender', label: 'Kalender Akademik', group: 'Akademik', icon: 'calendar', type: 'kalender', visible: true, desc: 'Jadwal resmi IPB University 2025/2026 & 2026/2027' },
      { id: 'absensi', label: 'Absensi RADEPT', group: 'Administrasi', icon: 'checkSquare', type: 'absensi', visible: true, desc: 'Rekap kehadiran rapat departemen I–X' },
      { id: 'surat', label: 'Letter Tracker', group: 'Administrasi', icon: 'mail', type: 'surat', visible: true, desc: 'Generator & arsip nomor surat 000/TC5/PDDK' },
      { id: 'notulensi', label: 'Notulensi Rapat', group: 'Administrasi', icon: 'fileText', type: 'notulensi', visible: true, desc: 'Arsip tautan & ringkasan RADEPT 1–10' },
      { id: 'arsip', label: 'Arsip & Panduan', group: 'Arsip', icon: 'archive', type: 'arsip', visible: true, desc: 'Panduan Adminkeu & Mastersheet periode lalu' },
    ],
    members: [
      { id: 'm0', no: 'SC', role: 'Steering Committee', name: 'Delan Myrtha Isgiyanto', nim: 'J0414251005', major: 'AKN', batch: '62', birthday: '9 Desember', bMonth: 12, bDay: 9, ig: '@dellmyrrr', photoLink: 'https://drive.google.com/file/d/1R4w7tJ8IQtu1OHmhZs4kaso2lv', bProcess: 'Selesai' },
      { id: 'm1', no: '1', role: 'Ketua Departemen', name: 'Nur Ariyanti Purnamasari', nim: 'J0414251218', major: 'AKN', batch: '62', birthday: '21 April', bMonth: 4, bDay: 21, ig: '@nurariynti', photoLink: 'https://drive.google.com/file/d/1EkxiC7tP7txZxFzfnDPBcADmYM', bProcess: 'Belum' },
      { id: 'm2', no: '2', role: 'Wakil Ketua Departemen', name: 'Siti Hajar Fauziah', nim: 'J0414261063', major: 'AKN', batch: '63', birthday: '17 Desember', bMonth: 12, bDay: 17, ig: '@s.fauziiaa_', photoLink: '', bProcess: 'Terposting' },
      { id: 'm3', no: '3', role: 'Staf', name: 'Zalfa Syaikhah Nabila', nim: 'J0414251041', major: 'AKN', batch: '62', birthday: '25 Juli', bMonth: 7, bDay: 25, ig: '@zzalfasyn', photoLink: '', bProcess: 'Belum' },
      { id: 'm4', no: '4', role: 'Staf', name: 'Anastasya Azwir', nim: 'J0414251093', major: 'AKN', batch: '62', birthday: '16 September', bMonth: 9, bDay: 16, ig: '@acchaee', photoLink: '', bProcess: 'Belum' },
      { id: 'm5', no: '5', role: 'Staf', name: 'Chintya Clara Pancaria', nim: 'J0414251171', major: 'AKN', batch: '62', birthday: '11 Mei', bMonth: 5, bDay: 11, ig: '@chintclar_a', photoLink: '', bProcess: 'Belum' },
      { id: 'm6', no: '6', role: 'Staf', name: 'Mellany Kumalawati', nim: 'J0414251025', major: 'AKN', batch: '62', birthday: '18 April', bMonth: 4, bDay: 18, ig: '@selannaric', photoLink: '', bProcess: 'Belum' },
      { id: 'm7', no: '7', role: 'Staf', name: 'Naiyila Nur Zaharani', nim: 'J0414251056', major: 'AKN', batch: '62', birthday: '25 Maret', bMonth: 3, bDay: 25, ig: '@naiyilaanrz', photoLink: '', bProcess: 'Belum' },
      { id: 'm8', no: '8', role: 'Staf', name: 'Alina Kineta Sapin', nim: 'J0410261080', major: 'MAB', batch: '63', birthday: '1 November', bMonth: 11, bDay: 1, ig: '@kinetalina', photoLink: '', bProcess: 'Belum' },
      { id: 'm9', no: '9', role: 'Staf', name: 'Aretha Asyifa Nur', nim: 'J0414261112', major: 'AKN', batch: '63', birthday: '20 Agustus', bMonth: 8, bDay: 20, ig: '@arethasyf', photoLink: '', bProcess: 'Belum' },
      { id: 'm10', no: '10', role: 'Staf', name: 'Carissa Argya Putri Darmawan', nim: 'J0414261091', major: 'AKN', batch: '63', birthday: '3 September', bMonth: 9, bDay: 3, ig: '@carissa_argya', photoLink: '', bProcess: 'Belum' },
      { id: 'm11', no: '11', role: 'Staf', name: 'Fitri Amalia Putri', nim: 'J0414261018', major: 'AKN', batch: '63', birthday: '15 Juni', bMonth: 6, bDay: 15, ig: '@ftriiamalia_', photoLink: '', bProcess: 'Belum' },
      { id: 'm12', no: '12', role: 'Staf', name: 'Ilyas Mufid', nim: 'J0414261024', major: 'AKN', batch: '63', birthday: '1 November', bMonth: 11, bDay: 1, ig: '@ilyasmufidd', photoLink: '', bProcess: 'Belum' },
      { id: 'm13', no: '13', role: 'Staf', name: 'Jovanka Felicia Salim', nim: 'J0410261046', major: 'MAB', batch: '63', birthday: '1 Agustus', bMonth: 8, bDay: 1, ig: '@jovanka.fs', photoLink: '', bProcess: 'Belum' },
      { id: 'm14', no: '14', role: 'Staf', name: 'M. Dzikri Khofi Fauzan', nim: 'J0414261099', major: 'AKN', batch: '63', birthday: '24 Mei', bMonth: 5, bDay: 24, ig: '@dzikrikhofi89', photoLink: '', bProcess: 'Belum' },
      { id: 'm15', no: '15', role: 'Staf', name: 'Marchella Naftalia Sitohang', nim: 'J0414261033', major: 'AKN', batch: '63', birthday: '1 Maret', bMonth: 3, bDay: 1, ig: '@marchellasth', photoLink: '', bProcess: 'Belum' },
      { id: 'm16', no: '16', role: 'Staf', name: 'Nazira Naila Khairunnisa', nim: 'J0414261239', major: 'AKN', batch: '63', birthday: '16 Februari', bMonth: 2, bDay: 16, ig: '@nazireea', photoLink: '', bProcess: 'Belum' },
      { id: 'm17', no: '17', role: 'Staf', name: 'Raissa Najla Maulida', nim: 'J0414261127', major: 'AKN', batch: '63', birthday: '8 Maret', bMonth: 3, bDay: 8, ig: '@raissanjlm', photoLink: '', bProcess: 'Belum' },
      { id: 'm18', no: '18', role: 'Staf', name: 'Setia', nim: 'J0414261012', major: 'AKN', batch: '63', birthday: '9 April', bMonth: 4, bDay: 9, ig: '@4aites', photoLink: '', bProcess: 'Belum' },
      { id: 'm19', no: '19', role: 'Staf', name: 'Siti Rafidhoh Rahmani', nim: 'J0414261123', major: 'AKN', batch: '63', birthday: '23 Desember', bMonth: 12, bDay: 23, ig: '@raafdhh', photoLink: '', bProcess: 'Desain' },
      { id: 'm20', no: '20', role: 'Staf', name: 'Zahara Carissa Ayoe Putri', nim: 'J0414261016', major: 'AKN', batch: '63', birthday: '24 September', bMonth: 9, bDay: 24, ig: '@zaharacrssa_', photoLink: '', bProcess: 'Belum' },
      { id: 'm21', no: '21', role: 'Staf', name: 'Zahrah Sefitri', nim: 'J0414261170', major: 'AKN', batch: '63', birthday: '18 September', bMonth: 9, bDay: 18, ig: '@zahrahsft', photoLink: '', bProcess: 'Belum' },
    ],
    prokers: [
      {
        id: 'p1',
        name: 'TAXIS 2026',
        fullName: 'Tax Awareness and Education for Society',
        desc: 'Program pengabdian yang turun langsung kepada masyarakat dengan tujuan untuk memberikan edukasi terkait pemahaman di bidang keuangan khususnya.',
        output: 'Memberikan dampak positif berupa insight kepada masyarakat akan pentingnya pemahaman keuangan dan bidang terkaitnya.',
        quarter: 'Triwulan 3 (Sep-Des)',
        category: 'Triwulan',
        date: '',
        location: '',
        funding: 'Pengajuan dana',
        pj: '',
        link: '',
        status: 'Perencanaan',
        note: '',
      },
      {
        id: 'p2',
        name: 'SEPAKAT',
        fullName: 'Sesi Pengajaran Akuntansi & Perpajakan',
        desc: 'Program pengajaran mata kuliah terkait khususnya akuntansi dan perpajakan kepada mahasiswa/i yang mendapatkan mata kuliah tersebut dalam persiapan menghadapi ujian.',
        output: 'Membantu mahasiswa/i dalam memahami lebih dalam terkait mata kuliah yang akan diujikan.',
        quarter: 'Triwulan 1 (Jan-Apr)',
        category: 'Triwulan',
        date: '',
        location: '',
        funding: 'BPH / Mencari sendiri',
        pj: '',
        link: '',
        status: 'Berjalan',
        note: '',
      },
      {
        id: 'p3',
        name: 'Kelas Pajak 2.0',
        fullName: 'Kelas Pajak Internal 2.0',
        desc: 'Pemberian edukasi perpajakan secara berkala kepada anggota internal Tax Center.',
        output: 'Mengetahui dan memiliki pengetahuan yang matang akan perpajakan.',
        quarter: 'Rutin bulanan',
        category: 'Bulanan',
        date: '',
        location: '',
        funding: 'Mencari sendiri',
        pj: '',
        link: '',
        status: 'Rutin',
        note: 'Catatan [1]: Bisa kolaborasi dengan PSDM.',
      },
      {
        id: 'p4',
        name: 'General Training Fasilitator Kelas Pajak',
        fullName: 'Pelatihan Fasilitator Kelas Pajak',
        desc: 'Kegiatan pelatihan dan pendalaman materi untuk Kelas Pajak.',
        output: 'Mengetahui dan memiliki pengetahuan yang matang akan perpajakan.',
        quarter: 'Rutin bulanan',
        category: 'Bulanan',
        date: '',
        location: '',
        funding: 'Tidak memerlukan dana',
        pj: '',
        link: '',
        status: 'Rutin',
        note: '',
      },
      {
        id: 'p5',
        name: 'KTP (Kupas Tuntas Pajak)',
        fullName: 'Kupas Tuntas Pajak',
        desc: 'Program kajian dan literatur terkait materi perpajakan yang akan dikemas dalam bentuk feeds.',
        output: 'Memberikan informasi kepada mahasiswa/i khususnya terkait perpajakan.',
        quarter: 'Rutin bulanan (2x tiap bulan)',
        category: 'Bulanan',
        date: '',
        location: 'Media Sosial / Instagram',
        funding: 'Tidak memerlukan dana',
        pj: '',
        link: '',
        status: 'Rutin',
        note: 'Catatan [2]: Terbit 2x setiap bulan.',
      },
      {
        id: 'p6',
        name: 'TaxTest',
        fullName: 'TaxTest Evaluasi KTP',
        desc: 'Suatu program uji pemahaman perpajakan yang dilakukan setelah perilisan KTP.',
        output: 'Mengetahui tingkat pemahaman mahasiswa/i akan informasi yang diberikan.',
        quarter: 'Rutin per dua bulan',
        category: 'Bulanan',
        date: '',
        location: 'Online',
        funding: 'Mencari sendiri',
        pj: '',
        link: '',
        status: 'Rutin',
        note: '',
      },
      {
        id: 'p7',
        name: 'TCGS 2026',
        fullName: 'Tax Center Goes to School',
        desc: 'Kegiatan sosialisasi materi terkait keuangan dan pajak kepada sekolah di sekitar.',
        output: 'Memberikan dampak positif berupa insight kepada para siswa/i terkait keuangan dan juga sebagai branding SV dan Tax Center.',
        quarter: 'Triwulan 2 (Mei-Ags)',
        category: 'Triwulan',
        date: '',
        location: 'Sekolah Mitra Sekitar',
        funding: 'Pengajuan dana',
        pj: '',
        link: '',
        status: 'Perencanaan',
        note: '',
      },
    ],
    prokerFootnote:
      'Catatan PDF: [1] Kelas Pajak 2.0 dapat berkolaborasi dengan PSDM. [2] KTP (Kupas Tuntas Pajak) dilaksanakan 2x tiap bulan. Data selalu diupdate.',
    guides: [
      {
        id: 'g1',
        title: 'Panduan Administrasi TC 2025/2026',
        desc: 'SOP surat menyurat, proposal, LPJ, dan tata kelola administrasi.',
        url: 'https://ipb.link/panduan-administrasi-tc-26',
        tag: 'Administrasi',
      },
      {
        id: 'g2',
        title: 'Panduan Keuangan TC 2025/2026',
        desc: 'Format RAB, alur pengajuan dana, reimbursement, dan pelaporan keuangan.',
        url: 'https://ipb.link/panduan-keuangan-tc-26',
        tag: 'Keuangan',
      },
    ],
    letterFormat: {
      prefix: 'TC5/PDDK',
      year: '2027',
    },
    letters: [
      {
        id: 'l1',
        number: '001/TC5/PDDK/I/2027',
        activity: 'SEPAKAT 2027',
        desc: 'Contoh draf surat permohonan peminjaman ruang kuliah (hapus/edit di Mode Admin).',
        type: 'Peminjaman Ruang',
        fileUrl: '',
        status: 'Draft',
      },
    ],
    archivePeriods: [
      {
        id: 'ap-2425',
        title: 'Arsip Periode 2024–2025',
        items: [
          { id: 'a1', name: 'TAXIS 2025', label: 'TAXIS 2025', url: '' },
          { id: 'a2', name: 'SEPAKAT 2025', label: 'SEPAKAT 2025', url: '' },
          { id: 'a3', name: 'TCGS 2025', label: 'TCGS 2025', url: '' },
          { id: 'a4', name: 'KTP dan TaxTest 2025', label: 'PEMBAGIAN KTP DAN TAXTEST PDDK 2025', url: '' },
          { id: 'a5', name: 'Kelas Pajak 2025', label: 'KELAS PAJAK 2025', url: '' },
        ],
      },
      {
        id: 'ap-2526',
        title: 'Arsip Periode 2025–2026',
        items: [
          { id: 'b1', name: 'TAXIS 2026', label: 'TAXIS 2026', url: '' },
          { id: 'b2', name: 'SEPAKAT 2026', label: 'SEPAKAT 2026', url: '' },
          { id: 'b3', name: 'Kelas Pajak 2025', label: 'KELAS PAJAK 2.0', url: '' },
          { id: 'b4', name: 'KTP dan TaxTest 2025', label: 'KTP & TAXTEST 2026', url: '' },
          { id: 'b5', name: 'TCGS 2025', label: 'TCGS 2026', url: '' },
        ],
      },
    ],
    attendanceCols: ['RADEPT I', 'RADEPT II', 'RADEPT III', 'RADEPT IV', 'RADIV V', 'RADEPT VI', 'RADEPT VII', 'RADEPT VIII', 'RADEPT IX', 'RADEPT X'],
    attendanceRecords: {},
    includeScInAttendance: false,
    committees: [
      {
        id: 'c-bulanan',
        periodLabel: 'PROKER BULANAN',
        programs: [
          {
            id: 'cp-kp',
            name: 'KELAS PAJAK 2.0',
            roles: [
              { id: 'r1', title: 'Ketua Pelaksana', person: '' },
              { id: 'r2', title: 'Wakil Ketua Pelaksana', person: '' },
              { id: 'r3', title: 'Sekretaris', person: '' },
              { id: 'r4', title: 'Bendahara', person: '' },
            ],
          },
          {
            id: 'cp-ktp',
            name: 'Kupas Tuntas Pajak (KTP) & Tax Test',
            roles: [{ id: 'r5', title: 'Koordinator', person: '' }],
          },
        ],
      },
      {
        id: 'c-tw1',
        periodLabel: 'TRIWULAN I (JANUARI - APRIL)',
        programs: [
          {
            id: 'cp-sepakat',
            name: 'SEPAKAT',
            roles: [
              { id: 'r6', title: 'Ketua Pelaksana', person: '' },
              { id: 'r7', title: 'Wakil Ketua Pelaksana', person: '' },
              { id: 'r8', title: 'Sekretaris', person: '' },
              { id: 'r9', title: 'Bendahara', person: '' },
            ],
          },
        ],
      },
      {
        id: 'c-tw2',
        periodLabel: 'TRIWULAN II (MEI - AGUSTUS)',
        programs: [
          {
            id: 'cp-tcgs',
            name: 'Tax Center Goes to School (TCGS) 2026',
            roles: [
              { id: 'r10', title: 'Ketua Pelaksana', person: '' },
              { id: 'r11', title: 'Wakil Ketua Pelaksana', person: '' },
              { id: 'r12', title: 'Sekretaris', person: '' },
              { id: 'r13', title: 'Bendahara', person: '' },
            ],
          },
        ],
      },
      {
        id: 'c-tw3',
        periodLabel: 'TRIWULAN III (SEPTEMBER - DESEMBER)',
        programs: [
          {
            id: 'cp-taxis',
            name: 'Tax Awareness and Education for Society (TAXIS) 2026',
            roles: [
              { id: 'r14', title: 'Ketua Pelaksana', person: '' },
              { id: 'r15', title: 'Wakil Ketua Pelaksana', person: '' },
              { id: 'r16', title: 'Sekretaris', person: '' },
              { id: 'r17', title: 'Bendahara', person: '' },
            ],
          },
        ],
      },
    ],
    notulensi: [
      { id: 'n1', meeting: 'RADEPT 1', date: '', topic: '', link: '', summary: '' },
      { id: 'n2', meeting: 'RADEPT 2', date: '', topic: '', link: '', summary: '' },
      { id: 'n3', meeting: 'RADEPT 3', date: '', topic: '', link: '', summary: '' },
      { id: 'n4', meeting: 'RADEPT 4', date: '', topic: '', link: '', summary: '' },
      { id: 'n5', meeting: 'RADEPT 5', date: '', topic: '', link: '', summary: '' },
      { id: 'n6', meeting: 'RADEPT 6', date: '', topic: '', link: '', summary: '' },
      { id: 'n7', meeting: 'RADEPT 7', date: '', topic: '', link: '', summary: '' },
      { id: 'n8', meeting: 'RADEPT 8', date: '', topic: '', link: '', summary: '' },
      { id: 'n9', meeting: 'RADEPT 9', date: '', topic: '', link: '', summary: '' },
      { id: 'n10', meeting: 'RADEPT 10', date: '', topic: '', link: '', summary: '' },
    ],
    activeSemesterId: 'gasal-2627',
    calendars: [
      createOfficialGenap2627Semester(),
      {
        id: 'gasal-2627',
        name: 'Gasal 2026/2027',
        isActive: true,
        events: [
          { id: 'e1', category: 'Administrasi', title: 'Pembayaran UKT', date: '20 – 28 Juli 2026' },
          { id: 'e2', category: 'Administrasi', title: 'Perwalian Online Multistrata', date: 'Tahap I: 23–30 Jul 2026 · Tahap II: 19–21 Agst 2026' },
          { id: 'e3', category: 'KRS', title: 'Uji Coba KRS Online Multistrata', date: '31 Juli – 1 Agustus 2026' },
          { id: 'e4', category: 'KRS', title: 'KRS Online Vokasi & PKU', date: 'KRS A: 3–10 Agst 2026 · KRS B: 24–28 Agst 2026' },
          { id: 'e5', category: 'KRS', title: 'KRS Online Sarjana Semester 4', date: 'KRS A: 4–11 Agst 2026 · KRS B: 24–28 Agst 2026' },
          { id: 'e6', category: 'KRS', title: 'KRS Online Pascasarjana & Profesi', date: 'KRS A: 5–12 Agst 2026 · KRS B: 24–28 Agst 2026' },
          { id: 'e7', category: 'KRS', title: 'KRS KKNT Periode 2', date: '19 – 23 Oktober 2026' },
          { id: 'e8', category: 'Perkuliahan', title: 'Awal Perkuliahan', date: '18 Agustus 2026' },
          { id: 'e9', category: 'Perkuliahan', title: 'Perkuliahan Minggu ke-9', date: '21 Oktober 2026' },
          { id: 'e10', category: 'Perkuliahan', title: 'Akhir Perkuliahan', date: '22 Desember 2026' },
          { id: 'e11', category: 'Ujian', title: 'Ujian Tengah Semester (UTS)', date: '7 – 20 Oktober 2026' },
          { id: 'e12', category: 'Ujian', title: 'Ujian Akhir Semester (UAS)', date: '9 – 22 Desember 2026' },
          { id: 'e13', category: 'EPBM', title: 'EPBM Online (UTS & UAS)', date: 'UTS: 7–20 Okt 2026 · UAS: 9–22 Des 2026' },
          { id: 'e14', category: 'KKNT & Nilai', title: 'KKNT Periode 2', date: '28 Desember 2026 – 5 Februari 2027' },
          { id: 'e15', category: 'KKNT & Nilai', title: 'Batas Akhir Input Nilai MK & MBKM', date: '6 Januari 2027' },
          { id: 'e16', category: 'KKNT & Nilai', title: 'Pengumuman Hasil Belajar', date: '20 Januari 2027' },
          { id: 'e17', category: 'Tugas Akhir', title: 'Seminar Terjadwal IPB', date: '1 – 23 Oktober 2026' },
          { id: 'e18', category: 'Tugas Akhir', title: 'Ujian Tugas Akhir Terjadwal IPB', date: '19 Oktober – 27 November 2026' },
          { id: 'e19', category: 'Tugas Akhir', title: 'Kolokium Terjadwal IPB', date: '1 – 19 Desember 2026' },
        ],
        replacements: [
          { id: 'rp1', holiday: 'Senin, 17 Agustus 2026', substitute: 'Senin, 5 Oktober 2026' },
          { id: 'rp2', holiday: 'Selasa, 25 Agustus 2026', substitute: 'Selasa, 6 Oktober 2026' },
        ],
        graduations: [
          { id: 'gr1', stage: 'Tahap I Multistrata', date: '19 Agustus 2026' },
          { id: 'gr2', stage: 'Tahap II Multistrata', date: '16 September 2026' },
          { id: 'gr3', stage: 'Tahap III Multistrata', date: '17 September 2026' },
          { id: 'gr4', stage: 'Tahap I Sekolah Vokasi (SV)', date: '13 – 14 Oktober 2026' },
          { id: 'gr5', stage: 'Tahap IV Multistrata', date: '28 Oktober 2026' },
          { id: 'gr6', stage: 'Tahap II Sekolah Vokasi (SV)', date: '10 – 11 November 2026' },
          { id: 'gr7', stage: 'Tahap V Multistrata', date: '25 November 2026' },
          { id: 'gr8', stage: 'Tahap VI Multistrata', date: '16 Desember 2026' },
        ],
      },
      {
        id: 'genap-2526',
        name: 'Genap 2025/2026',
        isActive: false,
        events: [
          { id: 'ge1', category: 'Administrasi', title: 'Pembayaran UKT', date: '29 Des 2025 – 7 Jan 2026' },
          { id: 'ge2', category: 'Administrasi', title: 'Perwalian Online Multistrata', date: 'Tahap I: 5–13 Jan 2026 · Tahap II: 28–30 Jan 2026' },
          { id: 'ge3', category: 'KRS', title: 'Uji Coba KRS Online Multistrata', date: '8 – 9 Januari 2026' },
          { id: 'ge4', category: 'KRS', title: 'KRS Online Vokasi & PKU', date: 'KRS A: 12–19 Jan 2026 · KRS B: 2–6 Feb 2026' },
          { id: 'ge5', category: 'KRS', title: 'KRS Online Sarjana Sem ≥ 3', date: 'KRS A: 13–20 Jan 2026 · KRS B: 2–6 Feb 2026' },
          { id: 'ge6', category: 'KRS', title: 'KRS Online Pascasarjana & Profesi', date: 'KRS A: 14–21 Jan 2026 · KRS B: 2–6 Feb 2026' },
          { id: 'ge7', category: 'KRS', title: 'KRS KKNT Periode 1 / KRS Alih Tahun', date: '9–13 Feb 2026 / 4–8 Mei 2026' },
          { id: 'ge8', category: 'Perkuliahan', title: 'Awal Perkuliahan', date: '26 Januari 2026' },
          { id: 'ge9', category: 'Perkuliahan', title: 'Libur Lebaran', date: '16 – 27 Maret 2026' },
          { id: 'ge10', category: 'Perkuliahan', title: 'Awal Kuliah Minggu 9', date: '15 April 2026' },
          { id: 'ge11', category: 'Perkuliahan', title: 'Akhir Perkuliahan', date: '26 Juni 2026' },
          { id: 'ge12', category: 'Ujian', title: 'UTS / UAS', date: 'UTS: 1–14 Apr 2026 · UAS: 11–26 Jun 2026' },
          { id: 'ge13', category: 'KKNT & Nilai', title: 'KKNT Periode 1 & Perkuliahan Alih Tahun', date: '28 Juni – 7 Agustus 2026' },
          { id: 'ge14', category: 'KKNT & Nilai', title: 'Batas Input Nilai / Hasil Belajar', date: '10 Juli 2026 / 24 Juli 2026' },
        ],
        replacements: [
          { id: 'grp1', holiday: 'Senin, 16 Feb 2026', substitute: 'Senin, 30 Mar 2026' },
          { id: 'grp2', holiday: 'Selasa, 17 Feb 2026', substitute: 'Selasa, 31 Mar 2026' },
          { id: 'grp3', holiday: 'Selasa, 14 Apr 2026', substitute: 'Selasa, 2 Jun 2026' },
          { id: 'grp4', holiday: 'Senin, 13 Apr 2026', substitute: 'Rabu, 3 Jun 2026' },
          { id: 'grp5', holiday: 'Kamis, 14 Mei 2026', substitute: 'Kamis, 4 Jun 2026' },
          { id: 'grp6', holiday: 'Jumat, 1 Mei 2026', substitute: 'Jumat, 5 Jun 2026' },
          { id: 'grp7', holiday: 'Jumat, 15 Mei 2026', substitute: 'Senin, 8 Jun 2026' },
          { id: 'grp8', holiday: 'Rabu, 27 Mei 2026', substitute: 'Rabu, 10 Jun 2026' },
          { id: 'grp9', holiday: 'Kamis, 28 Mei 2026', substitute: 'Selasa, 9 Jun 2026' },
        ],
        graduations: [
          { id: 'ggr1', stage: 'Tahap VI', date: '11 Februari 2026' },
          { id: 'ggr2', stage: 'Tahap VII', date: '13 Mei 2026' },
          { id: 'ggr3', stage: 'Tahap VIII', date: '24 Juni 2026' },
          { id: 'ggr4', stage: 'Tahap IX', date: '15 Juli 2026' },
        ],
      },
      {
        id: 'gasal-2526',
        name: 'Gasal 2025/2026 (Revisi)',
        isActive: false,
        events: [
          { id: 'oe1', category: 'Administrasi', title: 'Pembayaran UKT', date: '21 – 29 Juli 2025' },
          { id: 'oe2', category: 'Administrasi', title: 'Perwalian Online Multistrata', date: 'Tahap I: 24–31 Jul 2025 · Tahap II: 20–22 Agst 2025' },
          { id: 'oe3', category: 'KRS', title: 'Uji Coba KRS Online Multistrata', date: '31 Juli – 1 Agustus 2025' },
          { id: 'oe4', category: 'KRS', title: 'KRS Online Vokasi & PKU', date: 'KRS A: 4–11 Agst 2025 · KRS B: 25–29 Agst 2025' },
          { id: 'oe5', category: 'KRS', title: 'KRS Online Sarjana Sem ≥ 3', date: 'KRS A: 5–12 Agst 2025 · KRS B: 25–29 Agst 2025' },
          { id: 'oe6', category: 'KRS', title: 'KRS KKNT Periode 2', date: '20 – 24 Oktober 2025' },
          { id: 'oe7', category: 'Perkuliahan', title: 'Awal / Akhir Perkuliahan', date: '19 Agst 2025 – 20 Des 2025' },
          { id: 'oe8', category: 'Ujian', title: 'UTS / UAS & EPBM', date: 'UTS: 7–18 Okt 2025 · UAS: 8–20 Des 2025' },
          { id: 'oe9', category: 'KKNT & Nilai', title: 'KKNT Periode 2', date: '22 Des 2025 – 30 Jan 2026' },
          { id: 'oe10', category: 'KKNT & Nilai', title: 'Batas Input Nilai / Hasil Belajar', date: '2 Jan 2026 / 17 Jan 2026' },
        ],
        replacements: [
          { id: 'orp1', holiday: 'Senin, 18 Agustus 2025', substitute: 'Sabtu, 4 Oktober 2025' },
          { id: 'orp2', holiday: 'Jumat, 5 September 2025', substitute: 'Senin, 6 Oktober 2025' },
        ],
        graduations: [
          { id: 'ogr1', stage: 'Tahap I Multistrata', date: '20 Agustus 2025' },
          { id: 'ogr2', stage: 'Tahap II Multistrata', date: '24 September 2025' },
          { id: 'ogr3', stage: 'Tahap I D3 & ST (SV)', date: '14 – 15 Oktober 2025' },
          { id: 'ogr4', stage: 'Tahap III Multistrata', date: '29 Oktober 2025' },
          { id: 'ogr5', stage: 'Tahap II D3 & ST (SV)', date: '18 – 19 November 2025' },
          { id: 'ogr6', stage: 'Tahap IV Multistrata', date: '26 November 2025' },
          { id: 'ogr7', stage: 'Tahap V Multistrata', date: '17 Desember 2025' },
        ],
      },
    ],
    deptEvents: [],
    jobGuides: createDefaultJobGuides(),
    stnkWinners: [],
    stnkTransparencyUrl: '',
    stnkTransparencyNote: '',
    customPages: {},
  };
}

export function createOfficialGenap2627Semester(
  id = 'genap-2627',
  isActive = false
): TcCalendarSemester {
  return {
    id,
    name: 'Genap 2026/2027',
    isActive,
    events: [
      { id: 'gn2627-e1', category: 'Administrasi', title: 'Pembayaran UKT', date: '28 Des 2026 – 6 Jan 2027' },
      { id: 'gn2627-e2', category: 'Administrasi', title: 'Perwalian Online Multistrata', date: 'Tahap I: 4 – 12 Jan 2027 · Tahap II: 27 – 29 Jan 2027' },
      { id: 'gn2627-e3', category: 'KRS', title: 'Uji Coba KRS Online Multistrata', date: '7 – 8 Jan 2027' },
      { id: 'gn2627-e4', category: 'KRS', title: 'KRS Online Program Vokasi & Pendidikan Kompetensi Umum (PKU)', date: 'KRS A: 11 – 18 Jan 2027 · KRS B: 1 – 5 Feb 2027' },
      { id: 'gn2627-e5', category: 'KRS', title: 'KRS Online Sarjana Semester ≥ 4', date: 'KRS A: 12 – 19 Jan 2027 · KRS B: 1 – 5 Feb 2027' },
      { id: 'gn2627-e6', category: 'KRS', title: 'KRS Online Program Pascasarjana & Profesi', date: 'KRS A: 13 – 20 Jan 2027 · KRS B: 1 – 5 Feb 2027' },
      { id: 'gn2627-e7', category: 'KRS', title: 'KRS KKNT Periode 1', date: '8 – 12 Feb 2027' },
      { id: 'gn2627-e8', category: 'Perkuliahan', title: 'Awal Perkuliahan', date: '25 Jan 2027' },
      { id: 'gn2627-e9', category: 'Perkuliahan', title: 'Libur Lebaran', date: '1 – 16 Maret 2027' },
      { id: 'gn2627-e10', category: 'Perkuliahan', title: 'Perkuliahan Minggu ke Sembilan', date: '19 April 2027' },
      { id: 'gn2627-e11', category: 'Perkuliahan', title: 'Akhir Perkuliahan', date: '29 Juni 2027' },
      { id: 'gn2627-e12', category: 'Ujian', title: 'Ujian Tengah Semester (UTS)', date: '5 – 17 April 2027' },
      { id: 'gn2627-e13', category: 'Ujian', title: 'Ujian Akhir Semester (UAS)', date: '16 – 29 Juni 2027' },
      { id: 'gn2627-e14', category: 'EPBM', title: 'EPBM Online (UTS & UAS)', date: 'Periode UTS: 5 – 17 April 2027 · Periode UAS: 16 – 29 Juni 2027' },
      { id: 'gn2627-e15', category: 'KKNT & Nilai', title: 'KKNT Periode 1', date: '5 Juli – 13 Agustus 2027' },
      { id: 'gn2627-e16', category: 'KKNT & Nilai', title: 'Batas Akhir Input Nilai MK dan Penyetaraan Aktivitas MBKM/Outbond', date: '13 Juli 2027' },
      { id: 'gn2627-e17', category: 'KKNT & Nilai', title: 'Pengumuman Hasil Belajar', date: '27 Juli 2027' },
      { id: 'gn2627-e18', category: 'Tugas Akhir', title: 'Kolokium Terjadwal IPB', date: '16 – 26 Feb 2027' },
      { id: 'gn2627-e19', category: 'Tugas Akhir', title: 'Seminar Terjadwal IPB', date: '3 – 28 Mei 2027' },
      { id: 'gn2627-e20', category: 'Tugas Akhir', title: 'Ujian Tugas Akhir Terjadwal IPB', date: '18 Mei – 30 Juni 2027' },
    ],
    replacements: [
      { id: 'gn2627-rp1', holiday: 'Jumat, 5 Feb 2027 (UTS)', substitute: 'Rabu, 31 Maret 2027' },
      { id: 'gn2627-rp2', holiday: 'Jumat, 26 Feb 2027 (UTS)', substitute: 'Kamis, 1 April 2027' },
      { id: 'gn2627-rp3', holiday: 'Kamis, 6 Mei 2027 (UAS)', substitute: 'Senin, 7 Juni 2027' },
      { id: 'gn2627-rp4', holiday: 'Jumat, 7 Mei 2027 (UAS)', substitute: 'Selasa, 8 Juni 2027' },
      { id: 'gn2627-rp5', holiday: 'Senin, 17 Mei 2027 (UAS)', substitute: 'Rabu, 9 Juni 2027' },
      { id: 'gn2627-rp6', holiday: 'Kamis, 20 Mei 2027 (UAS)', substitute: 'Kamis, 10 Juni 2027' },
      { id: 'gn2627-rp7', holiday: 'Jumat, 21 Mei 2027 (UAS)', substitute: 'Jumat, 11 Juni 2027' },
      { id: 'gn2627-rp8', holiday: 'Selasa, 1 Juni 2027 (UAS)', substitute: 'Senin, 14 Juni 2027' },
    ],
    graduations: [
      { id: 'gn2627-gr1', stage: 'Tahap VIII', date: '27 Januari 2027' },
      { id: 'gn2627-gr2', stage: 'Tahap IX', date: '12 Mei 2027' },
      { id: 'gn2627-gr3', stage: 'Tahap X', date: '16 Juni 2027' },
      { id: 'gn2627-gr4', stage: 'Tahap XI', date: '14 Juli 2027' },
    ],
  };
}

export function mergeOfficialGenap2627(
  calendars: TcCalendarSemester[]
): TcCalendarSemester[] {
  const idx = calendars.findIndex((c) => {
    const n = (c.name || '').toLowerCase();
    return n.includes('genap') && n.includes('2026/2027');
  });

  if (idx === -1) {
    return [createOfficialGenap2627Semester(), ...calendars];
  }

  const existing = calendars[idx];
  const isEmpty =
    (existing.events || []).length === 0 &&
    (existing.replacements || []).length === 0 &&
    (existing.graduations || []).length === 0;

  if (!isEmpty) {
    return calendars;
  }

  const filled = createOfficialGenap2627Semester(existing.id, existing.isActive);
  filled.name = existing.name || filled.name;
  return calendars.map((c, i) => (i === idx ? filled : c));
}

export function createDefaultJobGuides(): TcJobGuide[] {
  return [
    {
      id: 'jg-ketupel',
      title: 'Ketua Pelaksana (Ketupel)',
      level: 'BPH Proker',
      division: 'BPH Inti',
      summary: 'Pemimpin utama kepanitiaan yang memegang arah konsep, koordinasi lintas divisi, pengambilan keputusan, serta tanggung jawab akhir keberhasilan program kerja.',
      timelineTips: 'H-45 s.d. H+14 (pra-acara, hari-H, evaluasi & LPJ)',
      responsibilities: [
        'Menyusun visi, target capaian, dan grand timeline proker bersama BPH dan SC/Ketua Departemen.',
        'Memimpin rapat pleno & rapat BPH secara berkala serta memantau progres tiap kepala divisi.',
        'Menjadi penghubung resmi antara kepanitiaan dengan pembina, pihak kampus/SV IPB, mitra, atau sekolah.',
        'Mengambil keputusan cepat saat terjadi kendala teknis atau perubahan rencana (Plan B) di hari-H.',
        'Memastikan seluruh administrasi (proposal, surat, RAB) dan LPJ selesai tepat waktu.',
      ],
      deliverables: [
        'Grand timeline & pembagian jobdesk seluruh divisi',
        'Laporan progres mingguan ke BPH Departemen',
        'Evaluasi akhir & dokumen LPJ lengkap bersama BPH Proker',
      ],
      checklist: [
        'Struktur panitia & grup koordinasi sudah terbentuk sejak H-45',
        'Proposal & RAB telah disetujui sebelum eksekusi eksternal',
        'Gladi bersih dihadiri seluruh BPH & Kadiv minimal H-1',
        'Briefing akhir hari-H (jam hadir, dresscode, kontak darurat)',
        'Rapat evaluasi & pembubaran panitia dilakukan maksimal H+14',
      ],
      sopUrl: 'https://ipb.link/panduan-administrasi-tc-26',
    },
    {
      id: 'jg-waketupel',
      title: 'Wakil Ketua Pelaksana (Waketupel)',
      level: 'BPH Proker',
      division: 'BPH Inti',
      summary: 'Partner strategis Ketupel yang fokus pada pengawasan operasional internal, monitoring deadline tiap divisi, dan kesiapan teknis pelaksanaan.',
      timelineTips: 'H-45 s.d. H+14 (fokus internal & tracking progres)',
      responsibilities: [
        'Membantu Ketupel memantau KPI, deadline, dan kendala harian dari seluruh divisi (terutama divisi operasional).',
        'Menggantikan peran Ketupel dalam memimpin rapat atau mewakili panitia saat Ketupel berhalangan.',
        'Melakukan follow-up personal kepada Kadiv/staff yang membutuhkan bantuan agar beban kerja merata.',
        'Mengawal kesiapan teknis dan alur komunikasi HT/grup saat hari-H acara.',
        'Membantu merangkum catatan evaluasi internal dari seluruh divisi pasca-acara.',
      ],
      deliverables: [
        'Tracker progres mingguan antar divisi (Hijau/Kuning/Merah)',
        'Daftar tindak lanjut (action items) setiap hasil rapat',
        'Rekap evaluasi performa internal & apresiasi panitia',
      ],
      checklist: [
        'Cek progres mingguan seluruh Kadiv minimal 1x/minggu',
        'Pastikan tidak ada miskomunikasi antar divisi (Acara–Logsum–PDD–Materi)',
        'Pastikan seluruh surat peminjaman & kebutuhan teknis sudah beres di H-3',
        'Standby sebagai pengendali lapangan cadangan di hari-H',
      ],
      sopUrl: 'https://ipb.link/panduan-administrasi-tc-26',
    },
    {
      id: 'jg-sekretaris',
      title: 'Sekretaris Pelaksana',
      level: 'BPH Proker',
      division: 'BPH Inti',
      summary: 'Pengelola seluruh administrasi, persuratan, proposal, notulensi, arsip Drive, dan penyusunan LPJ sesuai SOP Adminkeu TC SV IPB.',
      timelineTips: 'H-45 s.d. H+14 (aktif sepanjang masa kerja)',
      responsibilities: [
        'Menyusun draf proposal kegiatan, Term of Reference (ToR), dan surat-menyurat resmi dengan format 000/TC5/PDDK.',
        'Mencatat seluruh nomor surat di menu Letter Tracker dan mengurus alur tanda tangan & stempel.',
        'Membuat undangan rapat, presensi kehadiran panitia, dan notulensi setiap rapat pleno/BPH.',
        'Merapikan struktur folder Google Drive proker (Proposal, Surat, Materi, Dokumentasi, LPJ).',
        'Mengkoordinir pengumpulan laporan tiap divisi untuk menyusun LPJ akhir proker.',
      ],
      deliverables: [
        'Proposal kegiatan & ToR narasumber/sekolah',
        'Arsip surat masuk & surat keluar lengkap + nomor tercatat',
        'Notulensi rapat & rekap presensi panitia',
        'Dokumen LPJ kegiatan final (PDF & Docs)',
      ],
      checklist: [
        'Format surat sesuai Panduan Administrasi TC terbaru',
        'Semua nomor surat tercatat rapi di Letter Tracker',
        'Notulensi dibagikan ke grup maksimal H+1 setelah rapat',
        'Folder Drive proker tersusun rapi dan mudah diakses',
        'LPJ dikumpulkan tepat waktu maksimal H+14',
      ],
      sopUrl: 'https://ipb.link/panduan-administrasi-tc-26',
    },
    {
      id: 'jg-bendahara',
      title: 'Bendahara Pelaksana',
      level: 'BPH Proker',
      division: 'BPH Inti',
      summary: 'Penanggung jawab perencanaan anggaran (RAB), pencatatan arus kas, verifikasi nota/bukti transaksi, reimbursement, serta LPJ keuangan.',
      timelineTips: 'H-40 s.d. H+14 (monitoring rutin tiap transaksi)',
      responsibilities: [
        'Menyusun Rencana Anggaran Biaya (RAB) realistis bersama Ketupel dan seluruh Kadiv.',
        'Mengurus alur pengajuan dana ke Bendahara Umum / pihak kampus sesuai Panduan Keuangan TC.',
        'Mencatat setiap pemasukan (dana awal, danus, sponsor, htm) dan pengeluaran secara real-time.',
        'Mengumpulkan serta memverifikasi seluruh nota, invoice, dan bukti transfer asli.',
        'Memproses reimbursement panitia dan menyusun laporan pertanggungjawaban (LPJ) keuangan.',
      ],
      deliverables: [
        'Dokumen RAB awal & RAB revisi (jika ada)',
        'Buku kas digital (pemasukan, pengeluaran, saldo)',
        'Kumpulan bukti transaksi/nota yang sudah discan & diberi nomor',
        'LPJ keuangan final lengkap dengan lampiran nota',
      ],
      checklist: [
        'Cek harga estimasi vendor sebelum mengunci RAB',
        'Batas maksimal pengajuan pembelian dikonfirmasi ke Ketupel/Bendahara Umum',
        'Foto & scan setiap nota tepat saat transaksi terjadi',
        'Pastikan saldo kas cocok dengan mutasi rekening & uang tunai',
        'Arsipkan seluruh bukti transfer ke folder Drive Keuangan',
      ],
      sopUrl: 'https://ipb.link/panduan-keuangan-tc-26',
    },
    {
      id: 'jg-kadiv',
      title: 'Kepala Divisi (Kadiv)',
      level: 'Kadiv',
      division: 'Semua Divisi',
      summary: 'Pemimpin teknis masing-masing divisi yang menerjemahkan target proker menjadi rencana kerja detail, membagi tugas ke staff, dan menjaga kualitas output.',
      timelineTips: 'H-40 s.d. H+10 (evaluasi mingguan staff)',
      responsibilities: [
        'Memecah target besar proker menjadi daftar tugas (task breakdown) yang jelas beserta deadline per staff.',
        'Memimpin rapat koordinasi internal divisi dan menjadi mentor/support system bagi anggota staff.',
        'Melakukan quality control (QC) atas setiap hasil kerja staff sebelum diserahkan ke BPH atau pihak luar.',
        'Mengajukan kebutuhan anggaran, surat, maupun desain dari divisinya ke BPH/divisi terkait sejak jauh hari.',
        'Melaporkan progres, hambatan, dan evaluasi kinerja divisi secara jujur pada rapat BPH/pleno.',
      ],
      deliverables: [
        'Timeline & pembagian PIC internal divisi',
        'Daftar kebutuhan anggaran divisi untuk RAB Bendahara',
        'Hasil kerja final divisi yang sudah lolos QC',
        'Catatan evaluasi & rekomendasi perbaikan divisi untuk LPJ',
      ],
      checklist: [
        'Semua staff memahami jobdesk dan deadline masing-masing',
        'Cek progres internal divisi minimal 2x dalam seminggu mendekati H-7',
        'Koordinasi lintas divisi selesai sebelum gladi bersih',
        'Buat apresiasi & feedback singkat ke staff setelah acara selesai',
      ],
      sopUrl: 'https://ipb.link/panduan-administrasi-tc-26',
    },
    {
      id: 'jg-acara',
      title: 'Staff Acara',
      level: 'Staff Divisi',
      division: 'Acara',
      summary: 'Arsitek pengalaman peserta yang merancang alur kegiatan, rundown detail, naskah MC, teknis transisi, serta mengawal ketepatan waktu di hari-H.',
      timelineTips: 'H-35 s.d. H+3 (puncak beban saat gladi & hari-H)',
      responsibilities: [
        'Menyusun konsep acara, tema, rangkaian sesi, dan opsi Plan B jika terjadi keterlambatan/hujan/mati listrik.',
        'Membuat rundown detail menit-ke-menit lengkap dengan PIC, durasi, peralatan, dan keterangan teknis.',
        'Menyusun Terms of Reference (ToR) teknis sesi, skrip/cue card MC, dan daftar pertanyaan moderator.',
        'Melakukan briefing kepada MC, moderator, pembicara, dan petugas lapangan sebelum acara dimulai.',
        'Menjadi timekeeper dan stage manager selama hari-H agar alur acara berjalan tepat waktu.',
      ],
      deliverables: [
        'Konsep acara & master rundown (versi panitia + versi ringkas peserta)',
        'Cue card / naskah MC & daftar pertanyaan moderator',
        'Teknis gladi bersih & skenario Plan B',
      ],
      checklist: [
        'Rundown sudah disesuaikan dengan durasi istirahat/ibadah/makan',
        'Audio, mic, timer, dan slide/background sudah diuji saat gladi',
        'Cetak cadangan cue card & rundown kertas untuk pegangan hari-H',
        'Siapkan ice breaking cadangan jika pemateri terlambat hadir',
      ],
      sopUrl: '',
    },
    {
      id: 'jg-logsum',
      title: 'Staff Logsum (Logistik & Konsumsi)',
      level: 'Staff Divisi',
      division: 'Logsum',
      summary: 'Tulang punggung kesiapan fisik acara yang mengelola perizinan tempat, perlengkapan teknis, vendor konsumsi, distribusi makan/snack, dan kebersihan lokasi.',
      timelineTips: 'H-30 s.d. H+2 (survei vendor, loading & beres-beres)',
      responsibilities: [
        'Mendata seluruh kebutuhan barang/perlengkapan dari setiap divisi (proyektor, mic, kabel roll, meja, HT, spanduk, dll).',
        'Membuat list peminjaman inventaris kampus/sekre serta mengurus surat peminjaman bersama Sekretaris.',
        'Melakukan survei harga vendor konsumsi, negosiasi jumlah/menu, dan mengatur jadwal pengantaran tepat waktu.',
        'Menyiapkan & mendistribusikan konsumsi bagi peserta, panitia, pembicara, dan tamu (termasuk catatan alergi/vegetarian).',
        'Mengkoordinir loading barang sebelum acara, standby teknis selama acara, serta pengembalian barang & kebersihan lokasi.',
      ],
      deliverables: [
        'Checklist inventaris & status peminjaman/sewa perlengkapan',
        'Data vendor, rincian pesanan konsumsi & nota asli untuk Bendahara',
        'Layout ruangan/denah kursi & alur distribusi konsumsi',
      ],
      checklist: [
        'Cek jumlah colokan listrik, baterai mic, dan kabel HDMI cadangan',
        'Konfirmasi ulang pesanan konsumsi H-1 (jumlah, jam tiba, alamat drop-off)',
        'Sediakan air mineral, kotak P3K dasar, dan tisu di meja pembicara/panitia',
        'Pastikan seluruh barang pinjaman kembali utuh & ruangan bersih pasca-acara',
      ],
      sopUrl: '',
    },
    {
      id: 'jg-materi',
      title: 'Staff Materi & Kurikulum',
      level: 'Staff Divisi',
      division: 'Materi',
      summary: 'Pengawal substansi edukasi yang memastikan materi perpajakan, akuntansi, atau keuangan akurat, relevan, mutakhir, dan mudah dipahami audiens.',
      timelineTips: 'H-35 s.d. H+5 (riset, review & kuis evaluasi)',
      responsibilities: [
        'Merancang silabus/kurikulum pembelajaran sesuai target audiens (mahasiswa, internal TC, siswa SMA/SMK, atau masyarakat).',
        'Melakukan riset aturan perpajakan/PSAK terbaru agar materi yang disampaikan akurat dan up-to-date.',
        'Menyusun modul, handbook, slide presentasi, atau lembar studi kasus bersama fasilitator/narasumber.',
        'Menyiapkan soal pretest, posttest, kuis interaktif, atau TaxTest untuk mengukur peningkatan pemahaman peserta.',
        'Mengarsipkan materi final dan merangkum hasil skor pretest-posttest untuk evaluasi dampak proker.',
      ],
      deliverables: [
        'Silabus/outline materi & modul/slide final (PDF/PPT)',
        'Brief/ToR materi untuk narasumber atau fasilitator',
        'Bank soal pretest/posttest/TaxTest & rekap hasil evaluasi belajar',
      ],
      checklist: [
        'Referensi aturan pajak/akuntansi sudah dicek ke sumber resmi terbaru',
        'Materi sudah di-review oleh Kadiv/SC/Ketua Departemen sebelum hari-H',
        'Siapkan file cadangan slide dalam format PDF & flashdisk (offline)',
        'Link materi & soal kuis sudah diuji agar bisa diakses peserta tanpa terkendala',
      ],
      sopUrl: '',
    },
    {
      id: 'jg-humas',
      title: 'Staff Humas & Relasi',
      level: 'Staff Divisi',
      division: 'Humas',
      summary: 'Wajah komunikasi eksternal yang menghubungkan panitia dengan narasumber, sekolah/mitra, media partner, serta melayani pertanyaan peserta.',
      timelineTips: 'H-35 s.d. H+5 (undangan, follow-up & broadcast)',
      responsibilities: [
        'Menghubungi narasumber, moderator, perwakilan sekolah/desa mitra, dan tamu undangan secara sopan & profesional.',
        'Mengirimkan surat resmi, proposal, serta ToR dan melakukan follow-up konfirmasi kehadiran (RSVP).',
        'Mencari dan mengelola kerja sama media partner serta menyebarkan broadcast informasi acara.',
        'Menjadi narahubung (contact person) bagi peserta yang bertanya mengenai pendaftaran, teknis, atau lokasi.',
        'Mengirimkan reminder H-3/H-1 kepada narasumber & peserta serta ucapan terima kasih pasca-acara.',
      ],
      deliverables: [
        'Daftar kontak mitra/narasumber/media partner & status konfirmasi',
        'Template pesan WhatsApp/email (undangan, reminder, thank you note)',
        'Rekap pertanyaan umum (FAQ) peserta',
      ],
      checklist: [
        'Gunakan bahasa formal & sapaan yang sesuai saat menghubungi pihak eksternal',
        'Konfirmasi ulang jadwal hadir, kebutuhan slide, & transportasi narasumber di H-1',
        'Kirim link grup/Zoom/maps lokasi kepada peserta minimal H-1',
        'Kirim e-sertifikat & ucapan terima kasih ke narasumber/mitra maksimal H+3',
      ],
      sopUrl: '',
    },
    {
      id: 'jg-pdd',
      title: 'Staff PDD (Publikasi, Desain & Dokumentasi)',
      level: 'Staff Divisi',
      division: 'PDD',
      summary: 'Tim kreatif visual yang bertanggung jawab atas identitas desain acara, publikasi media sosial, dokumentasi foto/video, dan arsip visual.',
      timelineTips: 'H-30 s.d. H+7 (aset desain, liputan & editing)',
      responsibilities: [
        'Menyusun konsep visual, palet warna, dan template desain sesuai brand guideline TC SV IPB.',
        'Mendesain kebutuhan publikasi & acara: poster, feed/story IG, Twibbon, PPT master, banner, name tag, dan e-sertifikat.',
        'Melakukan dokumentasi foto & video selama hari-H (sesi pembukaan, materi, interaksi peserta, foto bersama).',
        'Mengedit foto pilihan, reels recap, atau aftermovie untuk kebutuhan publikasi pasca-acara.',
        'Mengunggah dan merapikan seluruh file mentah & hasil edit ke Google Drive Dokumentasi.',
      ],
      deliverables: [
        'Paket aset desain (poster, feed, story, banner, sertifikat, virtual background)',
        'Album foto & video dokumentasi hari-H yang sudah diseleksi',
        'Konten publikasi recap / reels dokumentasi kegiatan',
      ],
      checklist: [
        'Cek ulang ejaan nama acara, tanggal, jam, lokasi, dan logo instansi/sponsor',
        'Pastikan baterai kamera/HP penuh & memori penyimpanan cukup sebelum hari-H',
        'Wajib ambil momen kunci: foto pembicara, antusiasme peserta, foto bersama',
        'Upload dokumentasi terpilih ke Drive maksimal H+2 untuk laporan & publikasi',
      ],
      sopUrl: '',
    },
    {
      id: 'jg-sponsor',
      title: 'Staff Sponsorship & Danus',
      level: 'Staff Divisi',
      division: 'Sponsorship & Danus',
      summary: 'Penggerak dukungan pendanaan melalui kemitraan sponsor, donatur, maupun aktivitas usaha dana kreatif (danus/merchandise).',
      timelineTips: 'H-45 s.d. H+5 (pitching awal & pemenuhan benefit)',
      responsibilities: [
        'Memetakan daftar target perusahaan/UMKM/donatur potensial yang relevan dengan kegiatan pendidikan & pajak.',
        'Menyusun proposal sponsorship beserta paket benefit (logo, ad-libs, booth, publikasi medsos).',
        'Melakukan pengiriman proposal, negosiasi, dan follow-up hingga penandatanganan MoU/kesepakatan.',
        'Merancang dan mengeksekusi kegiatan danus (PO makanan, minuman, stiker, atau merchandise) dengan hitungan modal/margin jelas.',
        'Memastikan seluruh benefit sponsor terpenuhi dan menyerahkan seluruh dana/laporan penjualan ke Bendahara.',
      ],
      deliverables: [
        'Proposal sponsorship & tracker status kontak perusahaan/donatur',
        'Rekap penjualan danus, modal awal, laba bersih & bukti setor ke Bendahara',
        'Bukti penayangan logo/benefit untuk laporan balik ke sponsor',
      ],
      checklist: [
        'Pastikan paket benefit sponsor realistis untuk dieksekusi tim PDD & Acara',
        'Koordinasi logo sponsor dengan PDD sebelum materi publikasi dicetak',
        'Setor uang hasil danus & laporkan nota modal secara transparan ke Bendahara',
        'Kirim laporan dokumentasi (feedback report) ke sponsor setelah acara',
      ],
      sopUrl: 'https://ipb.link/panduan-keuangan-tc-26',
    },
    {
      id: 'jg-kestari',
      title: 'Staff Kestari & Registrasi',
      level: 'Staff Divisi',
      division: 'Kestari',
      summary: 'Pengelola data peserta dari pendaftaran hingga evaluasi akhir, memastikan alur check-in rapi, cepat, serta database sertifikat akurat.',
      timelineTips: 'H-25 s.d. H+5 (pendaftaran, meja registrasi & sertifikat)',
      responsibilities: [
        'Membuat dan mengelola Google Form pendaftaran, presensi kehadiran, serta kuesioner evaluasi/feedback peserta.',
        'Memvalidasi dan merapikan database peserta (nama lengkap untuk sertifikat, NIM/instansi, nomor WA/email).',
        'Mengatur alur meja registrasi hari-H, pengecekan presensi, pembagian name tag/kit/stiker peserta.',
        'Membantu distribusi e-sertifikat peserta & rekap hasil survei kepuasan acara untuk bahan LPJ.',
      ],
      deliverables: [
        'Spreadsheet database peserta & rekap presensi rapi',
        'Daftar penerima e-sertifikat yang sudah diverifikasi ejaan namanya',
        'Ringkasan grafik/statistik hasil evaluasi kepuasan peserta',
      ],
      checklist: [
        'Uji coba link form pendaftaran & QR Code presensi sebelum disebar',
        'Siapkan daftar hadir cetak cadangan jika jaringan internet lambat di hari-H',
        'Cek ulang ejaan nama & gelar peserta sebelum mencetak/mengirim e-sertifikat',
        'Bagikan form evaluasi di sesi penutupan agar tingkat pengisian tinggi',
      ],
      sopUrl: '',
    },
  ];
}
