import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'overview'
  | 'members'
  | 'jobdesks'
  | 'birthdays'
  | 'programs'
  | 'attendance'
  | 'calendar-dept'
  | 'calendar-academic'
  | 'letters'
  | 'letter-tracker'
  | 'templates'
  | 'archive'
  | 'settings';

export type MemberStatus = 'aktif' | 'demisioner' | 'cuti';
export type ProgramCategory = 'pendidikan' | 'pengabdian' | 'internal';
export type ProgramStatus = 'rencana' | 'berjalan' | 'selesai' | 'ditunda';
export type LetterType = 'masuk' | 'keluar';
export type LetterTrackerStatus = 'draft' | 'review' | 'ttd' | 'terkirim' | 'diarsipkan';
export type TemplateCategory = 'undangan' | 'peminjaman' | 'permohonan' | 'keterangan' | 'kerjasama' | 'lainnya';
export type CalendarType = 'akademik' | 'departemen';
export type CalendarCategory = 'rapat' | 'proker' | 'deadline' | 'ujian' | 'libur' | 'krs' | 'lainnya';
export type AttendanceStatus = 'hadir' | 'izin' | 'sakit' | 'alpa';
export type PengurusRole = 'pengurus' | 'admin';

export interface AuthorizedEmail {
  id: string;
  email: string;
  displayName: string;
  role: PengurusRole;
  addedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WorkspaceSettings {
  departmentName: string;
  cabinetName: string;
  activePeriodId: string;
  periods: string[];
  editPinHash: string;
  seedInitialized: boolean;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export interface Member {
  id: string;
  name: string;
  nim: string;
  division: string;
  role: string;
  periodId: string;
  birthDate: string;
  status: MemberStatus;
  notes: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MemberContact {
  email: string;
  phone: string;
  address: string;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export interface Program {
  id: string;
  title: string;
  category: ProgramCategory;
  periodId: string;
  pic: string;
  schedule: string;
  status: ProgramStatus;
  target: string;
  realization: string;
  score: number;
  evaluation: string;
  followUp: string;
  docLink: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Letter {
  id: string;
  letterNumber: string;
  type: LetterType;
  subject: string;
  counterparty: string;
  letterDate: string;
  dueDate: string;
  periodId: string;
  trackerStatus: LetterTrackerStatus;
  pic: string;
  notes: string;
  fileUrl: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LetterTemplate {
  id: string;
  title: string;
  category: TemplateCategory;
  summary: string;
  body: string;
  placeholders: string[];
  docUrl: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  calendarType: CalendarType;
  category: CalendarCategory;
  startDate: string;
  endDate: string;
  location: string;
  description: string;
  periodId: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Jobdesk {
  id: string;
  title: string;
  division: string;
  summary: string;
  responsibilities: string[];
  cadence: string;
  sopUrl: string;
  order: number;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Meeting {
  id: string;
  title: string;
  meetingDate: string;
  location: string;
  summary: string;
  minutesUrl: string;
  periodId: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AttendanceRecord {
  id: string;
  memberName: string;
  division: string;
  status: AttendanceStatus;
  note: string;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}
