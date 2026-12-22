import type { TcCalendarSemester } from '../tcTypes';

export interface IdHoliday {
  date: string; // YYYY-MM-DD
  name: string;
  type: 'nasional' | 'cuti';
}

export interface ParsedAcademicDayItem {
  id: string;
  semesterName: string;
  category: string;
  title: string;
  rawDate: string;
  kind: 'event' | 'replacement-holiday' | 'replacement-sub' | 'graduation';
}

/**
 * Daftar resmi Hari Libur Nasional & Cuti Bersama Indonesia (SKB 3 Menteri)
 * 2025 (paruh kedua + utama), 2026 (lengkap), dan 2027 (lengkap).
 */
export const INDONESIA_HOLIDAYS: IdHoliday[] = [
  // --- 2025 ---
  { date: '2025-01-01', name: 'Tahun Baru 2025 Masehi', type: 'nasional' },
  { date: '2025-01-27', name: 'Isra Mikraj Nabi Muhammad SAW', type: 'nasional' },
  { date: '2025-01-28', name: 'Cuti Bersama Imlek 2576', type: 'cuti' },
  { date: '2025-01-29', name: 'Tahun Baru Imlek 2576 Kongzili', type: 'nasional' },
  { date: '2025-03-28', name: 'Cuti Bersama Nyepi', type: 'cuti' },
  { date: '2025-03-29', name: 'Hari Suci Nyepi (Saka 1947)', type: 'nasional' },
  { date: '2025-03-31', name: 'Hari Raya Idulfitri 1446 H', type: 'nasional' },
  { date: '2025-04-01', name: 'Hari Raya Idulfitri 1446 H', type: 'nasional' },
  { date: '2025-04-18', name: 'Wafat Yesus Kristus', type: 'nasional' },
  { date: '2025-04-20', name: 'Kebangkitan Yesus Kristus (Paskah)', type: 'nasional' },
  { date: '2025-05-01', name: 'Hari Buruh Internasional', type: 'nasional' },
  { date: '2025-05-12', name: 'Hari Raya Waisak 2569 BE', type: 'nasional' },
  { date: '2025-05-29', name: 'Kenaikan Yesus Kristus', type: 'nasional' },
  { date: '2025-06-01', name: 'Hari Lahir Pancasila', type: 'nasional' },
  { date: '2025-06-06', name: 'Hari Raya Iduladha 1446 H', type: 'nasional' },
  { date: '2025-06-27', name: 'Tahun Baru Islam 1447 H', type: 'nasional' },
  { date: '2025-08-17', name: 'Hari Proklamasi Kemerdekaan RI', type: 'nasional' },
  { date: '2025-08-18', name: 'Cuti Bersama Kemerdekaan RI', type: 'cuti' },
  { date: '2025-09-05', name: 'Maulid Nabi Muhammad SAW', type: 'nasional' },
  { date: '2025-12-25', name: 'Kelahiran Yesus Kristus (Natal)', type: 'nasional' },
  { date: '2025-12-26', name: 'Cuti Bersama Hari Raya Natal', type: 'cuti' },

  // --- 2026 (SKB 3 Menteri: 17 Libur Nasional + 8 Cuti Bersama) ---
  { date: '2026-01-01', name: 'Tahun Baru 2026 Masehi', type: 'nasional' },
  { date: '2026-01-16', name: 'Isra Mikraj Nabi Muhammad SAW', type: 'nasional' },
  { date: '2026-02-16', name: 'Cuti Bersama Tahun Baru Imlek 2577', type: 'cuti' },
  { date: '2026-02-17', name: 'Tahun Baru Imlek 2577 Kongzili', type: 'nasional' },
  { date: '2026-03-18', name: 'Cuti Bersama Hari Suci Nyepi', type: 'cuti' },
  { date: '2026-03-19', name: 'Hari Suci Nyepi (Saka 1948)', type: 'nasional' },
  { date: '2026-03-20', name: 'Cuti Bersama Idulfitri 1447 H', type: 'cuti' },
  { date: '2026-03-21', name: 'Hari Raya Idulfitri 1447 H', type: 'nasional' },
  { date: '2026-03-22', name: 'Hari Raya Idulfitri 1447 H', type: 'nasional' },
  { date: '2026-03-23', name: 'Cuti Bersama Idulfitri 1447 H', type: 'cuti' },
  { date: '2026-03-24', name: 'Cuti Bersama Idulfitri 1447 H', type: 'cuti' },
  { date: '2026-04-03', name: 'Wafat Yesus Kristus (Jumat Agung)', type: 'nasional' },
  { date: '2026-04-05', name: 'Kebangkitan Yesus Kristus (Paskah)', type: 'nasional' },
  { date: '2026-05-01', name: 'Hari Buruh Internasional', type: 'nasional' },
  { date: '2026-05-14', name: 'Kenaikan Yesus Kristus', type: 'nasional' },
  { date: '2026-05-15', name: 'Cuti Bersama Kenaikan Yesus Kristus', type: 'cuti' },
  { date: '2026-05-27', name: 'Hari Raya Iduladha 1447 H', type: 'nasional' },
  { date: '2026-05-28', name: 'Cuti Bersama Iduladha 1447 H', type: 'cuti' },
  { date: '2026-05-31', name: 'Hari Raya Waisak 2570 BE', type: 'nasional' },
  { date: '2026-06-01', name: 'Hari Lahir Pancasila', type: 'nasional' },
  { date: '2026-06-16', name: 'Tahun Baru Islam 1448 H', type: 'nasional' },
  { date: '2026-08-17', name: 'Hari Proklamasi Kemerdekaan RI', type: 'nasional' },
  { date: '2026-08-25', name: 'Maulid Nabi Muhammad SAW', type: 'nasional' },
  { date: '2026-12-24', name: 'Cuti Bersama Hari Raya Natal', type: 'cuti' },
  { date: '2026-12-25', name: 'Kelahiran Yesus Kristus (Natal)', type: 'nasional' },

  // --- 2027 (SKB 3 Menteri: 18 Libur Nasional + 8 Cuti Bersama) ---
  { date: '2027-01-01', name: 'Tahun Baru 2027 Masehi', type: 'nasional' },
  { date: '2027-01-05', name: 'Isra Mikraj Nabi Muhammad SAW (1448 H)', type: 'nasional' },
  { date: '2027-02-05', name: 'Cuti Bersama Tahun Baru Imlek 2578', type: 'cuti' },
  { date: '2027-02-06', name: 'Tahun Baru Imlek 2578 Kongzili', type: 'nasional' },
  { date: '2027-03-08', name: 'Hari Suci Nyepi (Saka 1949)', type: 'nasional' },
  { date: '2027-03-09', name: 'Cuti Bersama Idulfitri 1448 H', type: 'cuti' },
  { date: '2027-03-10', name: 'Hari Raya Idulfitri 1448 H', type: 'nasional' },
  { date: '2027-03-11', name: 'Hari Raya Idulfitri 1448 H', type: 'nasional' },
  { date: '2027-03-12', name: 'Cuti Bersama Idulfitri 1448 H', type: 'cuti' },
  { date: '2027-03-15', name: 'Cuti Bersama Idulfitri 1448 H', type: 'cuti' },
  { date: '2027-03-25', name: 'Cuti Bersama Wafat Yesus Kristus', type: 'cuti' },
  { date: '2027-03-26', name: 'Wafat Yesus Kristus', type: 'nasional' },
  { date: '2027-03-28', name: 'Kebangkitan Yesus Kristus (Paskah)', type: 'nasional' },
  { date: '2027-05-01', name: 'Hari Buruh Internasional', type: 'nasional' },
  { date: '2027-05-06', name: 'Kenaikan Yesus Kristus', type: 'nasional' },
  { date: '2027-05-17', name: 'Hari Raya Iduladha 1448 H', type: 'nasional' },
  { date: '2027-05-18', name: 'Cuti Bersama Iduladha 1448 H', type: 'cuti' },
  { date: '2027-05-19', name: 'Cuti Bersama Waisak 2571 BE', type: 'cuti' },
  { date: '2027-05-20', name: 'Hari Raya Waisak 2571 BE', type: 'nasional' },
  { date: '2027-06-01', name: 'Hari Lahir Pancasila', type: 'nasional' },
  { date: '2027-06-06', name: 'Tahun Baru Islam 1449 H', type: 'nasional' },
  { date: '2027-08-15', name: 'Maulid Nabi Muhammad SAW', type: 'nasional' },
  { date: '2027-08-17', name: 'Hari Proklamasi Kemerdekaan RI', type: 'nasional' },
  { date: '2027-12-24', name: 'Cuti Bersama Hari Raya Natal', type: 'cuti' },
  { date: '2027-12-25', name: 'Kelahiran Yesus Kristus (Natal)', type: 'nasional' },
  { date: '2027-12-26', name: 'Isra Mikraj Nabi Muhammad SAW (1449 H)', type: 'nasional' },
];

const HOLIDAY_MAP: Record<string, IdHoliday[]> = {};
for (const h of INDONESIA_HOLIDAYS) {
  if (!HOLIDAY_MAP[h.date]) HOLIDAY_MAP[h.date] = [];
  HOLIDAY_MAP[h.date].push(h);
}

export function getHolidaysForDate(isoDate: string): IdHoliday[] {
  return HOLIDAY_MAP[isoDate] || [];
}

const ID_MONTH_LOOKUP: Record<string, number> = {
  jan: 0,
  januari: 0,
  feb: 1,
  februari: 1,
  mar: 2,
  maret: 2,
  apr: 3,
  april: 3,
  mei: 4,
  jun: 5,
  juni: 5,
  jul: 6,
  juli: 6,
  agu: 7,
  agt: 7,
  agst: 7,
  agustus: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

const MONTH_PATTERN =
  '(januari|jan|februari|feb|maret|mar|april|apr|mei|juni|jun|juli|jul|agustus|agst|agt|agu|september|sept|sep|oktober|okt|november|nov|desember|des)';

function parseMonth(tok: string): number | null {
  const key = tok.trim().toLowerCase();
  return key in ID_MONTH_LOOKUP ? ID_MONTH_LOOKUP[key] : null;
}

/**
 * Extracts concrete date ranges from Indonesian free-text academic date strings.
 * Handles formats like:
 * - "18 Agustus 2026"
 * - "20 – 28 Juli 2026"
 * - "31 Juli – 1 Agustus 2026"
 * - "28 Desember 2026 – 5 Februari 2027"
 * - "Tahap I: 23–30 Jul 2026 · Tahap II: 19–21 Agst 2026"
 */
export function extractDateRangesFromText(text: string): { start: Date; end: Date; labelPrefix?: string }[] {
  if (!text || !text.trim()) return [];
  const results: { start: Date; end: Date; labelPrefix?: string }[] = [];
  const segments = text.split(/[·/]+/);

  const crossYearRe = new RegExp(
    `(\\d{1,2})\\s+${MONTH_PATTERN}\\s+(\\d{4})\\s*[–—-]\\s*(\\d{1,2})\\s+${MONTH_PATTERN}\\s+(\\d{4})`,
    'i'
  );
  const crossMonthRe = new RegExp(
    `(\\d{1,2})\\s+${MONTH_PATTERN}\\s*[–—-]\\s*(\\d{1,2})\\s+${MONTH_PATTERN}\\s+(\\d{4})`,
    'i'
  );
  const sameMonthRe = new RegExp(
    `(\\d{1,2})\\s*[–—-]\\s*(\\d{1,2})\\s+${MONTH_PATTERN}\\s+(\\d{4})`,
    'i'
  );
  const singleDateRe = new RegExp(`(\\d{1,2})\\s+${MONTH_PATTERN}\\s+(\\d{4})`, 'i');

  for (const rawSeg of segments) {
    const seg = rawSeg.trim();
    if (!seg) continue;

    let labelPrefix = '';
    const colonIdx = seg.indexOf(':');
    let datePart = seg;
    if (colonIdx > 0 && colonIdx < 24) {
      labelPrefix = seg.slice(0, colonIdx).trim();
      datePart = seg.slice(colonIdx + 1).trim();
    }

    const mCY = crossYearRe.exec(datePart);
    if (mCY) {
      const m1 = parseMonth(mCY[2]);
      const m2 = parseMonth(mCY[5]);
      if (m1 !== null && m2 !== null) {
        results.push({
          start: new Date(Number(mCY[3]), m1, Number(mCY[1])),
          end: new Date(Number(mCY[6]), m2, Number(mCY[4])),
          labelPrefix: labelPrefix || undefined,
        });
        continue;
      }
    }

    const mCM = crossMonthRe.exec(datePart);
    if (mCM) {
      const m1 = parseMonth(mCM[2]);
      const m2 = parseMonth(mCM[4]);
      const y = Number(mCM[5]);
      if (m1 !== null && m2 !== null) {
        results.push({
          start: new Date(y, m1, Number(mCM[1])),
          end: new Date(y, m2, Number(mCM[3])),
          labelPrefix: labelPrefix || undefined,
        });
        continue;
      }
    }

    const mSM = sameMonthRe.exec(datePart);
    if (mSM) {
      const m = parseMonth(mSM[3]);
      const y = Number(mSM[4]);
      if (m !== null) {
        results.push({
          start: new Date(y, m, Number(mSM[1])),
          end: new Date(y, m, Number(mSM[2])),
          labelPrefix: labelPrefix || undefined,
        });
        continue;
      }
    }

    const mS = singleDateRe.exec(datePart);
    if (mS) {
      const m = parseMonth(mS[2]);
      const y = Number(mS[3]);
      if (m !== null) {
        const dt = new Date(y, m, Number(mS[1]));
        results.push({
          start: dt,
          end: dt,
          labelPrefix: labelPrefix || undefined,
        });
      }
    }
  }

  return results;
}

/**
 * Builds an ISO-date keyed map of all IPB academic events across all semesters
 * so they appear automatically on the visual Kalender Departemen grid.
 */
export function buildAcademicEventMap(
  calendars: TcCalendarSemester[]
): Record<string, ParsedAcademicDayItem[]> {
  const map: Record<string, ParsedAcademicDayItem[]> = {};

  const addRange = (
    start: Date,
    end: Date,
    item: ParsedAcademicDayItem
  ) => {
    const safeStart = start <= end ? start : end;
    const safeEnd = start <= end ? end : start;
    // Cap absurd ranges (> 120 days) to prevent memory bloat on typos
    const cur = new Date(safeStart.getFullYear(), safeStart.getMonth(), safeStart.getDate());
    let steps = 0;
    while (cur <= safeEnd && steps < 120) {
      const key = toIsoDate(cur);
      if (!map[key]) map[key] = [];
      map[key].push(item);
      cur.setDate(cur.getDate() + 1);
      steps += 1;
    }
  };

  for (const sem of calendars || []) {
    for (const ev of sem.events || []) {
      const ranges = extractDateRangesFromText(ev.date);
      ranges.forEach((r, idx) => {
        addRange(r.start, r.end, {
          id: `${sem.id}-${ev.id}-${idx}`,
          semesterName: sem.name,
          category: ev.category || 'Akademik',
          title: r.labelPrefix ? `${ev.title} (${r.labelPrefix})` : ev.title,
          rawDate: ev.date,
          kind: 'event',
        });
      });
    }

    for (const rp of sem.replacements || []) {
      const holRanges = extractDateRangesFromText(rp.holiday);
      holRanges.forEach((r, idx) => {
        addRange(r.start, r.end, {
          id: `${sem.id}-${rp.id}-hol-${idx}`,
          semesterName: sem.name,
          category: 'Libur Kuliah',
          title: `Libur Kuliah → Ganti ${rp.substitute}`,
          rawDate: rp.holiday,
          kind: 'replacement-holiday',
        });
      });
      const subRanges = extractDateRangesFromText(rp.substitute);
      subRanges.forEach((r, idx) => {
        addRange(r.start, r.end, {
          id: `${sem.id}-${rp.id}-sub-${idx}`,
          semesterName: sem.name,
          category: 'Kuliah Pengganti',
          title: `Kuliah Pengganti (${rp.holiday})`,
          rawDate: rp.substitute,
          kind: 'replacement-sub',
        });
      });
    }

    for (const gr of sem.graduations || []) {
      const ranges = extractDateRangesFromText(gr.date);
      ranges.forEach((r, idx) => {
        addRange(r.start, r.end, {
          id: `${sem.id}-${gr.id}-${idx}`,
          semesterName: sem.name,
          category: 'Wisuda',
          title: `Wisuda ${gr.stage}`,
          rawDate: gr.date,
          kind: 'graduation',
        });
      });
    }
  }

  return map;
}
