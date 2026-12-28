import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import { createDefaultJobGuides, createDefaultState, mergeOfficialGenap2627 } from '../tcData';
import type { TcArchiveState } from '../tcTypes';

export const WORKSPACE_COLLECTION = 'workspaceDocs';
export const AUTHORIZED_EMAILS_COLLECTION = 'authorizedEmails';

export const WORKSPACE_SECTION_KEYS = [
  'site',
  'theme',
  'menus',
  'members',
  'prokers',
  'guides',
  'letters',
  'archivePeriods',
  'attendance',
  'committees',
  'notulensi',
  'calendars',
  'jobGuides',
  'customPages',
] as const;

export type WorkspaceSectionKey = (typeof WORKSPACE_SECTION_KEYS)[number];

export const SECTION_PERMISSION_META: {
  key: WorkspaceSectionKey;
  label: string;
  desc: string;
}[] = [
  { key: 'letters', label: 'Upload & Tracker Surat', desc: 'Catat, ubah & atur format nomor surat' },
  { key: 'attendance', label: 'Absensi RADEPT', desc: 'Isi presensi & tambah kolom rapat' },
  { key: 'prokers', label: 'Program Kerja', desc: 'Tambah/ubah proker & catatan' },
  { key: 'members', label: "Pengurus, Birthday & STNK", desc: 'Edit anggota, status ultah, reminder Calendar & pemenang STNK' },
  { key: 'committees', label: 'Struktur Panitia', desc: 'Atur jabatan BPH & PJ proker' },
  { key: 'jobGuides', label: 'Guide Job', desc: 'Kelola jobdesk BPH, Kadiv & Staff' },
  { key: 'notulensi', label: 'Notulensi Rapat', desc: 'Tambah/ubah ringkasan & link RADEPT' },
  { key: 'calendars', label: 'Kalender Dept & Akademik', desc: 'Kelola timeline departemen, semester, agenda & wisuda' },
  { key: 'guides', label: 'Panduan Adminkeu', desc: 'Ubah tautan SOP administrasi/keuangan' },
  { key: 'archivePeriods', label: 'Arsip Periode Lalu', desc: 'Kelola folder arsip lintas tahun' },
  { key: 'customPages', label: 'Halaman Kustom', desc: 'Edit tabel, kartu, catatan & embed' },
  { key: 'menus', label: 'Kelola Menu', desc: 'Tambah/ubah/urutkan menu sidebar' },
  { key: 'site', label: 'Identitas Web', desc: 'Judul, pengumuman & PIN lokal' },
  { key: 'theme', label: 'Tema & Wallpaper', desc: 'Simpan warna & motif global' },
];

export interface WorkspaceSectionDoc {
  sectionKey: WorkspaceSectionKey;
  payloadJson: string;
  version: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface AuthorizedEmailEntry {
  id: string;
  email: string;
  displayName: string;
  role: 'pengurus' | 'admin';
  allowedSections: string[];
  addedBy: string;
}

export function sanitizeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function canUserEditSection(
  isFullAdmin: boolean,
  allowedSections: string[] | null,
  sectionKey: WorkspaceSectionKey
): boolean {
  if (isFullAdmin) return true;
  if (!allowedSections) return false;
  return allowedSections.includes('*') || allowedSections.includes(sectionKey);
}

export function extractSectionPayload(
  state: TcArchiveState,
  key: WorkspaceSectionKey
): string {
  let raw: unknown;
  switch (key) {
    case 'site': {
      // Never expose the local admin PIN inside the publicly readable workspaceDocs/site doc
      const { adminPin: _omittedPin, ...publicSite } = state.site;
      void _omittedPin;
      raw = { site: publicSite };
      break;
    }
    case 'theme': {
      // Avoid uploading base64 data URI images to Firestore (keep under 1MB limit).
      const safeCustomUrl =
        state.theme.customWallpaperUrl?.startsWith('data:')
          ? ''
          : state.theme.customWallpaperUrl;
      raw = {
        ...state.theme,
        customWallpaperUrl: safeCustomUrl,
        wallpaper:
          state.theme.wallpaper === 'custom' && !safeCustomUrl
            ? 'mesh-meadow'
            : state.theme.wallpaper,
      };
      break;
    }
    case 'menus':
      raw = state.menus;
      break;
    case 'members':
      raw = {
        members: state.members,
        stnkWinners: state.stnkWinners || [],
        stnkTransparencyUrl: state.stnkTransparencyUrl || '',
        stnkTransparencyNote: state.stnkTransparencyNote || '',
      };
      break;
    case 'prokers':
      raw = { prokers: state.prokers, prokerFootnote: state.prokerFootnote };
      break;
    case 'guides':
      raw = state.guides;
      break;
    case 'letters':
      raw = { letters: state.letters, letterFormat: state.letterFormat };
      break;
    case 'archivePeriods':
      raw = state.archivePeriods;
      break;
    case 'attendance':
      raw = {
        attendanceRecords: state.attendanceRecords,
        attendanceCols: state.attendanceCols,
        includeScInAttendance: state.includeScInAttendance,
      };
      break;
    case 'committees':
      raw = state.committees;
      break;
    case 'notulensi':
      raw = state.notulensi;
      break;
    case 'calendars':
      raw = {
        calendars: state.calendars,
        activeSemesterId: state.activeSemesterId,
        deptEvents: state.deptEvents || [],
      };
      break;
    case 'jobGuides':
      raw = state.jobGuides || [];
      break;
    case 'customPages':
      raw = state.customPages || {};
      break;
  }
  return JSON.stringify(raw);
}

export function applyCloudSections(
  current: TcArchiveState,
  docsMap: Partial<Record<WorkspaceSectionKey, string>>
): TcArchiveState {
  const next: TcArchiveState = { ...current };

  const parse = <T,>(key: WorkspaceSectionKey): T | null => {
    const raw = docsMap[key];
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  };

  const siteBundle = parse<{
    site?: TcArchiveState['site'];
    letterFormat?: TcArchiveState['letterFormat'];
    prokerFootnote?: string;
    activeSemesterId?: string;
    includeScInAttendance?: boolean;
    attendanceCols?: string[];
  }>('site');
  if (siteBundle) {
    if (siteBundle.site) {
      next.site = {
        ...next.site,
        ...siteBundle.site,
        adminPin: current.site.adminPin,
      };
    }
    // Backward compatibility with earlier bundled site doc
    if (siteBundle.letterFormat) next.letterFormat = siteBundle.letterFormat;
    if (typeof siteBundle.prokerFootnote === 'string') next.prokerFootnote = siteBundle.prokerFootnote;
    if (typeof siteBundle.activeSemesterId === 'string') next.activeSemesterId = siteBundle.activeSemesterId;
    if (typeof siteBundle.includeScInAttendance === 'boolean') next.includeScInAttendance = siteBundle.includeScInAttendance;
    if (Array.isArray(siteBundle.attendanceCols)) next.attendanceCols = siteBundle.attendanceCols;
  }

  const theme = parse<TcArchiveState['theme']>('theme');
  if (theme) {
    const isPaleDefault =
      theme.paletteId === 'meadow-lavender' &&
      theme.bg?.toUpperCase() === '#F6F8F5' &&
      theme.primary?.toUpperCase() === '#86C79C';
    const effectiveTheme = isPaleDefault ? createDefaultState().theme : theme;
    const keepLocalDataUrl =
      current.theme.wallpaper === 'custom' &&
      current.theme.customWallpaperUrl?.startsWith('data:') &&
      !effectiveTheme.customWallpaperUrl;
    next.theme = keepLocalDataUrl
      ? { ...next.theme, ...effectiveTheme, wallpaper: 'custom', customWallpaperUrl: current.theme.customWallpaperUrl }
      : { ...next.theme, ...effectiveTheme };
  }

  const menus = parse<TcArchiveState['menus']>('menus');
  if (Array.isArray(menus) && menus.length > 0) {
    let nextMenus = [...menus];
    const hasGuideJob = nextMenus.some((m) => m.type === 'guidejob' || m.id === 'guidejob');
    if (!hasGuideJob) {
      nextMenus = [
        ...nextMenus.slice(0, 3),
        {
          id: 'guidejob',
          label: 'Guide Job',
          group: 'Utama',
          icon: 'star',
          type: 'guidejob',
          visible: true,
          desc: 'Panduan jobdesk BPH Proker, Kadiv & Staff Divisi',
        },
        ...nextMenus.slice(3),
      ];
    }
    const hasDeptCal = nextMenus.some((m) => m.type === 'kalender-dept' || m.id === 'kalender-dept');
    if (!hasDeptCal) {
      const akIdx = nextMenus.findIndex((m) => m.type === 'kalender' || m.id === 'kalender');
      const deptCalMenu = {
        id: 'kalender-dept',
        label: 'Kalender Departemen',
        group: 'Akademik',
        icon: 'calendar' as const,
        type: 'kalender-dept' as const,
        visible: true,
        desc: 'Timeline bulanan departemen terhubung ke akademik & libur nasional',
      };
      if (akIdx >= 0) {
        nextMenus.splice(akIdx, 0, deptCalMenu);
      } else {
        nextMenus.push(deptCalMenu);
      }
    }
    const hasStnk = nextMenus.some((m) => m.type === 'stnk' || m.id === 'stnk');
    if (!hasStnk) {
      const bdayIdx = nextMenus.findIndex((m) => m.type === 'birthday' || m.id === 'birthday');
      const stnkMenu = {
        id: 'stnk',
        label: 'Pemenang STNK',
        group: 'Anggota',
        icon: 'sparkles' as const,
        type: 'stnk' as const,
        visible: true,
        desc: 'Apresiasi pemenang STNK bulanan & dokumen transparansi penilaian',
      };
      if (bdayIdx >= 0) {
        nextMenus.splice(bdayIdx + 1, 0, stnkMenu);
      } else {
        nextMenus.push(stnkMenu);
      }
    }
    next.menus = nextMenus;
  }

  // Members (supports new bundled object with STNK data & legacy plain array)
  const membersRaw = parse<
    | TcArchiveState['members']
    | {
        members?: TcArchiveState['members'];
        stnkWinners?: TcArchiveState['stnkWinners'];
        stnkTransparencyUrl?: string;
        stnkTransparencyNote?: string;
      }
  >('members');
  if (Array.isArray(membersRaw)) {
    next.members = membersRaw;
  } else if (membersRaw && typeof membersRaw === 'object') {
    if (Array.isArray(membersRaw.members)) next.members = membersRaw.members;
    if (Array.isArray(membersRaw.stnkWinners)) next.stnkWinners = membersRaw.stnkWinners;
    if (typeof membersRaw.stnkTransparencyUrl === 'string') {
      next.stnkTransparencyUrl = membersRaw.stnkTransparencyUrl;
    }
    if (typeof membersRaw.stnkTransparencyNote === 'string') {
      next.stnkTransparencyNote = membersRaw.stnkTransparencyNote;
    }
  }

  // Prokers (supports new bundled object & legacy array)
  const prokersRaw = parse<
    TcArchiveState['prokers'] | { prokers?: TcArchiveState['prokers']; prokerFootnote?: string }
  >('prokers');
  if (Array.isArray(prokersRaw)) {
    next.prokers = prokersRaw;
  } else if (prokersRaw && typeof prokersRaw === 'object') {
    if (Array.isArray(prokersRaw.prokers)) next.prokers = prokersRaw.prokers;
    if (typeof prokersRaw.prokerFootnote === 'string') next.prokerFootnote = prokersRaw.prokerFootnote;
  }

  const guides = parse<TcArchiveState['guides']>('guides');
  if (Array.isArray(guides)) next.guides = guides;

  // Letters (supports new bundled object & legacy array)
  const lettersRaw = parse<
    TcArchiveState['letters'] | { letters?: TcArchiveState['letters']; letterFormat?: TcArchiveState['letterFormat'] }
  >('letters');
  if (Array.isArray(lettersRaw)) {
    next.letters = lettersRaw;
  } else if (lettersRaw && typeof lettersRaw === 'object') {
    if (Array.isArray(lettersRaw.letters)) next.letters = lettersRaw.letters;
    if (lettersRaw.letterFormat) next.letterFormat = lettersRaw.letterFormat;
  }

  const archivePeriods = parse<TcArchiveState['archivePeriods']>('archivePeriods');
  if (Array.isArray(archivePeriods)) next.archivePeriods = archivePeriods;

  // Attendance (supports new bundled object & legacy plain map)
  const attendanceRaw = parse<
    | TcArchiveState['attendanceRecords']
    | {
        attendanceRecords?: TcArchiveState['attendanceRecords'];
        attendanceCols?: string[];
        includeScInAttendance?: boolean;
      }
  >('attendance');
  if (attendanceRaw && typeof attendanceRaw === 'object') {
    const maybeBundled = attendanceRaw as {
      attendanceRecords?: unknown;
      attendanceCols?: unknown;
      includeScInAttendance?: unknown;
    };
    if (
      maybeBundled.attendanceRecords &&
      typeof maybeBundled.attendanceRecords === 'object' &&
      !Array.isArray(maybeBundled.attendanceRecords) &&
      ('attendanceCols' in attendanceRaw || 'includeScInAttendance' in attendanceRaw)
    ) {
      next.attendanceRecords = maybeBundled.attendanceRecords as TcArchiveState['attendanceRecords'];
      if (Array.isArray(maybeBundled.attendanceCols)) {
        next.attendanceCols = maybeBundled.attendanceCols as string[];
      }
      if (typeof maybeBundled.includeScInAttendance === 'boolean') {
        next.includeScInAttendance = maybeBundled.includeScInAttendance;
      }
    } else if (
      maybeBundled.attendanceRecords &&
      typeof maybeBundled.attendanceRecords === 'object' &&
      !Array.isArray(maybeBundled.attendanceRecords) &&
      Object.keys(attendanceRaw).length === 1
    ) {
      next.attendanceRecords = maybeBundled.attendanceRecords as TcArchiveState['attendanceRecords'];
    } else {
      next.attendanceRecords = attendanceRaw as TcArchiveState['attendanceRecords'];
    }
  }

  const committees = parse<TcArchiveState['committees']>('committees');
  if (Array.isArray(committees)) next.committees = committees;

  const notulensi = parse<TcArchiveState['notulensi']>('notulensi');
  if (Array.isArray(notulensi)) next.notulensi = notulensi;

  // Calendars (supports new bundled object with deptEvents & legacy array)
  const calendarsRaw = parse<
    | TcArchiveState['calendars']
    | {
        calendars?: TcArchiveState['calendars'];
        activeSemesterId?: string;
        deptEvents?: TcArchiveState['deptEvents'];
      }
  >('calendars');
  if (Array.isArray(calendarsRaw) && calendarsRaw.length > 0) {
    next.calendars = calendarsRaw;
  } else if (calendarsRaw && typeof calendarsRaw === 'object' && !Array.isArray(calendarsRaw)) {
    if (Array.isArray(calendarsRaw.calendars) && calendarsRaw.calendars.length > 0) {
      next.calendars = calendarsRaw.calendars;
    }
    if (typeof calendarsRaw.activeSemesterId === 'string') {
      next.activeSemesterId = calendarsRaw.activeSemesterId;
    }
    if (Array.isArray(calendarsRaw.deptEvents)) {
      next.deptEvents = calendarsRaw.deptEvents;
    }
  }
  next.calendars = mergeOfficialGenap2627(next.calendars);

  const jobGuides = parse<TcArchiveState['jobGuides']>('jobGuides');
  if (Array.isArray(jobGuides) && jobGuides.length > 0) {
    next.jobGuides = jobGuides;
  } else if (!next.jobGuides || next.jobGuides.length === 0) {
    next.jobGuides = createDefaultJobGuides();
  }

  const customPages = parse<TcArchiveState['customPages']>('customPages');
  if (customPages && typeof customPages === 'object') next.customPages = customPages;

  return next;
}

export function subscribeWorkspaceSections(
  onUpdate: (
    docsMap: Partial<Record<WorkspaceSectionKey, string>>,
    versions: Partial<Record<WorkspaceSectionKey, number>>,
    docCount: number
  ) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, WORKSPACE_COLLECTION), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      const docsMap: Partial<Record<WorkspaceSectionKey, string>> = {};
      const versions: Partial<Record<WorkspaceSectionKey, number>> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as WorkspaceSectionDoc;
        if (WORKSPACE_SECTION_KEYS.includes(data.sectionKey)) {
          docsMap[data.sectionKey] = data.payloadJson;
          versions[data.sectionKey] = typeof data.version === 'number' ? data.version : 1;
        }
      });
      onUpdate(docsMap, versions, snapshot.size);
    },
    (error) => {
      console.error('Firestore snapshot error:', error);
      onError(error);
    }
  );
}

export async function fetchPublicWorkspaceSectionsOnce(): Promise<{
  docsMap: Partial<Record<WorkspaceSectionKey, string>>;
  versions: Partial<Record<WorkspaceSectionKey, number>>;
  count: number;
}> {
  const docsMap: Partial<Record<WorkspaceSectionKey, string>> = {};
  const versions: Partial<Record<WorkspaceSectionKey, number>> = {};
  let count = 0;

  const results = await Promise.allSettled(
    WORKSPACE_SECTION_KEYS.map((key) => getDoc(doc(db, WORKSPACE_COLLECTION, key)))
  );

  results.forEach((res) => {
    if (res.status !== 'fulfilled' || !res.value.exists()) return;
    const data = res.value.data() as Partial<WorkspaceSectionDoc>;
    if (
      data.sectionKey &&
      WORKSPACE_SECTION_KEYS.includes(data.sectionKey) &&
      typeof data.payloadJson === 'string'
    ) {
      docsMap[data.sectionKey] = data.payloadJson;
      versions[data.sectionKey] = typeof data.version === 'number' ? data.version : 1;
      count += 1;
    }
  });

  // Fallback for networks/extensions that block Firestore SDK WebChannel/gRPC
  if (count === 0) {
    const base = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${WORKSPACE_COLLECTION}/`;
    const restResults = await Promise.allSettled(
      WORKSPACE_SECTION_KEYS.map(async (key) => {
        const resp = await fetch(`${base}${key}`);
        if (!resp.ok) return null;
        const json = (await resp.json()) as {
          fields?: {
            sectionKey?: { stringValue?: string };
            payloadJson?: { stringValue?: string };
            version?: { integerValue?: string };
          };
        };
        return {
          sectionKey: json.fields?.sectionKey?.stringValue,
          payloadJson: json.fields?.payloadJson?.stringValue,
          version: Number(json.fields?.version?.integerValue || '1'),
        };
      })
    );
    restResults.forEach((res) => {
      if (res.status !== 'fulfilled' || !res.value) return;
      const { sectionKey, payloadJson, version } = res.value;
      if (
        sectionKey &&
        WORKSPACE_SECTION_KEYS.includes(sectionKey as WorkspaceSectionKey) &&
        typeof payloadJson === 'string'
      ) {
        const k = sectionKey as WorkspaceSectionKey;
        docsMap[k] = payloadJson;
        versions[k] = Number.isFinite(version) && version > 0 ? version : 1;
        count += 1;
      }
    });
  }

  return { docsMap, versions, count };
}

export async function fetchWorkspaceSectionsOnce(): Promise<{
  docsMap: Partial<Record<WorkspaceSectionKey, string>>;
  versions: Partial<Record<WorkspaceSectionKey, number>>;
  count: number;
}> {
  try {
    const snap = await getDocs(query(collection(db, WORKSPACE_COLLECTION), limit(25)));
    const docsMap: Partial<Record<WorkspaceSectionKey, string>> = {};
    const versions: Partial<Record<WorkspaceSectionKey, number>> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as WorkspaceSectionDoc;
      if (WORKSPACE_SECTION_KEYS.includes(data.sectionKey)) {
        docsMap[data.sectionKey] = data.payloadJson;
        versions[data.sectionKey] = typeof data.version === 'number' ? data.version : 1;
      }
    });
    return { docsMap, versions, count: snap.size };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, WORKSPACE_COLLECTION);
  }
}

export const MAX_SECTION_BYTES = 245000;

export function getSectionLabel(sectionKey: WorkspaceSectionKey): string {
  return SECTION_PERMISSION_META.find((m) => m.key === sectionKey)?.label || sectionKey;
}

export async function saveSectionToCloud(
  sectionKey: WorkspaceSectionKey,
  payloadJson: string,
  userId: string,
  nextVersion: number
): Promise<void> {
  if (payloadJson.length > MAX_SECTION_BYTES) {
    const kb = Math.round(payloadJson.length / 1024);
    throw new Error(
      `Ukuran data "${getSectionLabel(sectionKey)}" mencapai ${kb} KB (batas Firestore 245 KB). Gunakan link Google Drive untuk foto agar lebih hemat.`
    );
  }
  const path = `${WORKSPACE_COLLECTION}/${sectionKey}`;
  try {
    await setDoc(doc(db, WORKSPACE_COLLECTION, sectionKey), {
      sectionKey,
      payloadJson,
      version: Math.min(Math.max(1, Math.floor(nextVersion)), 1000000),
      updatedBy: userId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function uploadAllSectionsToCloud(
  state: TcArchiveState,
  userId: string,
  existingVersions: Partial<Record<WorkspaceSectionKey, number>>
): Promise<Record<WorkspaceSectionKey, string>> {
  const batch = writeBatch(db);
  const uploaded: Record<string, string> = {};

  for (const key of WORKSPACE_SECTION_KEYS) {
    const payloadJson = extractSectionPayload(state, key);
    if (payloadJson.length > 245000) {
      throw new Error(
        `Bagian "${key}" terlalu besar (${Math.round(payloadJson.length / 1024)} KB). Kurangi data atau hapus URL gambar panjang.`
      );
    }
    const nextVersion = Math.min((existingVersions[key] || 0) + 1, 1000000);
    batch.set(doc(db, WORKSPACE_COLLECTION, key), {
      sectionKey: key,
      payloadJson,
      version: nextVersion,
      updatedBy: userId,
      updatedAt: serverTimestamp(),
    });
    uploaded[key] = payloadJson;
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, WORKSPACE_COLLECTION);
  }
  return uploaded as Record<WorkspaceSectionKey, string>;
}

export async function getMyAccessRecord(email: string): Promise<{
  found: boolean;
  role: 'pengurus' | 'admin';
  allowedSections: string[];
}> {
  const key = sanitizeEmailKey(email);
  const path = `${AUTHORIZED_EMAILS_COLLECTION}/${key}`;
  try {
    const snap = await getDoc(doc(db, AUTHORIZED_EMAILS_COLLECTION, key));
    if (!snap.exists()) {
      return { found: false, role: 'pengurus', allowedSections: [] };
    }
    const data = snap.data() as Partial<AuthorizedEmailEntry>;
    const role = data.role === 'admin' ? 'admin' : 'pengurus';
    const sections =
      role === 'admin'
        ? ['*']
        : Array.isArray(data.allowedSections)
        ? data.allowedSections
        : ['*'];
    return { found: true, role, allowedSections: sections };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listAuthorizedEmails(): Promise<AuthorizedEmailEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, AUTHORIZED_EMAILS_COLLECTION), limit(100)));
    const rows: AuthorizedEmailEntry[] = [];
    snap.forEach((d) => {
      const data = d.data() as Partial<AuthorizedEmailEntry>;
      rows.push({
        id: d.id,
        email: data.email || '',
        displayName: data.displayName || '',
        role: data.role === 'admin' ? 'admin' : 'pengurus',
        allowedSections: Array.isArray(data.allowedSections)
          ? data.allowedSections
          : ['*'],
        addedBy: data.addedBy || '',
      });
    });
    return rows.sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, AUTHORIZED_EMAILS_COLLECTION);
  }
}

export async function addAuthorizedEmail(
  email: string,
  displayName: string,
  role: 'pengurus' | 'admin',
  allowedSections: string[],
  addedByUid: string
): Promise<void> {
  const lower = email.trim().toLowerCase();
  const key = sanitizeEmailKey(lower);
  if (!key || !lower.includes('@')) {
    throw new Error('Masukkan alamat email Google yang valid.');
  }
  const cleanSections =
    role === 'admin' ? ['*'] : allowedSections.slice(0, 20);
  try {
    await setDoc(doc(db, AUTHORIZED_EMAILS_COLLECTION, key), {
      email: lower,
      displayName: displayName.trim().slice(0, 100) || lower.split('@')[0],
      role,
      allowedSections: cleanSections,
      addedBy: addedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${AUTHORIZED_EMAILS_COLLECTION}/${key}`);
  }
}

export async function updateAuthorizedEmailAccess(
  emailKey: string,
  displayName: string,
  role: 'pengurus' | 'admin',
  allowedSections: string[]
): Promise<void> {
  const cleanSections =
    role === 'admin' ? ['*'] : allowedSections.slice(0, 20);
  try {
    await updateDoc(doc(db, AUTHORIZED_EMAILS_COLLECTION, emailKey), {
      displayName: displayName.trim().slice(0, 100) || 'Pengurus',
      role,
      allowedSections: cleanSections,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${AUTHORIZED_EMAILS_COLLECTION}/${emailKey}`);
  }
}

export async function removeAuthorizedEmail(emailKey: string): Promise<void> {
  try {
    await deleteDoc(doc(db, AUTHORIZED_EMAILS_COLLECTION, emailKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${AUTHORIZED_EMAILS_COLLECTION}/${emailKey}`);
  }
}
