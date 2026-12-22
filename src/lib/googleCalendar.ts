import type { TcMember } from '../tcTypes';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const DEFAULT_TIMEZONE = 'Asia/Jakarta';

export class CalendarAuthError extends Error {
  constructor(message = 'Sesi akses Google Calendar berakhir. Silakan hubungkan ulang.') {
    super(message);
    this.name = 'CalendarAuthError';
  }
}

export interface BirthdayReminderConfig {
  /** 0 = Hari-H, 1 = H-1, 2 = H-2, 3 = H-3 */
  offsetDays: number;
  /** Format HH:mm in WIB (Asia/Jakarta) */
  time: string;
  /** Include extra popup notification 24 hours earlier for design prep */
  includePrepAlert: boolean;
}

export interface SyncedBirthdayEvent {
  id: string;
  memberId: string;
  summary: string;
  htmlLink?: string;
  startDateTime?: string;
  startDate?: string;
}

interface RawGoogleEvent {
  id?: string;
  summary?: string;
  htmlLink?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatLocalDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseTimeParts(time: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  const hour = match ? Math.min(23, Math.max(0, Number(match[1]))) : 8;
  const minute = match ? Math.min(59, Math.max(0, Number(match[2]))) : 0;
  return { hour, minute };
}

function getSafeDayInYear(year: number, month1To12: number, day: number): number {
  const lastDay = new Date(year, month1To12, 0).getDate();
  return Math.min(Math.max(1, day), lastDay);
}

/**
 * Returns the next upcoming birthday date (at midnight local) adjusted by offsetDays.
 */
export function getNextReminderDate(
  bMonth: number,
  bDay: number,
  offsetDays: number
): Date {
  const safeMonth = Math.min(12, Math.max(1, bMonth || 1));
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const thisYearDay = getSafeDayInYear(now.getFullYear(), safeMonth, bDay || 1);
  let target = new Date(now.getFullYear(), safeMonth - 1, thisYearDay);
  target.setDate(target.getDate() - offsetDays);

  if (target < todayStart) {
    const nextYear = now.getFullYear() + 1;
    const nextYearDay = getSafeDayInYear(nextYear, safeMonth, bDay || 1);
    target = new Date(nextYear, safeMonth - 1, nextYearDay);
    target.setDate(target.getDate() - offsetDays);
  }
  return target;
}

function buildEventBody(member: TcMember, config: BirthdayReminderConfig) {
  const { hour, minute } = parseTimeParts(config.time);
  const startDay = getNextReminderDate(member.bMonth, member.bDay, config.offsetDays);
  const startObj = new Date(
    startDay.getFullYear(),
    startDay.getMonth(),
    startDay.getDate(),
    hour,
    minute,
    0
  );
  const endObj = new Date(startObj.getTime() + 30 * 60 * 1000);

  const startDateTime = `${formatLocalDate(startObj)}T${pad2(startObj.getHours())}:${pad2(
    startObj.getMinutes()
  )}:00`;
  const endDateTime = `${formatLocalDate(endObj)}T${pad2(endObj.getHours())}:${pad2(
    endObj.getMinutes()
  )}:00`;

  const igClean = member.ig.replace(/^@/, '').trim();
  const offsetTag = config.offsetDays === 0 ? 'Hari-H' : `H-${config.offsetDays}`;

  const descLines = [
    `Pengingat Posting Fams's Birthday (${offsetTag}) — Arsip Pendidikan & Pengabdian TC SV IPB`,
    '',
    `Nama: ${member.name}`,
    `Jabatan: ${member.role}`,
    `Prodi / Angkatan: ${member.major} ${member.batch}`,
    `Tanggal Ulang Tahun: ${member.birthday}`,
    `Status Ucapan Saat Ini: ${member.bProcess || 'Belum'}`,
  ];
  if (igClean) {
    descLines.push(`Instagram: @${igClean} (https://instagram.com/${igClean})`);
  }
  if (member.photoLink) {
    descLines.push(`Link Foto: ${member.photoLink}`);
  }
  descLines.push('', 'Jangan lupa siapkan desain dan post ucapan tepat waktu!');

  const overrides: { method: 'popup'; minutes: number }[] = [
    { method: 'popup', minutes: 0 },
  ];
  if (config.includePrepAlert) {
    overrides.push({ method: 'popup', minutes: config.offsetDays === 0 ? 1440 : 60 });
  }

  return {
    summary: `🎂 Post Ultah: ${member.name} (${member.birthday})`,
    description: descLines.join('\n'),
    start: {
      dateTime: startDateTime,
      timeZone: DEFAULT_TIMEZONE,
    },
    end: {
      dateTime: endDateTime,
      timeZone: DEFAULT_TIMEZONE,
    },
    recurrence: ['RRULE:FREQ=YEARLY'],
    reminders: {
      useDefault: false,
      overrides,
    },
    extendedProperties: {
      private: {
        tcBirthdayApp: 'true',
        tcMemberId: member.id,
        tcOffsetDays: String(config.offsetDays),
      },
    },
  };
}

async function handleResponse(res: Response): Promise<unknown> {
  if (res.status === 401) {
    throw new CalendarAuthError();
  }
  if (res.status === 403) {
    throw new Error(
      'Izin Google Calendar belum diberikan atau ditolak. Hubungkan ulang akun Google dan centang izin Calendar.'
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
    throw new Error(detail || `Permintaan Google Calendar gagal (kode ${res.status}).`);
  }
  return res.json();
}

export async function listSyncedBirthdayEvents(
  accessToken: string
): Promise<Record<string, SyncedBirthdayEvent>> {
  const url = `${CALENDAR_API_BASE}?privateExtendedProperty=tcBirthdayApp%3Dtrue&singleEvents=false&maxResults=250`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await handleResponse(res)) as { items?: RawGoogleEvent[] };
  const map: Record<string, SyncedBirthdayEvent> = {};
  for (const item of data?.items || []) {
    if (!item.id || item.status === 'cancelled') continue;
    const memberId = item.extendedProperties?.private?.tcMemberId;
    if (!memberId) continue;
    map[memberId] = {
      id: item.id,
      memberId,
      summary: item.summary || '',
      htmlLink: item.htmlLink,
      startDateTime: item.start?.dateTime,
      startDate: item.start?.date,
    };
  }
  return map;
}

export async function upsertBirthdayReminderEvent(
  accessToken: string,
  member: TcMember,
  config: BirthdayReminderConfig,
  existingEventId?: string
): Promise<SyncedBirthdayEvent> {
  const body = buildEventBody(member, config);
  const url = existingEventId
    ? `${CALENDAR_API_BASE}/${encodeURIComponent(existingEventId)}`
    : CALENDAR_API_BASE;
  const method = existingEventId ? 'PATCH' : 'POST';

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const saved = (await handleResponse(res)) as RawGoogleEvent;
  return {
    id: saved.id || existingEventId || '',
    memberId: member.id,
    summary: saved.summary || body.summary,
    htmlLink: saved.htmlLink,
    startDateTime: saved.start?.dateTime,
    startDate: saved.start?.date,
  };
}

export async function deleteBirthdayReminderEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleResponse(res);
}

export async function syncManyBirthdayReminders(
  accessToken: string,
  members: TcMember[],
  config: BirthdayReminderConfig,
  existingMap: Record<string, SyncedBirthdayEvent>,
  onProgress?: (done: number, total: number) => void
): Promise<{
  created: number;
  updated: number;
  nextMap: Record<string, SyncedBirthdayEvent>;
}> {
  let created = 0;
  let updated = 0;
  const nextMap: Record<string, SyncedBirthdayEvent> = { ...existingMap };
  const total = members.length;

  for (let i = 0; i < members.length; i++) {
    const member = members[i];
    const existing = existingMap[member.id];
    const saved = await upsertBirthdayReminderEvent(
      accessToken,
      member,
      config,
      existing?.id
    );
    nextMap[member.id] = saved;
    if (existing) {
      updated += 1;
    } else {
      created += 1;
    }
    onProgress?.(i + 1, total);
  }

  return { created, updated, nextMap };
}
