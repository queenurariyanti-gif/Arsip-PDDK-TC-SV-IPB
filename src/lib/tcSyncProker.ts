import { extractDateRangesFromText, parseIsoDate, toIsoDate } from './idCalendarData';
import { uid } from '../tcData';
import type {
  TcArchiveState,
  TcCommitteePeriod,
  TcCommitteeProgram,
  TcDeptCalendarEvent,
  TcProker,
} from '../tcTypes';

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function normalizeText(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getSearchTokens(value: string): string[] {
  const stop = new Set(['dan', 'the', 'and', 'for', 'to', 'of', 'internal', 'program', 'kerja']);
  return normalizeText(value)
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !stop.has(tok));
}

export function namesMatchProker(a: string, b: string): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) return true;

  const ta = getSearchTokens(a);
  const tb = getSearchTokens(b);
  if (ta.length === 0 || tb.length === 0) return false;
  const setB = new Set(tb);
  const overlap = ta.filter((t) => setB.has(t)).length;
  return overlap >= 1 && overlap >= Math.min(ta.length, tb.length);
}

/**
 * Finds the best matching Proker for a given committee program or calendar event.
 */
export function findMatchingProker(
  prokers: TcProker[],
  opts: { prokerId?: string; name?: string }
): TcProker | undefined {
  if (opts.prokerId) {
    const exact = prokers.find((p) => p.id === opts.prokerId);
    if (exact) return exact;
  }
  const candidate = (opts.name || '').trim();
  if (!candidate) return undefined;

  // Prefer exact normalized match first
  const normCandidate = normalizeText(candidate);
  const exactName = prokers.find((p) => normalizeText(p.name) === normCandidate);
  if (exactName) return exactName;

  // Check fullName match (e.g. "Tax Center Goes to School (TCGS) 2026" vs "TCGS 2026")
  const byFull = prokers.find(
    (p) =>
      namesMatchProker(candidate, p.name) ||
      (p.fullName ? namesMatchProker(candidate, p.fullName) : false)
  );
  return byFull;
}

export function findCommitteeLocation(
  committees: TcCommitteePeriod[],
  proker: Pick<TcProker, 'id' | 'name' | 'fullName'>
): { periodId: string; programId: string; program: TcCommitteeProgram } | null {
  for (const period of committees) {
    for (const prog of period.programs) {
      if (prog.prokerId && prog.prokerId === proker.id) {
        return { periodId: period.id, programId: prog.id, program: prog };
      }
    }
  }
  for (const period of committees) {
    for (const prog of period.programs) {
      if (
        namesMatchProker(prog.name, proker.name) ||
        (proker.fullName && namesMatchProker(prog.name, proker.fullName))
      ) {
        return { periodId: period.id, programId: prog.id, program: prog };
      }
    }
  }
  return null;
}

export function findMainDeptEvent(
  deptEvents: TcDeptCalendarEvent[],
  proker: Pick<TcProker, 'id' | 'name' | 'fullName'>
): TcDeptCalendarEvent | undefined {
  const byId = deptEvents.find((ev) => ev.prokerId === proker.id && ev.category === 'Proker');
  if (byId) return byId;
  const anyById = deptEvents.find((ev) => ev.prokerId === proker.id);
  if (anyById) return anyById;
  return deptEvents.find(
    (ev) =>
      ev.category === 'Proker' &&
      (namesMatchProker(ev.title, proker.name) ||
        (proker.fullName ? namesMatchProker(ev.title, proker.fullName) : false))
  );
}

export function formatTimelineLabel(startDate?: string, endDate?: string): string {
  if (!startDate) return '';
  const s = parseIsoDate(startDate);
  const e = endDate && endDate >= startDate ? parseIsoDate(endDate) : s;
  const sDay = s.getDate();
  const sMon = SHORT_MONTHS_ID[s.getMonth()];
  const sYr = s.getFullYear();

  if (toIsoDate(s) === toIsoDate(e)) {
    return `${sDay} ${sMon} ${sYr}`;
  }
  const eDay = e.getDate();
  const eMon = SHORT_MONTHS_ID[e.getMonth()];
  const eYr = e.getFullYear();
  if (sYr === eYr && s.getMonth() === e.getMonth()) {
    return `${sDay} – ${eDay} ${sMon} ${sYr}`;
  }
  if (sYr === eYr) {
    return `${sDay} ${sMon} – ${eDay} ${eMon} ${sYr}`;
  }
  return `${sDay} ${sMon} ${sYr} – ${eDay} ${eMon} ${eYr}`;
}

export function extractStartEndFromDateText(dateText?: string): {
  startDate?: string;
  endDate?: string;
} {
  if (!dateText || !dateText.trim()) return {};
  const ranges = extractDateRangesFromText(dateText);
  if (ranges.length === 0) return {};
  return {
    startDate: toIsoDate(ranges[0].start),
    endDate: toIsoDate(ranges[0].end),
  };
}

export function getQuarterBucketFromDate(
  isoDate?: string,
  category: 'Triwulan' | 'Bulanan' = 'Triwulan'
): { quarter: string; periodLabel: string; periodId: string } {
  if (category === 'Bulanan') {
    return {
      quarter: 'Rutin bulanan',
      periodLabel: 'PROKER BULANAN',
      periodId: 'c-bulanan',
    };
  }
  const month = isoDate ? parseIsoDate(isoDate).getMonth() + 1 : 1;
  if (month <= 4) {
    return {
      quarter: 'Triwulan 1 (Jan-Apr)',
      periodLabel: 'TRIWULAN I (JANUARI - APRIL)',
      periodId: 'c-tw1',
    };
  }
  if (month <= 8) {
    return {
      quarter: 'Triwulan 2 (Mei-Ags)',
      periodLabel: 'TRIWULAN II (MEI - AGUSTUS)',
      periodId: 'c-tw2',
    };
  }
  return {
    quarter: 'Triwulan 3 (Sep-Des)',
    periodLabel: 'TRIWULAN III (SEPTEMBER - DESEMBER)',
    periodId: 'c-tw3',
  };
}

export function getQuarterBucketFromQuarterText(
  quarterText?: string,
  category: 'Triwulan' | 'Bulanan' = 'Triwulan'
): { periodLabel: string; periodId: string } {
  if (category === 'Bulanan') {
    return { periodLabel: 'PROKER BULANAN', periodId: 'c-bulanan' };
  }
  const q = (quarterText || '').toLowerCase();
  if (q.includes('3') || q.includes('iii') || q.includes('sep') || q.includes('des')) {
    return { periodLabel: 'TRIWULAN III (SEPTEMBER - DESEMBER)', periodId: 'c-tw3' };
  }
  if (q.includes('2') || q.includes('ii') || q.includes('mei') || q.includes('ags') || q.includes('agu')) {
    return { periodLabel: 'TRIWULAN II (MEI - AGUSTUS)', periodId: 'c-tw2' };
  }
  return { periodLabel: 'TRIWULAN I (JANUARI - APRIL)', periodId: 'c-tw1' };
}

export function isLeadCommitteeRole(roleTitle: string): boolean {
  const norm = (roleTitle || '').toLowerCase();
  if (norm.includes('wakil')) return false;
  return norm.includes('ketua') || norm.includes('koordinator') || norm.includes('pj');
}

function getLeadPerson(program?: TcCommitteeProgram | null): string {
  if (!program) return '';
  const lead = program.roles.find((r) => isLeadCommitteeRole(r.title));
  return (lead?.person || '').trim();
}

function updateLeadRoleInProgram(program: TcCommitteeProgram, pj: string): TcCommitteeProgram {
  const leadIdx = program.roles.findIndex((r) => isLeadCommitteeRole(r.title));
  if (leadIdx < 0) return program;
  return {
    ...program,
    roles: program.roles.map((r, i) => (i === leadIdx ? { ...r, person: pj } : r)),
  };
}

function normalizeProkerTimeline(proker: TcProker): TcProker {
  let startDate = (proker.startDate || '').trim();
  let endDate = (proker.endDate || '').trim();
  let date = (proker.date || '').trim();

  if (!startDate && date) {
    const parsed = extractStartEndFromDateText(date);
    if (parsed.startDate) {
      startDate = parsed.startDate;
      endDate = parsed.endDate || parsed.startDate;
    }
  }
  if (startDate) {
    if (!endDate || endDate < startDate) endDate = startDate;
    date = formatTimelineLabel(startDate, endDate);
  }
  return {
    ...proker,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    date,
  };
}

function upsertCommitteeForProker(
  committees: TcCommitteePeriod[],
  proker: TcProker,
  createIfMissing: boolean
): TcCommitteePeriod[] {
  const loc = findCommitteeLocation(committees, proker);
  if (loc) {
    return committees.map((period) =>
      period.id !== loc.periodId
        ? period
        : {
            ...period,
            programs: period.programs.map((prog) => {
              if (prog.id !== loc.programId) return prog;
              let nextProg: TcCommitteeProgram = {
                ...prog,
                prokerId: proker.id,
                name: proker.name || prog.name,
                date: proker.date || prog.date || '',
                startDate: proker.startDate,
                endDate: proker.endDate,
                quarter: proker.quarter || prog.quarter || '',
              };
              if (proker.pj !== undefined) {
                nextProg = updateLeadRoleInProgram(nextProg, proker.pj);
              }
              return nextProg;
            }),
          }
    );
  }

  if (!createIfMissing) return committees;

  const bucket = proker.startDate
    ? getQuarterBucketFromDate(proker.startDate, proker.category)
    : getQuarterBucketFromQuarterText(proker.quarter, proker.category);

  const newProgram: TcCommitteeProgram = {
    id: uid('cp'),
    prokerId: proker.id,
    name: proker.name,
    date: proker.date || '',
    startDate: proker.startDate,
    endDate: proker.endDate,
    quarter: proker.quarter,
    roles:
      proker.category === 'Bulanan'
        ? [{ id: uid('r'), title: 'Koordinator', person: proker.pj || '' }]
        : [
            { id: uid('r'), title: 'Ketua Pelaksana', person: proker.pj || '' },
            { id: uid('r'), title: 'Wakil Ketua Pelaksana', person: '' },
            { id: uid('r'), title: 'Sekretaris', person: '' },
            { id: uid('r'), title: 'Bendahara', person: '' },
          ],
  };

  const existingPeriodIdx = committees.findIndex(
    (p) =>
      p.id === bucket.periodId ||
      p.periodLabel.toUpperCase().includes(bucket.periodLabel.split('(')[0].trim())
  );

  if (existingPeriodIdx >= 0) {
    return committees.map((p, idx) =>
      idx === existingPeriodIdx ? { ...p, programs: [...p.programs, newProgram] } : p
    );
  }

  return [
    ...committees,
    {
      id: bucket.periodId,
      periodLabel: bucket.periodLabel,
      programs: [newProgram],
    },
  ];
}

function upsertDeptEventForProker(
  deptEvents: TcDeptCalendarEvent[],
  proker: TcProker
): TcDeptCalendarEvent[] {
  const existing = findMainDeptEvent(deptEvents, proker);
  if (!proker.startDate) {
    // Keep existing calendar event details untouched if user only edited non-date fields
    if (!existing) return deptEvents;
    return deptEvents.map((ev) =>
      ev.id === existing.id
        ? {
            ...ev,
            prokerId: proker.id,
            title: proker.name || ev.title,
            pj: proker.pj || ev.pj,
            location: proker.location || ev.location,
          }
        : ev
    );
  }

  const normalizedEnd =
    proker.endDate && proker.endDate >= proker.startDate ? proker.endDate : proker.startDate;

  if (existing) {
    return deptEvents.map((ev) =>
      ev.id === existing.id
        ? {
            ...ev,
            prokerId: proker.id,
            title: proker.name || ev.title,
            startDate: proker.startDate || ev.startDate,
            endDate: normalizedEnd,
            time: proker.time ?? ev.time,
            pj: proker.pj !== undefined ? proker.pj : ev.pj,
            location: proker.location !== undefined ? proker.location : ev.location,
          }
        : ev
    );
  }

  return [
    ...deptEvents,
    {
      id: uid('dept'),
      prokerId: proker.id,
      title: proker.name,
      startDate: proker.startDate,
      endDate: normalizedEnd,
      category: 'Proker',
      pj: proker.pj || '',
      time: proker.time || '',
      location: proker.location || '',
      notes: proker.fullName || proker.desc || '',
    },
  ];
}

/**
 * Syncs changes made in Program Kerja -> Kalender Departemen & Struktur Kepanitiaan.
 */
export function syncFromProkerSave(
  state: TcArchiveState,
  rawProker: TcProker,
  isNew: boolean
): TcArchiveState {
  const normalized = normalizeProkerTimeline(rawProker);
  const nextProkers = isNew
    ? [normalized, ...state.prokers]
    : state.prokers.map((p) => (p.id === normalized.id ? normalized : p));

  const nextCommittees = upsertCommitteeForProker(state.committees, normalized, isNew);
  const nextDeptEvents = upsertDeptEventForProker(state.deptEvents || [], normalized);

  return {
    ...state,
    prokers: nextProkers,
    committees: nextCommittees,
    deptEvents: nextDeptEvents,
  };
}

/**
 * Deletes a Proker, removes its linked Kalender Departemen event, and unlinks its committee card.
 */
export function syncFromProkerDelete(state: TcArchiveState, prokerId: string): TcArchiveState {
  return {
    ...state,
    prokers: state.prokers.filter((p) => p.id !== prokerId),
    deptEvents: (state.deptEvents || []).filter((ev) => ev.prokerId !== prokerId),
    committees: state.committees.map((period) => ({
      ...period,
      programs: period.programs.map((prog) =>
        prog.prokerId === prokerId ? { ...prog, prokerId: undefined } : prog
      ),
    })),
  };
}

/**
 * Syncs changes made in Kalender Departemen -> Program Kerja & Struktur Kepanitiaan.
 * Only main 'Proker' events overwrite the proker's primary timeline (so Deadline/RADEPT
 * milestones don't accidentally replace the main event date).
 */
export function syncFromDeptEventSave(
  state: TcArchiveState,
  rawEvent: TcDeptCalendarEvent,
  isNew: boolean
): TcArchiveState {
  const matchedProker =
    rawEvent.prokerId
      ? state.prokers.find((p) => p.id === rawEvent.prokerId)
      : rawEvent.category === 'Proker'
      ? findMatchingProker(state.prokers, { name: rawEvent.title })
      : undefined;

  const event: TcDeptCalendarEvent = {
    ...rawEvent,
    endDate: rawEvent.endDate && rawEvent.endDate >= rawEvent.startDate ? rawEvent.endDate : rawEvent.startDate,
    prokerId: matchedProker ? matchedProker.id : rawEvent.prokerId || undefined,
  };

  const nextDeptEvents = isNew
    ? [...(state.deptEvents || []), event]
    : (state.deptEvents || []).map((ev) => (ev.id === event.id ? event : ev));

  if (!matchedProker || event.category !== 'Proker') {
    return {
      ...state,
      deptEvents: nextDeptEvents,
    };
  }

  const nextDateLabel = formatTimelineLabel(event.startDate, event.endDate);
  const nextBucket =
    matchedProker.category === 'Triwulan'
      ? getQuarterBucketFromDate(event.startDate, 'Triwulan')
      : null;

  const updatedProker: TcProker = {
    ...matchedProker,
    startDate: event.startDate,
    endDate: event.endDate,
    time: event.time || matchedProker.time,
    date: nextDateLabel,
    location: event.location || matchedProker.location,
    pj: event.pj || matchedProker.pj,
    quarter: nextBucket ? nextBucket.quarter : matchedProker.quarter,
  };

  const nextProkers = state.prokers.map((p) => (p.id === updatedProker.id ? updatedProker : p));
  const nextCommittees = upsertCommitteeForProker(state.committees, updatedProker, false);

  return {
    ...state,
    prokers: nextProkers,
    deptEvents: nextDeptEvents,
    committees: nextCommittees,
  };
}

/**
 * Deletes a Kalender Departemen event; if it was the main 'Proker' event linked to a proker,
 * clears startDate/endDate on the proker & linked committee card while preserving both records.
 */
export function syncFromDeptEventDelete(state: TcArchiveState, eventId: string): TcArchiveState {
  const target = (state.deptEvents || []).find((ev) => ev.id === eventId);
  const nextDeptEvents = (state.deptEvents || []).filter((ev) => ev.id !== eventId);

  if (!target || !target.prokerId || target.category !== 'Proker') {
    return { ...state, deptEvents: nextDeptEvents };
  }

  // Only clear proker dates if no other main Proker event remains for this proker
  const hasOtherMain = nextDeptEvents.some(
    (ev) => ev.prokerId === target.prokerId && ev.category === 'Proker'
  );
  if (hasOtherMain) {
    return { ...state, deptEvents: nextDeptEvents };
  }

  return {
    ...state,
    deptEvents: nextDeptEvents,
    prokers: state.prokers.map((p) =>
      p.id === target.prokerId ? { ...p, startDate: undefined, endDate: undefined, time: undefined } : p
    ),
    committees: state.committees.map((period) => ({
      ...period,
      programs: period.programs.map((prog) =>
        prog.prokerId === target.prokerId
          ? { ...prog, startDate: undefined, endDate: undefined }
          : prog
      ),
    })),
  };
}

/**
 * Syncs role assignment in Struktur Kepanitiaan. When a lead role (Ketua Pelaksana /
 * Koordinator) is updated, automatically updates PJ in Program Kerja & Kalender Departemen.
 */
export function syncFromCommitteeRoleAssign(
  state: TcArchiveState,
  periodId: string,
  programId: string,
  roleId: string,
  person: string
): TcArchiveState {
  let targetProgram: TcCommitteeProgram | null = null;
  let targetRoleTitle = '';

  const nextCommittees = state.committees.map((period) => {
    if (period.id !== periodId) return period;
    return {
      ...period,
      programs: period.programs.map((prog) => {
        if (prog.id !== programId) return prog;
        const nextRoles = prog.roles.map((r) => {
          if (r.id !== roleId) return r;
          targetRoleTitle = r.title;
          return { ...r, person };
        });
        const matched = prog.prokerId
          ? state.prokers.find((p) => p.id === prog.prokerId)
          : findMatchingProker(state.prokers, { name: prog.name });
        targetProgram = {
          ...prog,
          prokerId: matched?.id || prog.prokerId,
          roles: nextRoles,
        };
        return targetProgram;
      }),
    };
  });

  if (!targetProgram || !isLeadCommitteeRole(targetRoleTitle)) {
    return { ...state, committees: nextCommittees };
  }

  const resolvedProkerId = (targetProgram as TcCommitteeProgram).prokerId;
  if (!resolvedProkerId) {
    return { ...state, committees: nextCommittees };
  }

  return {
    ...state,
    committees: nextCommittees,
    prokers: state.prokers.map((p) =>
      p.id === resolvedProkerId ? { ...p, pj: person } : p
    ),
    deptEvents: (state.deptEvents || []).map((ev) =>
      ev.prokerId === resolvedProkerId && ev.category === 'Proker'
        ? { ...ev, pj: person }
        : ev
    ),
  };
}

/**
 * Syncs timeline edits made directly inside Struktur Kepanitiaan -> Program Kerja & Kalender Departemen.
 */
export function syncFromCommitteeTimelineEdit(
  state: TcArchiveState,
  periodId: string,
  programId: string,
  patch: {
    name?: string;
    startDate?: string;
    endDate?: string;
    quarter?: string;
    prokerId?: string;
  }
): TcArchiveState {
  const period = state.committees.find((c) => c.id === periodId);
  const program = period?.programs.find((pr) => pr.id === programId);
  if (!period || !program) return state;

  const startDate = (patch.startDate ?? program.startDate ?? '').trim();
  const rawEnd = (patch.endDate ?? program.endDate ?? '').trim();
  const endDate = startDate ? (rawEnd && rawEnd >= startDate ? rawEnd : startDate) : '';
  const dateLabel = startDate ? formatTimelineLabel(startDate, endDate) : '';

  const matchedProker =
    patch.prokerId
      ? state.prokers.find((p) => p.id === patch.prokerId)
      : findMatchingProker(state.prokers, {
          prokerId: program.prokerId,
          name: patch.name || program.name,
        });

  const nextBucket =
    startDate && matchedProker?.category !== 'Bulanan'
      ? getQuarterBucketFromDate(startDate, 'Triwulan')
      : null;

  const nextQuarter = patch.quarter ?? (nextBucket ? nextBucket.quarter : program.quarter || '');
  const nextName = (patch.name ?? program.name).trim() || program.name;

  const nextCommittees = state.committees.map((c) =>
    c.id !== periodId
      ? c
      : {
          ...c,
          programs: c.programs.map((pr) =>
            pr.id !== programId
              ? pr
              : {
                  ...pr,
                  prokerId: matchedProker?.id || pr.prokerId,
                  name: nextName,
                  startDate: startDate || undefined,
                  endDate: endDate || undefined,
                  date: dateLabel || pr.date,
                  quarter: nextQuarter,
                }
          ),
        }
  );

  if (!matchedProker) {
    return { ...state, committees: nextCommittees };
  }

  const leadPerson = getLeadPerson(program);
  const updatedProker: TcProker = {
    ...matchedProker,
    name: nextName,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    date: dateLabel || matchedProker.date,
    quarter: nextQuarter || matchedProker.quarter,
    pj: leadPerson || matchedProker.pj,
  };

  return {
    ...state,
    committees: nextCommittees,
    prokers: state.prokers.map((p) => (p.id === updatedProker.id ? updatedProker : p)),
    deptEvents: startDate
      ? upsertDeptEventForProker(state.deptEvents || [], updatedProker)
      : (state.deptEvents || []).map((ev) =>
          ev.prokerId === updatedProker.id && ev.category === 'Proker'
            ? { ...ev, title: nextName }
            : ev
        ),
  };
}

/**
 * Links & aligns all existing Program Kerja, Struktur Kepanitiaan, and Kalender Departemen
 * records in one pass (safe & idempotent).
 */
export function syncAllLinkedProkers(state: TcArchiveState): {
  nextState: TcArchiveState;
  linkedCount: number;
} {
  let nextProkers = [...state.prokers];
  let nextCommittees = state.committees.map((p) => ({
    ...p,
    programs: p.programs.map((pr) => ({ ...pr, roles: pr.roles.map((r) => ({ ...r })) })),
  }));
  let nextDeptEvents = [...(state.deptEvents || [])];
  let linkedCount = 0;

  // 1. Align dates & prokerId across existing committees and deptEvents
  nextProkers = nextProkers.map((rawProker) => {
    let proker = normalizeProkerTimeline(rawProker);
    const calEvent = findMainDeptEvent(nextDeptEvents, proker);
    const comLoc = findCommitteeLocation(nextCommittees, proker);

    if (!proker.startDate && calEvent?.startDate) {
      proker = {
        ...proker,
        startDate: calEvent.startDate,
        endDate: calEvent.endDate || calEvent.startDate,
        time: calEvent.time || proker.time,
        date: formatTimelineLabel(calEvent.startDate, calEvent.endDate || calEvent.startDate),
      };
    }

    const leadFromCommittee = getLeadPerson(comLoc?.program);
    if (!proker.pj && leadFromCommittee) {
      proker = { ...proker, pj: leadFromCommittee };
    }
    if (!proker.pj && calEvent?.pj) {
      proker = { ...proker, pj: calEvent.pj };
    }

    if (comLoc) {
      linkedCount += 1;
      nextCommittees = upsertCommitteeForProker(nextCommittees, proker, false);
    } else {
      linkedCount += 1;
      nextCommittees = upsertCommitteeForProker(nextCommittees, proker, true);
    }

    if (proker.startDate) {
      nextDeptEvents = upsertDeptEventForProker(nextDeptEvents, proker);
    } else if (calEvent) {
      nextDeptEvents = upsertDeptEventForProker(nextDeptEvents, proker);
    }

    return proker;
  });

  return {
    nextState: {
      ...state,
      prokers: nextProkers,
      committees: nextCommittees,
      deptEvents: nextDeptEvents,
    },
    linkedCount,
  };
}
