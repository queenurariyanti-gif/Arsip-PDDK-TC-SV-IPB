import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Cake,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  GraduationCap,
  Link2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Table2,
  Trash2,
  User,
} from 'lucide-react';
import {
  buildAcademicEventMap,
  getHolidaysForDate,
  INDONESIA_HOLIDAYS,
  parseIsoDate,
  toIsoDate,
  type IdHoliday,
  type ParsedAcademicDayItem,
} from '../../lib/idCalendarData';
import { downloadCSV, MONTH_NAMES, uid } from '../../tcData';
import type {
  TcArchiveState,
  TcDeptCalendarEvent,
  TcDeptEventCategory,
  TcMember,
  TcToast,
} from '../../tcTypes';
import { TcConfirmDialog, TcModal } from './TcUi';

const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const DEPT_CATEGORIES: TcDeptEventCategory[] = [
  'Proker',
  'Proker Dept Lain',
  'RADEPT',
  'Deadline',
  'Konten',
  'Humas',
  'Lainnya',
];

function deptCategoryStyle(cat: TcDeptEventCategory): string {
  switch (cat) {
    case 'Proker':
      return 'bg-violet-600/15 text-violet-800 border-violet-500/25';
    case 'Proker Dept Lain':
      return 'bg-sky-600/15 text-sky-900 border-sky-500/30';
    case 'RADEPT':
      return 'bg-indigo-600/15 text-indigo-800 border-indigo-500/25';
    case 'Deadline':
      return 'bg-orange-500/15 text-orange-800 border-orange-500/25';
    case 'Konten':
      return 'bg-fuchsia-500/15 text-fuchsia-800 border-fuchsia-500/25';
    case 'Humas':
      return 'bg-teal-500/15 text-teal-800 border-teal-500/25';
    default:
      return 'bg-slate-500/15 text-slate-700 border-slate-500/20';
  }
}

function academicPillStyle(item: ParsedAcademicDayItem): string {
  if (item.kind === 'graduation') {
    return 'bg-sky-500/15 text-sky-800';
  }
  if (item.kind === 'replacement-holiday') {
    return 'bg-rose-500/12 text-rose-700';
  }
  if (item.kind === 'replacement-sub') {
    return 'bg-emerald-500/14 text-emerald-800';
  }
  if (item.category.toLowerCase().includes('ujian')) {
    return 'bg-amber-500/20 text-amber-900';
  }
  return 'bg-amber-500/12 text-amber-800';
}

function formatReadableIdDate(iso: string): string {
  const dt = parseIsoDate(iso);
  try {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(dt);
  } catch {
    return iso;
  }
}

function formatShortRange(startIso: string, endIso: string): string {
  if (!endIso || startIso === endIso) return startIso;
  return `${startIso} s.d. ${endIso}`;
}

function emptyDeptEvent(dateIso: string): TcDeptCalendarEvent {
  return {
    id: uid('dept'),
    title: '',
    startDate: dateIso,
    endDate: dateIso,
    category: 'Proker',
    pj: '',
    time: '',
    location: '',
    notes: '',
  };
}

export function DeptCalendarView({
  state,
  isAdmin,
  onSaveDeptEvent,
  onDeleteDeptEvent,
  onNavigate,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onSaveDeptEvent: (ev: TcDeptCalendarEvent, isNew: boolean) => void;
  onDeleteDeptEvent: (id: string) => void;
  onNavigate: (menuId: string) => void;
  onToast: (msg: string, type?: TcToast['type']) => void;
}) {
  const today = useMemo(() => new Date(), []);
  const todayIso = toIsoDate(today);

  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth()); // 0-11
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);

  // Synced layer toggles
  const [showDept, setShowDept] = useState(true);
  const [showOtherDept, setShowOtherDept] = useState(true);
  const [showAcademic, setShowAcademic] = useState(true);
  const [showHolidays, setShowHolidays] = useState(true);
  const [showBirthdays, setShowBirthdays] = useState(true);

  // Modal & Confirm state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TcDeptCalendarEvent | null>(null);
  const [form, setForm] = useState<TcDeptCalendarEvent>(() => emptyDeptEvent(todayIso));
  const [deleting, setDeleting] = useState<TcDeptCalendarEvent | null>(null);

  const deptEvents = state.deptEvents || [];
  const otherDeptCount = useMemo(
    () => deptEvents.filter((ev) => ev.category === 'Proker Dept Lain').length,
    [deptEvents]
  );
  const ownDeptCount = deptEvents.length - otherDeptCount;

  // Map department timeline events across every date in their range
  const deptEventMap = useMemo(() => {
    const map: Record<string, TcDeptCalendarEvent[]> = {};
    for (const ev of deptEvents) {
      if (!ev.startDate) continue;
      const start = parseIsoDate(ev.startDate);
      const end = ev.endDate ? parseIsoDate(ev.endDate) : start;
      const safeStart = start <= end ? start : end;
      const safeEnd = start <= end ? end : start;
      const cur = new Date(safeStart.getFullYear(), safeStart.getMonth(), safeStart.getDate());
      let steps = 0;
      while (cur <= safeEnd && steps < 120) {
        const key = toIsoDate(cur);
        if (!map[key]) map[key] = [];
        map[key].push(ev);
        cur.setDate(cur.getDate() + 1);
        steps += 1;
      }
    }
    return map;
  }, [deptEvents]);

  // Auto-parse all academic events from IPB Kalender Akademik semesters
  const academicMap = useMemo(
    () => buildAcademicEventMap(state.calendars || []),
    [state.calendars]
  );

  // Birthday map keyed by MM-DD
  const birthdayMap = useMemo(() => {
    const map: Record<string, TcMember[]> = {};
    for (const m of state.members || []) {
      const mm = String(m.bMonth || 1).padStart(2, '0');
      const dd = String(m.bDay || 1).padStart(2, '0');
      const key = `${mm}-${dd}`;
      if (!map[key]) map[key] = [];
      map[key].push(m);
    }
    return map;
  }, [state.members]);

  // Build 6-row Monday-first calendar grid
  const gridCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0 ... Sunday = 6
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: {
      date: Date;
      iso: string;
      inMonth: boolean;
      dayNum: number;
      isSunday: boolean;
    }[] = [];

    for (let i = 0; i < totalCells; i++) {
      const dt = new Date(viewYear, viewMonth, 1 - startOffset + i);
      cells.push({
        date: dt,
        iso: toIsoDate(dt),
        inMonth: dt.getMonth() === viewMonth && dt.getFullYear() === viewYear,
        dayNum: dt.getDate(),
        isSunday: dt.getDay() === 0,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;

  const monthHolidays = useMemo(
    () => INDONESIA_HOLIDAYS.filter((h) => h.date.startsWith(monthPrefix)),
    [monthPrefix]
  );

  const monthDeptEvents = useMemo(
    () =>
      deptEvents
        .filter((ev) => {
          const s = ev.startDate || '';
          const e = ev.endDate || s;
          return s.startsWith(monthPrefix) || e.startsWith(monthPrefix) || (s <= `${monthPrefix}-01` && e >= `${monthPrefix}-28`);
        })
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [deptEvents, monthPrefix]
  );

  // Selected day details
  const selHolidays: IdHoliday[] = getHolidaysForDate(selectedIso);
  const selDeptEvents: TcDeptCalendarEvent[] = deptEventMap[selectedIso] || [];
  const selAcademic: ParsedAcademicDayItem[] = academicMap[selectedIso] || [];
  const selBirthdays: TcMember[] = birthdayMap[selectedIso.slice(5)] || [];

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedIso(toIsoDate(now));
  };

  const openCreateModal = (dateIso: string) => {
    setEditing(null);
    setForm(emptyDeptEvent(dateIso));
    setFormOpen(true);
  };

  const openEditModal = (ev: TcDeptCalendarEvent) => {
    setEditing(ev);
    setForm({ ...ev });
    setFormOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.startDate) return;
    const normalizedEnd =
      form.endDate && form.endDate >= form.startDate ? form.endDate : form.startDate;
    const payload: TcDeptCalendarEvent = {
      ...form,
      title: form.title.trim(),
      endDate: normalizedEnd,
      pj: form.pj.trim(),
      time: form.time.trim(),
      location: form.location.trim(),
      notes: form.notes.trim(),
    };
    onSaveDeptEvent(payload, !editing);
    setSelectedIso(payload.startDate);
    setFormOpen(false);
  };

  const handleExportCsv = () => {
    if (deptEvents.length === 0) {
      onToast('Belum ada timeline departemen untuk diekspor.', 'info');
      return;
    }
    downloadCSV(
      'timeline-kalender-departemen.csv',
      ['Judul', 'Kategori', 'Mulai', 'Selesai', 'Jam', 'PJ', 'Lokasi', 'Catatan'],
      deptEvents.map((ev) => [
        ev.title,
        ev.category,
        ev.startDate,
        ev.endDate,
        ev.time,
        ev.pj,
        ev.location,
        ev.notes,
      ])
    );
    onToast('Timeline departemen berhasil diekspor ke CSV.', 'success');
  };

  return (
    <div className="space-y-4 animate-in">
      {/* Top Toolbar */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goPrevMonth}
              className="p-2 rounded-xl border theme-border hover:bg-black/5 cursor-pointer"
              title="Bulan sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl border theme-border bg-transparent text-sm font-extrabold cursor-pointer"
                aria-label="Pilih bulan"
              >
                {MONTH_NAMES.map((mn, i) => (
                  <option key={mn} value={i}>
                    {mn}
                  </option>
                ))}
              </select>
              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl border theme-border bg-transparent text-sm font-extrabold cursor-pointer"
                aria-label="Pilih tahun"
              >
                {[2025, 2026, 2027, 2028].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={goNextMonth}
              className="p-2 rounded-xl border theme-border hover:bg-black/5 cursor-pointer"
              title="Bulan berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goToday}
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-bold cursor-pointer"
            >
              Hari Ini
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('kalender')}
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Table2 className="w-3.5 h-3.5" /> Tabel Akademik
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openCreateModal(selectedIso)}
                className="px-3.5 py-1.5 rounded-xl btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Timeline
              </button>
            )}
          </div>
        </div>

        {/* Synced Layer Toggles */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t theme-border text-[11px]">
          <span className="font-semibold theme-muted mr-1">Sinkronisasi Layer:</span>
          <button
            type="button"
            onClick={() => setShowDept((v) => !v)}
            className={`px-2.5 py-1 rounded-full border font-bold cursor-pointer transition ${
              showDept
                ? 'bg-violet-600/15 text-violet-800 border-violet-500/40'
                : 'theme-border opacity-55'
            }`}
          >
            ● Timeline Dept ({ownDeptCount})
          </button>
          <button
            type="button"
            onClick={() => setShowOtherDept((v) => !v)}
            className={`px-2.5 py-1 rounded-full border font-bold cursor-pointer transition ${
              showOtherDept
                ? 'bg-sky-600/15 text-sky-900 border-sky-500/40'
                : 'theme-border opacity-55'
            }`}
          >
            ● Proker Dept Lain ({otherDeptCount})
          </button>
          <button
            type="button"
            onClick={() => setShowAcademic((v) => !v)}
            className={`px-2.5 py-1 rounded-full border font-bold cursor-pointer transition ${
              showAcademic
                ? 'bg-amber-500/18 text-amber-900 border-amber-500/40'
                : 'theme-border opacity-55'
            }`}
          >
            ● Kalender Akademik IPB
          </button>
          <button
            type="button"
            onClick={() => setShowHolidays((v) => !v)}
            className={`px-2.5 py-1 rounded-full border font-bold cursor-pointer transition ${
              showHolidays
                ? 'bg-rose-500/15 text-rose-700 border-rose-500/40'
                : 'theme-border opacity-55'
            }`}
          >
            ● Tanggal Merah / Libur Nasional ({monthHolidays.length})
          </button>
          <button
            type="button"
            onClick={() => setShowBirthdays((v) => !v)}
            className={`px-2.5 py-1 rounded-full border font-bold cursor-pointer transition ${
              showBirthdays
                ? 'bg-fuchsia-500/15 text-fuchsia-800 border-fuchsia-500/40'
                : 'theme-border opacity-55'
            }`}
          >
            ● Ulang Tahun
          </button>
        </div>
      </div>

      {/* Main Split: Month Grid + Selected Day Panel */}
      <div className="grid xl:grid-cols-[1fr_340px] gap-4 items-start">
        {/* Calendar Grid */}
        <div className="glass-card p-3 sm:p-4 overflow-x-auto">
          <div className="min-w-[600px]">
            <div className="grid grid-cols-7 gap-1 mb-1.5">
              {DAY_HEADERS.map((dh, idx) => (
                <div
                  key={dh}
                  className={`text-center text-[11px] font-extrabold uppercase tracking-wider py-1.5 ${
                    idx === 6 ? 'text-rose-600' : 'theme-muted'
                  }`}
                >
                  {dh}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {gridCells.map((cell) => {
                const holidays = showHolidays ? getHolidaysForDate(cell.iso) : [];
                const dEvents = (deptEventMap[cell.iso] || []).filter((ev) =>
                  ev.category === 'Proker Dept Lain' ? showOtherDept : showDept
                );
                const aEvents = showAcademic ? academicMap[cell.iso] || [] : [];
                const bdays = showBirthdays ? birthdayMap[cell.iso.slice(5)] || [] : [];

                const hasNational = holidays.some((h) => h.type === 'nasional');
                const hasCuti = holidays.some((h) => h.type === 'cuti');
                const isRed = cell.isSunday || hasNational;
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedIso;

                const hasConflict =
                  dEvents.length > 0 &&
                  (hasNational ||
                    aEvents.some((a) => a.category.toLowerCase().includes('ujian')));

                // Combine compact chips for cell (show up to 3)
                const chips: { key: string; label: string; cls: string }[] = [];
                holidays.forEach((h) => {
                  chips.push({
                    key: `h-${h.date}-${h.name}`,
                    label: h.name,
                    cls:
                      h.type === 'nasional'
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-500/18 text-rose-800',
                  });
                });
                dEvents.forEach((ev) => {
                  chips.push({
                    key: `d-${ev.id}`,
                    label: ev.title,
                    cls: 'bg-[var(--c-primary)] text-[var(--c-primary-ink)]',
                  });
                });
                aEvents.forEach((ae) => {
                  chips.push({
                    key: `a-${ae.id}`,
                    label: ae.title,
                    cls: academicPillStyle(ae),
                  });
                });
                bdays.forEach((m) => {
                  chips.push({
                    key: `b-${m.id}`,
                    label: `Ultah ${m.name.split(' ')[0]}`,
                    cls: 'bg-fuchsia-500/15 text-fuchsia-800',
                  });
                });

                const shownChips = chips.slice(0, 3);
                const extraCount = chips.length - shownChips.length;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      setSelectedIso(cell.iso);
                      if (!cell.inMonth) {
                        setViewYear(cell.date.getFullYear());
                        setViewMonth(cell.date.getMonth());
                      }
                    }}
                    className={`min-h-[96px] p-1.5 rounded-xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                      isSelected
                        ? 'border-[var(--c-secondary)] ring-2 ring-[var(--c-secondary)]/25 bg-[var(--c-secondary)]/[0.06]'
                        : hasNational
                        ? 'border-rose-500/30 bg-rose-500/[0.05] hover:bg-rose-500/[0.09]'
                        : hasCuti
                        ? 'border-rose-400/25 bg-rose-500/[0.025] hover:bg-rose-500/[0.06]'
                        : 'theme-border hover:bg-black/[0.03]'
                    } ${!cell.inMonth ? 'opacity-40' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-extrabold tabular-nums w-6 h-6 rounded-lg flex items-center justify-center ${
                          isToday
                            ? 'btn-primary shadow-xs'
                            : isRed
                            ? 'text-rose-600'
                            : ''
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {hasConflict && (
                        <span title="Bentrok dengan tanggal merah / jadwal ujian!">
                          <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 flex-1 min-w-0">
                      {shownChips.map((chip) => (
                        <div
                          key={chip.key}
                          className={`text-[10px] leading-tight font-semibold px-1.5 py-0.5 rounded-md truncate ${chip.cls}`}
                          title={chip.label}
                        >
                          {chip.label}
                        </div>
                      ))}
                      {extraCount > 0 && (
                        <div className="text-[10px] font-bold theme-muted px-1">
                          +{extraCount} lagi
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Side Panel: Selected Day Details */}
        <aside className="glass-card p-4 space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b theme-border">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider theme-muted">
                Detail Tanggal
              </p>
              <h3 className="font-extrabold text-sm leading-snug capitalize">
                {formatReadableIdDate(selectedIso)}
              </h3>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openCreateModal(selectedIso)}
                className="p-2 rounded-xl btn-secondary shrink-0 cursor-pointer"
                title="Tambah timeline di tanggal ini"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Holidays */}
          {selHolidays.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                Tanggal Merah / Cuti Bersama
              </p>
              {selHolidays.map((h) => (
                <div
                  key={`${h.date}-${h.name}`}
                  className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs"
                >
                  <p className="font-bold text-rose-700">{h.name}</p>
                  <p className="text-[10px] text-rose-600/80 font-semibold">
                    {h.type === 'nasional' ? 'Libur Nasional (SKB 3 Menteri)' : 'Cuti Bersama (SKB 3 Menteri)'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Department Timeline Events */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--c-secondary)]">
              Timeline Departemen ({selDeptEvents.length})
            </p>
            {selDeptEvents.length === 0 ? (
              <p className="text-xs theme-muted py-1">
                Belum ada timeline departemen pada tanggal ini.
              </p>
            ) : (
              selDeptEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl border theme-border bg-black/[0.02] space-y-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1 mb-1">
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${deptCategoryStyle(
                            ev.category
                          )}`}
                        >
                          {ev.category}
                        </span>
                        {ev.prokerId && (
                          <button
                            type="button"
                            onClick={() => onNavigate('proker')}
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25 cursor-pointer"
                            title="Terhubung ke Program Kerja & Struktur Kepanitiaan"
                          >
                            <Link2 className="w-2.5 h-2.5" /> Tersinkron
                          </button>
                        )}
                      </div>
                      <p className="font-bold text-sm leading-snug">{ev.title}</p>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                          title="Edit timeline"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(ev)}
                          className="p-1.5 rounded-lg text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                          title="Hapus timeline"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] theme-muted">
                    <span className="flex items-center gap-1">
                      <CalendarIcon className="w-3 h-3" /> {formatShortRange(ev.startDate, ev.endDate)}
                    </span>
                    {ev.time && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {ev.time} WIB
                      </span>
                    )}
                    {ev.pj && (
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" /> {ev.pj}
                      </span>
                    )}
                    {ev.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {ev.location}
                      </span>
                    )}
                  </div>
                  {ev.notes && <p className="text-[11px] leading-relaxed pt-1">{ev.notes}</p>}
                </div>
              ))
            )}
          </div>

          {/* Academic Events */}
          {selAcademic.length > 0 && (
            <div className="space-y-2 pt-2 border-t theme-border">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5" /> Kalender Akademik IPB ({selAcademic.length})
              </p>
              {selAcademic.map((ae) => (
                <div
                  key={ae.id}
                  className={`p-2.5 rounded-xl text-xs space-y-0.5 ${academicPillStyle(ae)}`}
                >
                  <p className="font-bold leading-snug">{ae.title}</p>
                  <p className="text-[10px] opacity-85">
                    {ae.category} · {ae.semesterName} · {ae.rawDate}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Birthdays */}
          {selBirthdays.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t theme-border">
              <p className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-700 flex items-center gap-1">
                <Cake className="w-3.5 h-3.5" /> Ulang Tahun Pengurus
              </p>
              {selBirthdays.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-xl bg-fuchsia-500/10 text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold">{m.name}</p>
                    <p className="text-[10px] theme-muted">
                      {m.role} · Status: {m.bProcess || 'Belum'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Summary: This Month Timeline & Holidays */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="glass-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm">
              Timeline Departemen · {MONTH_NAMES[viewMonth]} {viewYear}
            </h4>
            <span className="text-[11px] font-bold theme-muted tabular-nums">
              {monthDeptEvents.length} agenda
            </span>
          </div>
          {monthDeptEvents.length === 0 ? (
            <p className="text-xs theme-muted py-2">
              Belum ada timeline departemen pada bulan ini. Klik tanggal atau tombol{' '}
              <strong>Tambah Timeline</strong> untuk mulai menjadwalkan proker/rapat.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {monthDeptEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedIso(ev.startDate)}
                  className="w-full text-left p-2.5 rounded-xl border theme-border hover:bg-black/[0.03] flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{ev.title}</p>
                    <p className="text-[10px] theme-muted">
                      {formatShortRange(ev.startDate, ev.endDate)}
                      {ev.time ? ` · ${ev.time} WIB` : ''}
                      {ev.pj ? ` · PJ: ${ev.pj}` : ''}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${deptCategoryStyle(
                      ev.category
                    )}`}
                  >
                    {ev.category}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm">
              Tanggal Merah &amp; Cuti Bersama · {MONTH_NAMES[viewMonth]} {viewYear}
            </h4>
            <span className="text-[11px] font-bold text-rose-600 tabular-nums">
              {monthHolidays.length} hari
            </span>
          </div>
          {monthHolidays.length === 0 ? (
            <p className="text-xs theme-muted py-2">
              Tidak ada libur nasional atau cuti bersama pada bulan ini.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {monthHolidays.map((h) => (
                <button
                  key={`${h.date}-${h.name}`}
                  type="button"
                  onClick={() => setSelectedIso(h.date)}
                  className="w-full text-left p-2.5 rounded-xl bg-rose-500/[0.07] border border-rose-500/20 hover:bg-rose-500/[0.12] flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-rose-700 truncate">{h.name}</p>
                    <p className="text-[10px] text-rose-600/80">{formatReadableIdDate(h.date)}</p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      h.type === 'nasional'
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-500/20 text-rose-800'
                    }`}
                  >
                    {h.type === 'nasional' ? 'Nasional' : 'Cuti'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Timeline Modal */}
      <TcModal
        open={formOpen}
        title={editing ? 'Edit Timeline Departemen' : 'Tambah Timeline Departemen'}
        onClose={() => setFormOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              form="dept-cal-form"
              className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              {editing ? 'Simpan Perubahan' : 'Tambahkan ke Kalender'}
            </button>
          </div>
        }
      >
        <form id="dept-cal-form" onSubmit={handleSaveForm} className="space-y-3 text-xs">
          {state.prokers.length > 0 && (
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold theme-muted flex items-center gap-1">
                <Briefcase className="w-3 h-3" /> Hubungkan ke Program Kerja (sinkron otomatis)
              </span>
              <select
                value={form.prokerId || ''}
                onChange={(e) => {
                  const id = e.target.value;
                  const pk = state.prokers.find((p) => p.id === id);
                  if (!pk) {
                    setForm((prev) => ({ ...prev, prokerId: undefined }));
                    return;
                  }
                  setForm((prev) => ({
                    ...prev,
                    prokerId: pk.id,
                    title: prev.title && editing ? prev.title : pk.name,
                    category: editing ? prev.category : 'Proker',
                    pj: pk.pj || prev.pj,
                    location: pk.location || prev.location,
                    notes: prev.notes || pk.fullName || '',
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                <option value="">-- Tidak terhubung / agenda umum --</option>
                {state.prokers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.quarter})
                  </option>
                ))}
              </select>
              {form.prokerId && form.category === 'Proker' && (
                <p className="text-[10px] text-[var(--c-secondary)] font-semibold flex items-center gap-1 pt-0.5">
                  <RefreshCw className="w-3 h-3 shrink-0" />
                  Perubahan tanggal, PJ, dan lokasi otomatis ikut berubah di Program Kerja &amp; Struktur Kepanitiaan.
                </p>
              )}
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold theme-muted">Judul Timeline / Kegiatan *</span>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: RADEPT 4 / TM TAXIS 2026 / Deadline Proposal"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold theme-muted">Tanggal Mulai *</span>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => {
                  const s = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    startDate: s,
                    endDate: !prev.endDate || prev.endDate < s ? s : prev.endDate,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold theme-muted">Tanggal Selesai</span>
              <input
                type="date"
                min={form.startDate}
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold theme-muted">Kategori</span>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as TcDeptEventCategory })
                }
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent font-semibold"
              >
                {DEPT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold theme-muted">Jam (WIB)</span>
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold theme-muted">PJ</span>
              <input
                value={form.pj}
                onChange={(e) => setForm({ ...form, pj: e.target.value })}
                placeholder="Nama PJ"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold theme-muted">Lokasi / Media</span>
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Zoom / RK. C2 / Aula SV / Online"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold theme-muted">Catatan</span>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Link rapat, checklist singkat, atau target output..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </form>
      </TcModal>

      {/* Delete Confirmation */}
      <TcConfirmDialog
        open={!!deleting}
        title="Hapus Timeline Departemen?"
        message={`Timeline "${deleting?.title || ''}" akan dihapus dari Kalender Departemen dan tersinkronisasi ke database.`}
        confirmLabel="Hapus Timeline"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) onDeleteDeptEvent(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
