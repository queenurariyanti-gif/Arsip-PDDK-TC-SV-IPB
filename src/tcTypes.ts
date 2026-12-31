export type TcMenuType =
  | 'dashboard'
  | 'proker'
  | 'panitia'
  | 'guidejob'
  | 'pengurus'
  | 'birthday'
  | 'stnk'
  | 'kalender-dept'
  | 'kalender'
  | 'absensi'
  | 'surat'
  | 'notulensi'
  | 'arsip'
  | 'custom-table'
  | 'custom-cards'
  | 'custom-notes'
  | 'custom-embed';

export type TcIconName =
  | 'home'
  | 'briefcase'
  | 'users'
  | 'cake'
  | 'calendar'
  | 'mail'
  | 'checkSquare'
  | 'network'
  | 'fileText'
  | 'archive'
  | 'folder'
  | 'table'
  | 'link'
  | 'sparkles'
  | 'star';

export interface TcHeroSlide {
  id: string;
  url: string;
  title?: string;
  subtitle?: string;
  link?: string;
  driveFileId?: string;
}

export interface TcHomeTexts {
  heroCtaPrimaryLabel?: string;
  heroCtaSecondaryLabel?: string;
  heroSocialProofLabel?: string;
  heroSocialProofSub?: string;
  announcementTitle?: string;
  shortcutsSectionTitle?: string;
  prokersSectionTitle?: string;
  progressSectionTitle?: string;
  ctaCardTitle?: string;
  ctaCardDesc?: string;
  ctaCardPrimaryBtn?: string;
  ctaCardSecondaryBtn?: string;
  stnkCardTitle?: string;
  resourcesCardTitle?: string;
  quickSearchBadge?: string;
  quickSearchTitle?: string;
  quickSearchDesc?: string;
  quickSearchBtnLabel?: string;
}

export interface TcSiteSettings {
  title: string;
  subtitle: string;
  logoEmoji: string;
  logoUrl: string;
  periodeBadge: string;
  heroBadge: string;
  heroTitle: string;
  heroDesc: string;
  announcement: string;
  footerText: string;
  adminPin: string;
  showQuickStats: boolean;
  heroSlides?: TcHeroSlide[];
  dashboardOrder?: string[];
  dashboardSubOrders?: Record<string, string[]>;
  homeTexts?: TcHomeTexts;
}

export interface TcThemeSettings {
  paletteId: string;
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
  surface: string;
  surfaceAlpha: number;
  text: string;
  muted: string;
  radius: number;
  wallpaper: string;
  customWallpaperUrl: string;
  wallpaperSize: 'cover' | 'contain' | 'auto';
  wallpaperBlur: number;
  wallpaperDim: number;
  navBg?: string;
  heroBg?: string;
  greenAccent?: string;
  tableHeaderBg?: string;
  tableStripeBg?: string;
  navText?: string;
  heroText?: string;
  tableHeaderText?: string;
  primaryText?: string;
  secondaryText?: string;
  greenText?: string;
  accentText?: string;
}

export interface TcMenuItem {
  id: string;
  label: string;
  group: string;
  icon: TcIconName;
  type: TcMenuType;
  visible: boolean;
  desc: string;
}

export interface TcMember {
  id: string;
  no: string;
  role: string;
  name: string;
  nim: string;
  major: string;
  batch: string;
  birthday: string;
  bMonth: number;
  bDay: number;
  ig: string;
  photoLink: string;
  bProcess: string;
  wishwallUrl?: string;
}

export interface TcStnkWinner {
  id: string;
  month: number; // 1..12
  year: number;
  winnerName: string;
  memberId?: string;
  role?: string;
  score?: string;
  reason?: string;
  photoUrl?: string;
  igUrl?: string;
  docUrl?: string;
  notes?: string;
}

export interface TcProkerImage {
  id: string;
  url: string;
  caption?: string;
  driveFileId?: string;
}

export interface TcProkerEvaluation {
  score: number; // 0 = belum dinilai, 1..5
  participants: string;
  achievements: string;
  issues: string;
  recommendations: string;
  evalLink: string;
  updatedAt?: string;
}

export interface TcProker {
  id: string;
  name: string;
  fullName: string;
  desc: string;
  output: string;
  quarter: string;
  category: 'Triwulan' | 'Bulanan';
  date: string;
  startDate?: string; // YYYY-MM-DD (synced with Kalender Departemen & Struktur Panitia)
  endDate?: string;   // YYYY-MM-DD
  time?: string;      // HH:mm (WIB)
  location: string;
  funding: string;
  pj: string;
  link: string;
  mastersheetUrl?: string;
  status: string;
  note: string;
  imageUrl?: string;
  images?: TcProkerImage[];
  driveFolderUrl?: string;
  evaluation?: TcProkerEvaluation;
}

export interface TcGuide {
  id: string;
  title: string;
  desc: string;
  url: string;
  tag: string;
}

export interface TcLetter {
  id: string;
  number: string;
  activity: string;
  desc: string;
  type: string;
  fileUrl: string;
  status: string;
}

export interface TcArchiveItem {
  id: string;
  name: string;
  label: string;
  url: string;
  lpjUrl?: string;
  lpjNotes?: string;
  docsUrl?: string;
  docsNotes?: string;
  images?: TcProkerImage[];
}

export interface TcArchivePeriod {
  id: string;
  title: string;
  items: TcArchiveItem[];
}

export interface TcCommitteeRole {
  id: string;
  title: string;
  person: string;
  whatsapp?: string;
}

export interface TcCommitteeProgram {
  id: string;
  name: string;
  prokerId?: string;
  date?: string;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  quarter?: string;
  roles: TcCommitteeRole[];
}

export interface TcCommitteePeriod {
  id: string;
  periodLabel: string;
  programs: TcCommitteeProgram[];
}

export interface TcNotulensiItem {
  id: string;
  meeting: string;
  date: string;
  topic: string;
  link: string;
  summary: string;
}

export type TcJobGuideLevel = 'BPH Proker' | 'Kadiv' | 'Staff Divisi';

export interface TcJobGuide {
  id: string;
  title: string;
  level: TcJobGuideLevel;
  division: string;
  summary: string;
  timelineTips: string;
  responsibilities: string[];
  deliverables: string[];
  checklist: string[];
  sopUrl: string;
}

export interface TcCalendarEvent {
  id: string;
  category: string;
  title: string;
  date: string;
}

export interface TcCalendarReplacement {
  id: string;
  holiday: string;
  substitute: string;
}

export interface TcCalendarGraduation {
  id: string;
  stage: string;
  date: string;
}

export interface TcCalendarSemester {
  id: string;
  name: string;
  isActive: boolean;
  events: TcCalendarEvent[];
  replacements: TcCalendarReplacement[];
  graduations: TcCalendarGraduation[];
}

export type TcDeptEventCategory =
  | 'Proker'
  | 'Proker Dept Lain'
  | 'RADEPT'
  | 'Deadline'
  | 'Konten'
  | 'Humas'
  | 'Lainnya';

export interface TcDeptCalendarEvent {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  category: TcDeptEventCategory;
  pj: string;
  time: string;
  location: string;
  notes: string;
  prokerId?: string;
}

export interface TcCustomTableData {
  columns: string[];
  rows: { id: string; data: string[] }[];
}

export interface TcCustomCardsData {
  cards: { id: string; title: string; tag: string; desc: string; url: string }[];
}

export interface TcCustomNotesData {
  notes: { id: string; title: string; body: string; done: boolean }[];
}

export interface TcCustomEmbedData {
  embedUrl: string;
  openUrl: string;
  caption: string;
}

export type TcCustomPageData =
  | TcCustomTableData
  | TcCustomCardsData
  | TcCustomNotesData
  | TcCustomEmbedData;

export interface TcArchiveState {
  site: TcSiteSettings;
  theme: TcThemeSettings;
  menus: TcMenuItem[];
  members: TcMember[];
  prokers: TcProker[];
  prokerFootnote: string;
  guides: TcGuide[];
  letterFormat: {
    prefix: string;
    year: string;
  };
  letters: TcLetter[];
  archivePeriods: TcArchivePeriod[];
  attendanceCols: string[];
  attendanceRecords: Record<string, Record<string, string>>;
  includeScInAttendance: boolean;
  committees: TcCommitteePeriod[];
  notulensi: TcNotulensiItem[];
  activeSemesterId: string;
  calendars: TcCalendarSemester[];
  deptEvents: TcDeptCalendarEvent[];
  jobGuides: TcJobGuide[];
  stnkWinners?: TcStnkWinner[];
  stnkTransparencyUrl?: string;
  stnkTransparencyNote?: string;
  customPages: Record<string, TcCustomPageData>;
}

export interface TcColorPalette {
  id: string;
  name: string;
  source: string;
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  wallpaper: string;
  navBg?: string;
  heroBg?: string;
  greenAccent?: string;
  tableHeaderBg?: string;
  tableStripeBg?: string;
  navText?: string;
  heroText?: string;
  tableHeaderText?: string;
  primaryText?: string;
  secondaryText?: string;
  greenText?: string;
  accentText?: string;
}

export interface TcToast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}
