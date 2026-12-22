import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowUpDown,
  BellRing,
  Briefcase,
  Cake,
  Calendar as CalendarIcon,
  CalendarCheck2,
  CalendarPlus,
  Camera,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Instagram,
  Mail,
  MessageSquareHeart,
  Network,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  daysUntilBirthday,
  downloadCSV,
  MONTH_NAMES,
  safeUrl,
  uid,
} from '../../tcData';
import {
  CalendarAuthError,
  deleteBirthdayReminderEvent,
  listSyncedBirthdayEvents,
  syncManyBirthdayReminders,
  upsertBirthdayReminderEvent,
  type BirthdayReminderConfig,
  type SyncedBirthdayEvent,
} from '../../lib/googleCalendar';
import { toDirectImageUrl } from '../../lib/googleDrive';
import { INDONESIA_HOLIDAYS } from '../../lib/idCalendarData';
import {
  findCommitteeLocation,
  findMainDeptEvent,
  formatTimelineLabel,
} from '../../lib/tcSyncProker';
import type {
  TcArchiveState,
  TcCalendarEvent,
  TcCalendarGraduation,
  TcCalendarReplacement,
  TcCalendarSemester,
  TcMember,
  TcProker,
  TcProkerEvaluation,
  TcToast,
} from '../../tcTypes';
import { TcBirthdayCalendarPanel } from './TcBirthdayCalendarPanel';
import { TcHeroSlideshow } from './TcHeroSlideshow';
import { MemberAvatar, MemberPhotoPicker } from './TcMemberPhoto';
import {
  ProkerCoverBanner,
  ProkerDocsDriveModal,
  ProkerEvalModal,
  ProkerImageLightbox,
} from './TcProkerExtras';
import {
  moveArrayItem,
  reconcileOrder,
  SortableControlsBar,
  useDragReorder,
} from './TcSortable';
import { copyToClipboard, TcConfirmDialog, TcModal } from './TcUi';

type ToastFn = (msg: string, type?: TcToast['type']) => void;

const DASHBOARD_LAYOUT_STORAGE_KEY = 'tc_dashboard_layout_v1';
const DEFAULT_SECTION_ORDER = ['hero', 'slideshow', 'stats', 'progress', 'spotlight', 'shortcuts', 'lower'];
const DEFAULT_SUB_ORDERS: Record<string, string[]> = {
  hero: ['welcome', 'birthday'],
  kpi: ['proker', 'members', 'letters', 'calendar'],
  progress: ['proker', 'attendance', 'birthday'],
  spotlight: ['stnk', 'dept'],
  shortcuts: ['kalender-dept', 'guidejob', 'panitia', 'stnk', 'arsip', 'notulensi'],
  lower: ['guides', 'calendar'],
};

const SECTION_LABELS: Record<string, string> = {
  hero: 'Sambutan & Ulang Tahun',
  slideshow: 'Banner Slideshow',
  stats: 'Statistik Ringkas',
  progress: 'Progres Departemen',
  spotlight: 'STNK & Timeline Terdekat',
  shortcuts: 'Akses Cepat Departemen',
  lower: 'Panduan & Sorotan Kalender',
};

function loadLocalDashboardLayout(): { order?: string[]; subOrders?: Record<string, string[]> } | null {
  try {
    const raw = window.localStorage.getItem(DASHBOARD_LAYOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
}

export function DashboardView({
  state,
  isAdmin,
  onNavigate,
  onOpenSiteSettings,
  onOpenSlideManager,
  onSaveDashboardLayout,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onNavigate: (id: string) => void;
  onOpenSiteSettings: () => void;
  onOpenSlideManager: () => void;
  onSaveDashboardLayout?: (order: string[], subOrders: Record<string, string[]>) => void;
  onToast: ToastFn;
}) {
  const [arrangeMode, setArrangeMode] = useState(false);
  const [localLayout, setLocalLayout] = useState<{
    order?: string[];
    subOrders?: Record<string, string[]>;
  } | null>(() => loadLocalDashboardLayout());

  const sectionOrder = useMemo(() => {
    const saved = !isAdmin && localLayout?.order?.length
      ? localLayout.order
      : state.site.dashboardOrder;
    return reconcileOrder(DEFAULT_SECTION_ORDER, saved);
  }, [isAdmin, localLayout?.order, state.site.dashboardOrder]);

  const getSubOrder = (group: keyof typeof DEFAULT_SUB_ORDERS) => {
    const saved = !isAdmin && localLayout?.subOrders?.[group]?.length
      ? localLayout.subOrders[group]
      : state.site.dashboardSubOrders?.[group];
    return reconcileOrder(DEFAULT_SUB_ORDERS[group], saved);
  };

  const commitLayout = (nextOrder: string[], nextSubOrders: Record<string, string[]>) => {
    if (isAdmin && onSaveDashboardLayout) {
      onSaveDashboardLayout(nextOrder, nextSubOrders);
    } else {
      const payload = { order: nextOrder, subOrders: nextSubOrders };
      setLocalLayout(payload);
      try {
        window.localStorage.setItem(DASHBOARD_LAYOUT_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage errors
      }
    }
  };

  const currentSubOrdersMap = (): Record<string, string[]> => ({
    hero: getSubOrder('hero'),
    kpi: getSubOrder('kpi'),
    progress: getSubOrder('progress'),
    spotlight: getSubOrder('spotlight'),
    shortcuts: getSubOrder('shortcuts'),
    lower: getSubOrder('lower'),
  });

  const handleReorderSection = (fromId: string, toId: string) => {
    const fromIdx = sectionOrder.indexOf(fromId);
    const toIdx = sectionOrder.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    commitLayout(moveArrayItem(sectionOrder, fromIdx, toIdx), currentSubOrdersMap());
  };

  const handleMoveSection = (id: string, dir: -1 | 1) => {
    const idx = sectionOrder.indexOf(id);
    if (idx < 0) return;
    const next = moveArrayItem(sectionOrder, idx, idx + dir);
    commitLayout(next, currentSubOrdersMap());
  };

  const handleReorderSub = (group: keyof typeof DEFAULT_SUB_ORDERS, fromId: string, toId: string) => {
    const current = getSubOrder(group);
    const fromIdx = current.indexOf(fromId);
    const toIdx = current.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const nextSub = { ...currentSubOrdersMap(), [group]: moveArrayItem(current, fromIdx, toIdx) };
    commitLayout(sectionOrder, nextSub);
  };

  const handleMoveSub = (group: keyof typeof DEFAULT_SUB_ORDERS, id: string, dir: -1 | 1) => {
    const current = getSubOrder(group);
    const idx = current.indexOf(id);
    if (idx < 0) return;
    const nextSub = { ...currentSubOrdersMap(), [group]: moveArrayItem(current, idx, idx + dir) };
    commitLayout(sectionOrder, nextSub);
  };

  const handleResetLayout = () => {
    setLocalLayout(null);
    try {
      window.localStorage.removeItem(DASHBOARD_LAYOUT_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    if (isAdmin && onSaveDashboardLayout) {
      onSaveDashboardLayout(DEFAULT_SECTION_ORDER, {});
    }
    onToast('Urutan kotak dashboard dikembalikan ke default.', 'info');
  };

  const isCustomLayout = useMemo(() => {
    const orderChanged = sectionOrder.some((id, idx) => id !== DEFAULT_SECTION_ORDER[idx]);
    if (orderChanged) return true;
    const keys = Object.keys(DEFAULT_SUB_ORDERS) as Array<keyof typeof DEFAULT_SUB_ORDERS>;
    return keys.some((k) => {
      const saved = !isAdmin && localLayout?.subOrders?.[k]?.length
        ? localLayout.subOrders[k]
        : state.site.dashboardSubOrders?.[k];
      const cur = reconcileOrder(DEFAULT_SUB_ORDERS[k], saved);
      return cur.some((id, idx) => id !== DEFAULT_SUB_ORDERS[k][idx]);
    });
  }, [isAdmin, localLayout?.subOrders, sectionOrder, state.site.dashboardSubOrders]);

  const sectionDrag = useDragReorder(handleReorderSection);
  const heroDrag = useDragReorder((a, b) => handleReorderSub('hero', a, b));
  const kpiDrag = useDragReorder((a, b) => handleReorderSub('kpi', a, b));
  const progressDrag = useDragReorder((a, b) => handleReorderSub('progress', a, b));
  const spotlightDrag = useDragReorder((a, b) => handleReorderSub('spotlight', a, b));
  const shortcutDrag = useDragReorder((a, b) => handleReorderSub('shortcuts', a, b));
  const lowerDrag = useDragReorder((a, b) => handleReorderSub('lower', a, b));
  const activeSemester =
    state.calendars.find((c) => c.id === state.activeSemesterId) || state.calendars[0];

  const upcomingBirthdays = useMemo(() => {
    return [...state.members]
      .filter((m) => m.bMonth >= 1 && m.bMonth <= 12 && m.bDay >= 1 && m.bDay <= 31)
      .map((m) => ({ ...m, daysLeft: daysUntilBirthday(m.bMonth, m.bDay) }))
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 3);
  }, [state.members]);

  const pengurusCount = state.members.filter((m) => m.no !== 'SC').length;
  const scCount = state.members.filter((m) => m.no === 'SC').length;

  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const latestStnk = useMemo(() => {
    const list = state.stnkWinners || [];
    if (list.length === 0) return null;
    return [...list].sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month))[0];
  }, [state.stnkWinners]);

  const upcomingDeptEvents = useMemo(() => {
    return (state.deptEvents || [])
      .filter((ev) => (ev.endDate || ev.startDate || '') >= todayIso)
      .sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
      .slice(0, 4);
  }, [state.deptEvents, todayIso]);

  const nextHoliday = useMemo(() => {
    return INDONESIA_HOLIDAYS.find((h) => h.date >= todayIso) || null;
  }, [todayIso]);

  const prokerProgress = useMemo(() => {
    const total = state.prokers.length;
    const done = state.prokers.filter((p) => {
      const s = (p.status || '').toLowerCase();
      return s.includes('selesai') || s.includes('terlaksana') || s.includes('done');
    }).length;
    const evalScores = state.prokers
      .map((p) => p.evaluation?.score || 0)
      .filter((sc) => sc > 0);
    const avgEval =
      evalScores.length > 0
        ? (evalScores.reduce((acc, v) => acc + v, 0) / evalScores.length).toFixed(1)
        : null;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct, evalCount: evalScores.length, avgEval };
  }, [state.prokers]);

  const attendanceProgress = useMemo(() => {
    const cols = state.attendanceCols || [];
    const targetMembers = state.includeScInAttendance
      ? state.members
      : state.members.filter((m) => m.no !== 'SC');
    let present = 0;
    let recorded = 0;
    cols.forEach((col) => {
      const row = state.attendanceRecords[col] || {};
      targetMembers.forEach((m) => {
        const val = (row[m.id] || '').trim().toUpperCase();
        if (!val) return;
        recorded += 1;
        if (val === 'H' || val === 'HADIR') present += 1;
      });
    });
    const pct = recorded > 0 ? Math.round((present / recorded) * 100) : null;
    return { meetings: cols.length, present, recorded, pct };
  }, [state.attendanceCols, state.attendanceRecords, state.includeScInAttendance, state.members]);

  const birthdayProgress = useMemo(() => {
    const total = state.members.length;
    const posted = state.members.filter(
      (m) => m.bProcess === 'Terposting' || m.bProcess === 'Selesai'
    ).length;
    const wishwalls = state.members.filter((m) => Boolean((m.wishwallUrl || '').trim())).length;
    const withPhoto = state.members.filter((m) => Boolean((m.photoLink || '').trim())).length;
    const pct = total > 0 ? Math.round((posted / total) * 100) : 0;
    return { total, posted, wishwalls, withPhoto, pct };
  }, [state.members]);

  const deptCategoryTone = (cat: string) => {
    if (cat === 'Proker') return 'bg-[var(--c-primary)]/45';
    if (cat === 'RADEPT') return 'bg-[var(--c-secondary)]/18 text-[var(--c-secondary)]';
    if (cat === 'Deadline') return 'bg-rose-500/15 text-rose-800';
    return 'bg-black/8 theme-muted';
  };

  const kpiItems: Record<
    string,
    { label: string; value: number; sub: string; icon: React.ReactNode; view: string }
  > = {
    proker: {
      label: 'Program Kerja',
      value: state.prokers.length,
      sub: `${state.prokers.filter((p) => p.category === 'Triwulan').length} Triwulan · ${
        state.prokers.filter((p) => p.category === 'Bulanan').length
      } Rutin`,
      icon: <Briefcase className="w-4 h-4" />,
      view: 'proker',
    },
    members: {
      label: 'Total Anggota',
      value: state.members.length,
      sub: `${pengurusCount} Pengurus${scCount ? ` + ${scCount} SC` : ''}`,
      icon: <Users className="w-4 h-4" />,
      view: 'pengurus',
    },
    letters: {
      label: 'Surat Tercatat',
      value: state.letters.length,
      sub: `Format ${state.letterFormat.prefix}/${state.letterFormat.year}`,
      icon: <Mail className="w-4 h-4" />,
      view: 'surat',
    },
    calendar: {
      label: 'Agenda Akademik',
      value: activeSemester ? activeSemester.events.length : 0,
      sub: activeSemester ? activeSemester.name : 'Belum ada semester',
      icon: <CalendarIcon className="w-4 h-4" />,
      view: 'kalender',
    },
  };

  const shortcutItems: Record<string, { id: string; label: string; icon: React.ReactNode }> = {
    'kalender-dept': { id: 'kalender-dept', label: 'Kalender Dept', icon: <CalendarIcon className="w-4 h-4" /> },
    guidejob: { id: 'guidejob', label: 'Guide Job', icon: <Star className="w-4 h-4" /> },
    panitia: { id: 'panitia', label: 'Struktur Panitia', icon: <Network className="w-4 h-4" /> },
    stnk: { id: 'stnk', label: 'Pemenang STNK', icon: <Trophy className="w-4 h-4" /> },
    arsip: { id: 'arsip', label: 'Arsip Periode', icon: <Archive className="w-4 h-4" /> },
    notulensi: { id: 'notulensi', label: 'Notulensi Rapat', icon: <FileText className="w-4 h-4" /> },
  };

  const heroOrder = getSubOrder('hero');
  const kpiOrder = getSubOrder('kpi');
  const progressOrder = getSubOrder('progress');
  const spotlightOrder = getSubOrder('spotlight');
  const shortcutOrder = getSubOrder('shortcuts');
  const lowerOrder = getSubOrder('lower');

  const cardDragStyle = (isDragged: boolean, isOver: boolean) =>
    `${arrangeMode ? 'ring-1 ring-dashed ring-[var(--c-secondary)]/45' : ''} ${
      isDragged ? 'opacity-50 scale-[0.99]' : ''
    } ${isOver ? 'ring-2 ring-[var(--c-secondary)] shadow-lg' : ''} transition-all`;

  const renderSection = (sectionId: string) => {
    switch (sectionId) {
      case 'hero': {
        const cards: Record<string, React.ReactNode> = {
          welcome: (
            <div className="glass-card p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden h-full">
              <div className="space-y-3 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[var(--c-secondary)]/18 text-[var(--c-secondary)] break-words">
                    {state.site.heroBadge}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={onOpenSiteSettings}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 cursor-pointer flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" /> Ubah Sambutan
                    </button>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight break-words">
                  {state.site.heroTitle}
                </h2>
                <p className="text-sm theme-muted leading-relaxed max-w-2xl whitespace-pre-wrap break-words">
                  {state.site.heroDesc}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 mt-6 relative z-10">
                <button
                  type="button"
                  onClick={() => onNavigate('proker')}
                  className="px-4 py-2.5 rounded-xl btn-primary text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Briefcase className="w-4 h-4" /> Lihat Program Kerja
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('pengurus')}
                  className="px-4 py-2.5 rounded-xl btn-secondary text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Users className="w-4 h-4" /> Database Pengurus
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('surat')}
                  className="px-4 py-2.5 rounded-xl border theme-border hover:bg-black/5 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Mail className="w-4 h-4" /> Letter Tracker
                </button>
              </div>
            </div>
          ),
          birthday: (
            <div className="glass-card p-5 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[var(--c-secondary)]/18 text-[var(--c-secondary)] flex items-center justify-center">
                      <Cake className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Ulang Tahun Terdekat</h3>
                      <p className="text-[11px] theme-muted">Fams&apos;s Birthday Tracker</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('birthday')}
                    className="text-[11px] font-bold hover:underline cursor-pointer text-[var(--c-secondary)]"
                  >
                    Semua
                  </button>
                </div>
                <div className="space-y-2.5">
                  {upcomingBirthdays.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl border theme-border bg-black/[0.02]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar
                          name={m.name}
                          photoUrl={m.photoLink}
                          sizeClass="w-9 h-9"
                          textClass="text-[11px]"
                          roundedClass="rounded-xl"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-xs truncate">{m.name}</p>
                          <p className="text-[11px] theme-muted truncate">
                            {m.birthday} · {m.major} {m.batch}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 tabular-nums ${
                          m.daysLeft === 0
                            ? 'btn-accent'
                            : m.daysLeft <= 14
                            ? 'btn-secondary'
                            : 'bg-black/8'
                        }`}
                      >
                        {m.daysLeft === 0 ? 'Hari Ini!' : `${m.daysLeft} hari`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-[11px] theme-muted mt-4">
                Status ucapan dapat dikelola langsung pada menu Fams&apos;s Birthday.
              </p>
            </div>
          ),
        };
        return (
          <div className="grid lg:grid-cols-3 gap-4">
            {heroOrder.map((id, idx) => (
              <div
                key={id}
                {...heroDrag.getDragProps(id, arrangeMode)}
                className={`${id === 'welcome' ? 'lg:col-span-2' : ''} flex flex-col gap-2 rounded-3xl ${cardDragStyle(
                  heroDrag.draggedId === id,
                  heroDrag.overId === id && heroDrag.draggedId !== id
                )}`}
              >
                <SortableControlsBar
                  label={id === 'welcome' ? 'Sambutan Utama' : 'Ulang Tahun Terdekat'}
                  index={idx}
                  total={heroOrder.length}
                  orientation="horizontal"
                  visible={arrangeMode}
                  onMove={(dir) => handleMoveSub('hero', id, dir)}
                />
                <div className="flex-1">{cards[id]}</div>
              </div>
            ))}
          </div>
        );
      }

      case 'slideshow':
        return (
          <TcHeroSlideshow
            slides={state.site.heroSlides || []}
            isAdmin={isAdmin}
            onOpenManager={onOpenSlideManager}
            onNavigate={onNavigate}
          />
        );

      case 'stats':
        if (!state.site.showQuickStats) return null;
        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {kpiOrder.map((id, idx) => {
              const k = kpiItems[id];
              if (!k) return null;
              return (
                <div
                  key={id}
                  {...kpiDrag.getDragProps(id, arrangeMode)}
                  className={`flex flex-col gap-1.5 rounded-3xl ${cardDragStyle(
                    kpiDrag.draggedId === id,
                    kpiDrag.overId === id && kpiDrag.draggedId !== id
                  )}`}
                >
                  <SortableControlsBar
                    label={k.label}
                    index={idx}
                    total={kpiOrder.length}
                    orientation="horizontal"
                    visible={arrangeMode}
                    onMove={(dir) => handleMoveSub('kpi', id, dir)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!arrangeMode) onNavigate(k.view);
                    }}
                    className={`glass-card glass-card-hover p-4 sm:p-5 text-left flex-1 ${
                      arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                        {k.label}
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-black/6 flex items-center justify-center shrink-0">
                        {k.icon}
                      </div>
                    </div>
                    <p className="text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight">
                      {k.value}
                    </p>
                    <p className="text-[11px] theme-muted mt-1 break-words">{k.sub}</p>
                  </button>
                </div>
              );
            })}
          </div>
        );

      case 'progress': {
        const cards: Record<string, { label: string; node: React.ReactNode }> = {
          proker: {
            label: 'Progres Proker',
            node: (
              <button
                type="button"
                onClick={() => {
                  if (!arrangeMode) onNavigate('proker');
                }}
                className={`glass-card glass-card-hover p-4 sm:p-5 text-left space-y-2.5 w-full h-full ${
                  arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                    Progres &amp; Evaluasi Proker
                  </span>
                  <Briefcase className="w-4 h-4 text-[var(--c-secondary)]" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xl font-extrabold tabular-nums">
                    {prokerProgress.done}/{prokerProgress.total}
                    <span className="text-xs font-semibold theme-muted ml-1.5">selesai</span>
                  </p>
                  {prokerProgress.avgEval ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      {prokerProgress.avgEval}/5 ({prokerProgress.evalCount})
                    </span>
                  ) : (
                    <span className="text-[11px] theme-muted">Belum dinilai</span>
                  )}
                </div>
                <div className="h-2 rounded-full bg-black/8 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--c-secondary)] transition-all"
                    style={{ width: `${prokerProgress.pct}%` }}
                  />
                </div>
              </button>
            ),
          },
          attendance: {
            label: 'Kehadiran RADEPT',
            node: (
              <button
                type="button"
                onClick={() => {
                  if (!arrangeMode) onNavigate('absensi');
                }}
                className={`glass-card glass-card-hover p-4 sm:p-5 text-left space-y-2.5 w-full h-full ${
                  arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                    Kehadiran RADEPT
                  </span>
                  <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xl font-extrabold tabular-nums">
                    {attendanceProgress.pct !== null ? `${attendanceProgress.pct}%` : '—'}
                    <span className="text-xs font-semibold theme-muted ml-1.5">hadir</span>
                  </p>
                  <span className="text-[11px] theme-muted tabular-nums">
                    {attendanceProgress.meetings} rapat tercatat
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/8 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${attendanceProgress.pct ?? 0}%` }}
                  />
                </div>
              </button>
            ),
          },
          birthday: {
            label: 'Birthday & Wishwall',
            node: (
              <button
                type="button"
                onClick={() => {
                  if (!arrangeMode) onNavigate('birthday');
                }}
                className={`glass-card glass-card-hover p-4 sm:p-5 text-left space-y-2.5 w-full h-full ${
                  arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                    Birthday &amp; Wishwall
                  </span>
                  <Cake className="w-4 h-4 text-fuchsia-700" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xl font-extrabold tabular-nums">
                    {birthdayProgress.posted}/{birthdayProgress.total}
                    <span className="text-xs font-semibold theme-muted ml-1.5">terucap</span>
                  </p>
                  <span className="text-[11px] theme-muted tabular-nums">
                    {birthdayProgress.wishwalls} wishwall · {birthdayProgress.withPhoto} foto
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/8 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-fuchsia-500 transition-all"
                    style={{ width: `${birthdayProgress.pct}%` }}
                  />
                </div>
              </button>
            ),
          },
        };
        return (
          <div className="grid md:grid-cols-3 gap-4">
            {progressOrder.map((id, idx) => {
              const item = cards[id];
              if (!item) return null;
              return (
                <div
                  key={id}
                  {...progressDrag.getDragProps(id, arrangeMode)}
                  className={`flex flex-col gap-1.5 rounded-3xl ${cardDragStyle(
                    progressDrag.draggedId === id,
                    progressDrag.overId === id && progressDrag.draggedId !== id
                  )}`}
                >
                  <SortableControlsBar
                    label={item.label}
                    index={idx}
                    total={progressOrder.length}
                    orientation="horizontal"
                    visible={arrangeMode}
                    onMove={(dir) => handleMoveSub('progress', id, dir)}
                  />
                  <div className="flex-1">{item.node}</div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'spotlight': {
        const cards: Record<string, { label: string; node: React.ReactNode }> = {
          stnk: {
            label: 'Pemenang STNK',
            node: (
              <div className="glass-card p-5 flex flex-col justify-between gap-4 h-full">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl btn-primary flex items-center justify-center">
                        <Trophy className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-bold text-sm sm:text-base">Pemenang STNK Terbaru</h3>
                        <p className="text-[11px] theme-muted">Apresiasi bulanan pengurus PDDK</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('stnk')}
                      className="text-xs font-bold text-[var(--c-secondary)] hover:underline cursor-pointer"
                    >
                      Lihat Semua
                    </button>
                  </div>

                  {latestStnk ? (
                    <div className="flex items-center gap-3.5 p-3.5 rounded-2xl border theme-border bg-black/[0.02]">
                      <MemberAvatar
                        name={latestStnk.winnerName}
                        photoUrl={latestStnk.photoUrl}
                        sizeClass="w-16 h-16"
                        textClass="text-xl"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[var(--c-primary)]/50">
                            {MONTH_NAMES[(latestStnk.month || 1) - 1]} {latestStnk.year}
                          </span>
                          {latestStnk.score && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--c-secondary)]/18 text-[var(--c-secondary)]">
                              Skor: {latestStnk.score}
                            </span>
                          )}
                        </div>
                        <p className="font-extrabold text-sm sm:text-base break-words">
                          {latestStnk.winnerName}
                        </p>
                        <p className="text-[11px] theme-muted break-words">
                          {latestStnk.reason || latestStnk.role || 'Pengurus terbaik bulan ini.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl border border-dashed theme-border text-center space-y-1.5">
                      <p className="text-xs font-bold">Belum ada pemenang STNK yang dicatat</p>
                      <p className="text-[11px] theme-muted">
                        Tambahkan pemenang bulanan lengkap dengan foto &amp; link transparansi penilaian.
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('stnk')}
                    className="px-3.5 py-2 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5" /> Buka Menu STNK
                  </button>
                  {state.stnkTransparencyUrl && (
                    <a
                      href={safeUrl(state.stnkTransparencyUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Transparansi Nilai{' '}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ),
          },
          dept: {
            label: 'Timeline Departemen',
            node: (
              <div className="glass-card p-5 space-y-3.5 h-full">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[var(--c-secondary)]/18 text-[var(--c-secondary)] flex items-center justify-center">
                      <CalendarCheck2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm sm:text-base">Timeline Departemen Terdekat</h3>
                      <p className="text-[11px] theme-muted">Tersinkron dengan Proker &amp; Panitia</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('kalender-dept')}
                    className="text-xs font-bold text-[var(--c-secondary)] hover:underline cursor-pointer"
                  >
                    Buka Kalender
                  </button>
                </div>

                <div className="space-y-2">
                  {upcomingDeptEvents.length > 0 ? (
                    upcomingDeptEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl border theme-border bg-black/[0.02]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${deptCategoryTone(
                                ev.category
                              )}`}
                            >
                              {ev.category}
                            </span>
                            <p className="font-semibold text-xs truncate">{ev.title}</p>
                          </div>
                          {(ev.pj || ev.location) && (
                            <p className="text-[10px] theme-muted truncate mt-0.5">
                              {[ev.pj && `PJ: ${ev.pj}`, ev.location].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] font-mono font-semibold theme-muted shrink-0">
                          {formatTimelineLabel(ev.startDate, ev.endDate) || ev.startDate}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 rounded-2xl border border-dashed theme-border text-center text-xs theme-muted">
                      Belum ada agenda departemen mendatang. Tambahkan lewat Kalender Departemen atau Program Kerja.
                    </div>
                  )}

                  {nextHoliday && (
                    <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-rose-500/[0.07] border border-rose-500/20 text-xs">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase text-rose-700">
                          Libur Nasional Terdekat
                        </p>
                        <p className="font-semibold truncate">{nextHoliday.name}</p>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-rose-700 shrink-0">
                        {nextHoliday.date}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ),
          },
        };
        return (
          <div className="grid lg:grid-cols-2 gap-4">
            {spotlightOrder.map((id, idx) => {
              const item = cards[id];
              if (!item) return null;
              return (
                <div
                  key={id}
                  {...spotlightDrag.getDragProps(id, arrangeMode)}
                  className={`flex flex-col gap-1.5 rounded-3xl ${cardDragStyle(
                    spotlightDrag.draggedId === id,
                    spotlightDrag.overId === id && spotlightDrag.draggedId !== id
                  )}`}
                >
                  <SortableControlsBar
                    label={item.label}
                    index={idx}
                    total={spotlightOrder.length}
                    orientation="horizontal"
                    visible={arrangeMode}
                    onMove={(dir) => handleMoveSub('spotlight', id, dir)}
                  />
                  <div className="flex-1">{item.node}</div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'shortcuts':
        return (
          <div className="glass-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm">Akses Cepat Departemen</h3>
              <span className="text-[11px] theme-muted">
                {arrangeMode ? 'Geser kotak akses cepat' : 'Tekan Ctrl+K untuk cari cepat'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {shortcutOrder.map((id, idx) => {
                const tile = shortcutItems[id];
                if (!tile) return null;
                return (
                  <div
                    key={id}
                    {...shortcutDrag.getDragProps(id, arrangeMode)}
                    className={`flex flex-col gap-1 rounded-2xl ${cardDragStyle(
                      shortcutDrag.draggedId === id,
                      shortcutDrag.overId === id && shortcutDrag.draggedId !== id
                    )}`}
                  >
                    <SortableControlsBar
                      index={idx}
                      total={shortcutOrder.length}
                      orientation="horizontal"
                      visible={arrangeMode}
                      onMove={(dir) => handleMoveSub('shortcuts', id, dir)}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!arrangeMode) onNavigate(tile.id);
                      }}
                      className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border theme-border bg-black/[0.02] hover:bg-[var(--c-primary)]/25 transition text-center w-full flex-1 ${
                        arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-xl bg-black/[0.06] flex items-center justify-center">
                        {tile.icon}
                      </div>
                      <span className="text-[11px] font-bold leading-tight">{tile.label}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'lower': {
        const cards: Record<string, { label: string; node: React.ReactNode }> = {
          guides: {
            label: 'Panduan Adminkeu',
            node: (
              <div className="glass-card p-5 space-y-3.5 h-full">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm sm:text-base">Panduan Resmi Adminkeu TC</h3>
                    <p className="text-xs theme-muted">Akses cepat SOP administrasi & keuangan</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('arsip')}
                    className="text-xs font-bold text-[var(--c-secondary)] hover:underline cursor-pointer"
                  >
                    Arsip Lengkap
                  </button>
                </div>
                <div className="space-y-2.5">
                  {state.guides.map((g) => (
                    <div
                      key={g.id}
                      className="p-3.5 rounded-2xl border theme-border bg-black/[0.02] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--c-primary)]/40 inline-block mb-1">
                          {g.tag}
                        </span>
                        <p className="font-bold text-xs sm:text-sm break-words">{g.title}</p>
                        <p className="text-[11px] theme-muted break-words">{g.desc}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(g.url);
                            onToast(ok ? 'Tautan panduan disalin!' : 'Gagal menyalin tautan.', ok ? 'success' : 'error');
                          }}
                          className="p-2 rounded-xl border theme-border hover:bg-black/5 cursor-pointer"
                          title="Salin tautan"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {g.url && (
                          <a
                            href={safeUrl(g.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 rounded-xl btn-primary text-xs font-bold flex items-center gap-1"
                          >
                            Buka <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ),
          },
          calendar: {
            label: 'Sorotan Kalender',
            node: (
              <div className="glass-card p-5 space-y-3.5 h-full">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm sm:text-base">
                      Sorotan Kalender · {activeSemester?.name || '-'}
                    </h3>
                    <p className="text-xs theme-muted">Jadwal penting akademik IPB University</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('kalender')}
                    className="text-xs font-bold text-[var(--c-secondary)] hover:underline cursor-pointer"
                  >
                    Buka Kalender
                  </button>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {(activeSemester?.events || []).slice(0, 6).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border theme-border bg-black/[0.02]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-xs truncate">{ev.title}</p>
                        <p className="text-[11px] theme-muted">{ev.category}</p>
                      </div>
                      <span className="text-[11px] font-mono font-semibold theme-muted text-right shrink-0">
                        {ev.date}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ),
          },
        };
        return (
          <div className="grid lg:grid-cols-2 gap-4">
            {lowerOrder.map((id, idx) => {
              const item = cards[id];
              if (!item) return null;
              return (
                <div
                  key={id}
                  {...lowerDrag.getDragProps(id, arrangeMode)}
                  className={`flex flex-col gap-1.5 rounded-3xl ${cardDragStyle(
                    lowerDrag.draggedId === id,
                    lowerDrag.overId === id && lowerDrag.draggedId !== id
                  )}`}
                >
                  <SortableControlsBar
                    label={item.label}
                    index={idx}
                    total={lowerOrder.length}
                    orientation="horizontal"
                    visible={arrangeMode}
                    onMove={(dir) => handleMoveSub('lower', id, dir)}
                  />
                  <div className="flex-1">{item.node}</div>
                </div>
              );
            })}
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="space-y-5 animate-in">
      {state.site.announcement?.trim() && (
        <div className="glass-card px-5 py-3.5 flex items-start sm:items-center justify-between gap-3 border-l-4 border-l-[var(--c-accent)]">
          <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm font-medium min-w-0 flex-1">
            <Sparkles className="w-4 h-4 text-[var(--c-accent)] shrink-0 mt-0.5 sm:mt-0" />
            <p className="whitespace-pre-wrap break-words leading-relaxed">
              {state.site.announcement}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenSiteSettings}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 shrink-0 cursor-pointer flex items-center gap-1"
            >
              <Pencil className="w-3 h-3" /> Edit
            </button>
          )}
        </div>
      )}

      {/* Reorder Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] theme-muted">
          {arrangeMode
            ? isAdmin
              ? 'Mode Atur aktif: geser (drag) atau klik panah untuk memindahkan semua kotak (tersimpan ke semua pengunjung).'
              : 'Mode Atur aktif: geser (drag) atau klik panah untuk memindahkan susunan kotak tampilan Anda.'
            : ''}
        </p>
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {(arrangeMode || isCustomLayout) && (
            <button
              type="button"
              onClick={handleResetLayout}
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Urutan
            </button>
          )}
          <button
            type="button"
            onClick={() => setArrangeMode((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition ${
              arrangeMode
                ? 'btn-secondary'
                : 'border theme-border bg-white/40 hover:bg-black/5'
            }`}
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            {arrangeMode ? 'Selesai Atur Urutan' : 'Atur Urutan Kotak'}
          </button>
        </div>
      </div>

      {/* Reorderable Dashboard Sections */}
      <div className="space-y-5">
        {sectionOrder.map((secId, idx) => {
          const content = renderSection(secId);
          if (!content) return null;
          return (
            <div
              key={secId}
              {...sectionDrag.getDragProps(secId, arrangeMode)}
              className={`space-y-2 rounded-3xl ${
                arrangeMode
                  ? 'p-2.5 border-2 border-dashed border-[var(--c-secondary)]/45 bg-[var(--c-secondary)]/[0.03]'
                  : ''
              } ${sectionDrag.draggedId === secId ? 'opacity-50' : ''} ${
                sectionDrag.overId === secId && sectionDrag.draggedId !== secId
                  ? 'ring-2 ring-[var(--c-secondary)]'
                  : ''
              } transition-all`}
            >
              <SortableControlsBar
                label={`Bagian: ${SECTION_LABELS[secId] || secId}`}
                index={idx}
                total={sectionOrder.length}
                orientation="vertical"
                visible={arrangeMode}
                onMove={(dir) => handleMoveSection(secId, dir)}
              />
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProkerView({
  state,
  isAdmin,
  driveToken,
  userEmail,
  onConnectDrive,
  onDriveTokenExpired,
  onSaveProker,
  onDeleteProker,
  onSaveFootnote,
  onNavigate,
  onSyncAll,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  driveToken: string | null;
  userEmail: string;
  onConnectDrive: () => Promise<string | null>;
  onDriveTokenExpired: () => void;
  onSaveProker: (proker: TcProker, isNew: boolean) => void;
  onDeleteProker: (id: string) => void;
  onSaveFootnote: (text: string) => void;
  onNavigate?: (menuId: string) => void;
  onSyncAll?: () => void;
  onToast: ToastFn;
}) {
  const [filterCat, setFilterCat] = useState<'Semua' | 'Triwulan' | 'Bulanan'>('Semua');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<TcProker | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<TcProker | null>(null);
  const [editingFootnote, setEditingFootnote] = useState(false);
  const [footnoteDraft, setFootnoteDraft] = useState(state.prokerFootnote);

  // Per-proker modals: Evaluasi, Dokumentasi PDDK (Google Drive), Lightbox
  const [evalProkerId, setEvalProkerId] = useState<string | null>(null);
  const [docsProkerId, setDocsProkerId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);
  const [galleryUrlDraft, setGalleryUrlDraft] = useState('');
  const [galleryCaptionDraft, setGalleryCaptionDraft] = useState('');

  const evalProker = useMemo(
    () => state.prokers.find((p) => p.id === evalProkerId) || null,
    [state.prokers, evalProkerId]
  );
  const docsProker = useMemo(
    () => state.prokers.find((p) => p.id === docsProkerId) || null,
    [state.prokers, docsProkerId]
  );

  const emptyProker = (): TcProker => ({
    id: uid('p'),
    name: '',
    fullName: '',
    desc: '',
    output: '',
    quarter: 'Triwulan 1 (Jan-Apr)',
    category: 'Triwulan',
    date: '',
    location: '',
    funding: '',
    pj: '',
    link: '',
    status: 'Perencanaan',
    note: '',
    imageUrl: '',
    images: [],
    driveFolderUrl: '',
  });

  const [form, setForm] = useState<TcProker>(emptyProker);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.prokers.filter((p) => {
      if (filterCat !== 'Semua' && p.category !== filterCat) return false;
      if (!q) return true;
      return `${p.name} ${p.fullName} ${p.desc} ${p.quarter} ${p.pj} ${p.status}`.toLowerCase().includes(q);
    });
  }, [state.prokers, filterCat, query]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyProker());
    setGalleryUrlDraft('');
    setGalleryCaptionDraft('');
    setModalOpen(true);
  };

  const openEdit = (p: TcProker) => {
    setEditing(p);
    setForm({ ...p, images: p.images || [] });
    setGalleryUrlDraft('');
    setGalleryCaptionDraft('');
    setModalOpen(true);
  };

  const handleSaveEvaluation = (prokerId: string, evalData: TcProkerEvaluation) => {
    const target = state.prokers.find((x) => x.id === prokerId);
    if (!target) return;
    onSaveProker({ ...target, evaluation: evalData }, false);
  };

  const exportCsv = () => {
    downloadCSV(
      'program-kerja-pddk-tc-sv-ipb.csv',
      ['Nama', 'Kepanjangan', 'Kategori', 'Periode', 'Status', 'Tanggal', 'Lokasi', 'Pendanaan', 'PJ', 'Deskripsi', 'Output', 'Link', 'Folder Drive PDDK', 'Skor Evaluasi', 'Peserta', 'Catatan'],
      filtered.map((p) => [
        p.name,
        p.fullName,
        p.category,
        p.quarter,
        p.status,
        p.date,
        p.location,
        p.funding,
        p.pj,
        p.desc,
        p.output,
        p.link,
        p.driveFolderUrl || '',
        p.evaluation?.score ? `${p.evaluation.score}/5` : '',
        p.evaluation?.participants || '',
        p.note,
      ])
    );
    onToast('CSV Program Kerja berhasil diunduh.', 'success');
  };

  return (
    <div className="space-y-4 animate-in">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['Semua', 'Triwulan', 'Bulanan'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                filterCat === cat ? 'btn-primary' : 'border theme-border hover:bg-black/5'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari proker..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border theme-border bg-transparent text-xs"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          {isAdmin && onSyncAll && (
            <button
              type="button"
              onClick={onSyncAll}
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              title="Sinkronkan seluruh Program Kerja dengan Struktur Kepanitiaan & Kalender Departemen"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sinkronkan
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={openAdd}
              className="px-3.5 py-1.5 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Proker
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card p-10 text-center text-sm theme-muted">
          Tidak ada program kerja yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const evalScore = p.evaluation?.score || 0;
            const hasEvalContent = Boolean(
              evalScore > 0 ||
                p.evaluation?.achievements ||
                p.evaluation?.issues ||
                p.evaluation?.recommendations ||
                p.evaluation?.participants ||
                p.evaluation?.evalLink
            );
            const galleryCount = (p.images || []).length;
            return (
              <article key={p.id} className="glass-card glass-card-hover p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  {/* Cover Image (if set) */}
                  <ProkerCoverBanner
                    proker={p}
                    onPreview={(url, caption) => setLightboxImage({ url, caption })}
                  />

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[var(--c-primary)]/45">
                        {p.category}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[var(--c-secondary)]/18 text-[var(--c-secondary)]">
                        {p.status}
                      </span>
                      {evalScore > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/18 text-amber-800 inline-flex items-center gap-0.5">
                          <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" /> {evalScore}/5
                        </span>
                      )}
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                          title="Edit proker & gambar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(p)}
                          className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                          title="Hapus proker"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold leading-snug">{p.name}</h3>
                    {p.fullName && <p className="text-xs font-medium theme-muted">{p.fullName}</p>}
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">{p.desc}</p>
                  {p.output && (
                    <div className="p-3 rounded-xl bg-black/[0.03] border theme-border text-xs">
                      <span className="font-bold block text-[10px] uppercase tracking-wider theme-muted mb-0.5">
                        Output / Dampak
                      </span>
                      {p.output}
                    </div>
                  )}

                  {/* Quick Gallery Strip (if extra photos exist) */}
                  {galleryCount > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {(p.images || []).slice(0, 4).map((img) => {
                        const direct = toDirectImageUrl(img.url);
                        return (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() => setLightboxImage({ url: direct, caption: img.caption || p.name })}
                            className="w-12 h-9 rounded-lg overflow-hidden border theme-border shrink-0 cursor-zoom-in bg-black/[0.04]"
                            title={img.caption || 'Lihat foto'}
                          >
                            <img
                              src={safeUrl(direct)}
                              alt={img.caption || p.name}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        );
                      })}
                      {galleryCount > 4 && (
                        <button
                          type="button"
                          onClick={() => setDocsProkerId(p.id)}
                          className="w-12 h-9 rounded-lg border theme-border text-[10px] font-bold theme-muted hover:bg-black/5 shrink-0 cursor-pointer"
                        >
                          +{galleryCount - 4}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-2.5 border-t theme-border text-[11px]">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                    <div>
                      <span className="theme-muted">Jadwal:</span>{' '}
                      <span className="font-semibold">{p.quarter || '-'}</span>
                    </div>
                    <div>
                      <span className="theme-muted">Pendanaan:</span>{' '}
                      <span className="font-semibold">{p.funding || '-'}</span>
                    </div>
                    {p.date && (
                      <div>
                        <span className="theme-muted">Tanggal:</span>{' '}
                        <span className="font-semibold">{p.date}</span>
                      </div>
                    )}
                    {p.location && (
                      <div>
                        <span className="theme-muted">Lokasi:</span>{' '}
                        <span className="font-semibold">{p.location}</span>
                      </div>
                    )}
                    {p.pj && (
                      <div className="col-span-2">
                        <span className="theme-muted">PJ:</span>{' '}
                        <span className="font-semibold">{p.pj}</span>
                      </div>
                    )}
                  </div>
                  {p.note && <p className="italic theme-muted">{p.note}</p>}

                  {/* Sub-menu buttons inside every Program Kerja */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setDocsProkerId(p.id)}
                      className="px-2.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--c-secondary)]" />
                      Dokumentasi PDDK
                      {(galleryCount > 0 || p.driveFolderUrl) && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[var(--c-secondary)]/15 text-[var(--c-secondary)]">
                          {galleryCount > 0 ? galleryCount : 'Drive'}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEvalProkerId(p.id)}
                      className={`px-2.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        hasEvalContent
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/15'
                          : 'theme-border hover:bg-black/5'
                      }`}
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Evaluasi
                      {evalScore > 0 && (
                        <span className="text-[10px] font-extrabold">({evalScore}/5)</span>
                      )}
                    </button>
                    {p.link && (
                      <a
                        href={safeUrl(p.link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 inline-flex items-center gap-1 font-bold text-[var(--c-secondary)]"
                      >
                        Proposal <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {onNavigate && findMainDeptEvent(state.deptEvents || [], p) && (
                      <button
                        type="button"
                        onClick={() => onNavigate('kalender-dept')}
                        className="px-2.5 py-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 text-violet-800 hover:bg-violet-500/15 font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Lihat timeline proker ini di Kalender Departemen"
                      >
                        <CalendarIcon className="w-3 h-3" /> Kalender
                      </button>
                    )}
                    {onNavigate && findCommitteeLocation(state.committees || [], p) && (
                      <button
                        type="button"
                        onClick={() => onNavigate('panitia')}
                        className="px-2.5 py-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-800 hover:bg-sky-500/15 font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Lihat struktur kepanitiaan proker ini"
                      >
                        <Users className="w-3 h-3" /> Panitia
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Footnote */}
      <div className="glass-card p-4 text-xs theme-muted flex items-start justify-between gap-3">
        {editingFootnote ? (
          <div className="flex-1 flex flex-col sm:flex-row gap-2">
            <input
              value={footnoteDraft}
              onChange={(e) => setFootnoteDraft(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-xl border theme-border bg-transparent text-xs text-[var(--c-text)]"
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onSaveFootnote(footnoteDraft);
                  setEditingFootnote(false);
                }}
                className="px-3 py-1.5 rounded-xl btn-primary text-xs font-bold cursor-pointer"
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setEditingFootnote(false)}
                className="px-3 py-1.5 rounded-xl border theme-border text-xs cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="leading-relaxed">{state.prokerFootnote}</p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setFootnoteDraft(state.prokerFootnote);
                  setEditingFootnote(true);
                }}
                className="px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                Edit Catatan
              </button>
            )}
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      <TcModal
        open={modalOpen}
        title={editing ? 'Edit Program Kerja' : 'Tambah Program Kerja'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              form="proker-form"
              className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Simpan Proker
            </button>
          </>
        }
      >
        <form
          id="proker-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            onSaveProker({ ...form, name: form.name.trim() }, !editing);
            setModalOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold">Nama Singkat Proker</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Kepanjangan / Judul Lengkap</span>
              <input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Kategori</span>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as 'Triwulan' | 'Bulanan' })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                <option value="Triwulan">Triwulan</option>
                <option value="Bulanan">Bulanan</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                <option value="Perencanaan">Perencanaan</option>
                <option value="Berjalan">Berjalan</option>
                <option value="Rutin">Rutin</option>
                <option value="Selesai">Selesai</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Periode / Triwulan</span>
              <input
                value={form.quarter}
                onChange={(e) => setForm({ ...form, quarter: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Label Tanggal Tampil</span>
              <input
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                placeholder="Terisi otomatis dari tanggal mulai/selesai"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <div className="sm:col-span-2 p-3 rounded-xl border border-[var(--c-secondary)]/30 bg-[var(--c-secondary)]/[0.06] space-y-2">
              <p className="text-[11px] font-bold flex items-center gap-1.5 text-[var(--c-secondary)]">
                <RefreshCw className="w-3.5 h-3.5" /> Timeline Tersinkron ke Kalender Departemen &amp; Struktur Kepanitiaan
              </p>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold text-[11px]">Tanggal Mulai</span>
                  <input
                    type="date"
                    value={form.startDate || ''}
                    onChange={(e) => {
                      const s = e.target.value;
                      const nextEnd = s ? (!form.endDate || form.endDate < s ? s : form.endDate) : '';
                      setForm((prev) => ({
                        ...prev,
                        startDate: s || undefined,
                        endDate: nextEnd || undefined,
                        date: s ? formatTimelineLabel(s, nextEnd) : prev.date,
                      }));
                    }}
                    className="w-full px-3 py-1.5 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[11px]">Tanggal Selesai</span>
                  <input
                    type="date"
                    min={form.startDate || undefined}
                    value={form.endDate || ''}
                    onChange={(e) => {
                      const end = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        endDate: end || undefined,
                        date: prev.startDate ? formatTimelineLabel(prev.startDate, end || prev.startDate) : prev.date,
                      }));
                    }}
                    className="w-full px-3 py-1.5 rounded-xl border theme-border bg-transparent"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[11px]">Jam (WIB, opsional)</span>
                  <input
                    type="time"
                    value={form.time || ''}
                    onChange={(e) => setForm({ ...form, time: e.target.value || undefined })}
                    className="w-full px-3 py-1.5 rounded-xl border theme-border bg-transparent"
                  />
                </label>
              </div>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold">Lokasi</span>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Sumber Dana</span>
              <input
                value={form.funding}
                onChange={(e) => setForm({ ...form, funding: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Penanggung Jawab (PJ)</span>
              <input
                value={form.pj}
                onChange={(e) => setForm({ ...form, pj: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Link Proposal / Folder</span>
              <input
                value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Deskripsi Program</span>
            <textarea
              rows={2}
              value={form.desc}
              onChange={(e) => setForm({ ...form, desc: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Output / Target Dampak</span>
            <textarea
              rows={2}
              value={form.output}
              onChange={(e) => setForm({ ...form, output: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Catatan Tambahan</span>
            <input
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>

          {/* Image & Google Drive Documentation Fields */}
          <div className="p-3.5 rounded-2xl border theme-border bg-black/[0.02] space-y-3">
            <p className="font-bold flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-[var(--c-secondary)]" /> Gambar Cover &amp; Dokumentasi PDDK
            </p>
            <label className="block space-y-1">
              <span className="font-semibold text-[11px] theme-muted">
                URL Gambar Cover / Poster (mendukung link gambar &amp; Google Drive)
              </span>
              <input
                value={form.imageUrl || ''}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="https://drive.google.com/file/d/... atau https://..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            {form.imageUrl && (
              <div className="h-32 rounded-xl overflow-hidden border theme-border bg-black/[0.04]">
                <img
                  src={safeUrl(toDirectImageUrl(form.imageUrl))}
                  alt="Preview cover"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <label className="block space-y-1">
              <span className="font-semibold text-[11px] theme-muted">
                URL Folder Google Drive Dokumentasi PDDK
              </span>
              <input
                value={form.driveFolderUrl || ''}
                onChange={(e) => setForm({ ...form, driveFolderUrl: e.target.value })}
                placeholder="https://drive.google.com/drive/folders/..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>

            <div className="space-y-2">
              <span className="font-semibold text-[11px] theme-muted block">
                Galeri Foto Tambahan ({(form.images || []).length})
              </span>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={galleryUrlDraft}
                  onChange={(e) => setGalleryUrlDraft(e.target.value)}
                  placeholder="URL gambar / link file Drive..."
                  className="flex-1 px-3 py-1.5 rounded-xl border theme-border bg-transparent"
                />
                <input
                  value={galleryCaptionDraft}
                  onChange={(e) => setGalleryCaptionDraft(e.target.value)}
                  placeholder="Keterangan singkat"
                  className="sm:w-36 px-3 py-1.5 rounded-xl border theme-border bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => {
                    const url = galleryUrlDraft.trim();
                    if (!url) return;
                    setForm((prev) => ({
                      ...prev,
                      images: [
                        ...(prev.images || []),
                        {
                          id: uid('img'),
                          url,
                          caption: galleryCaptionDraft.trim(),
                        },
                      ],
                    }));
                    setGalleryUrlDraft('');
                    setGalleryCaptionDraft('');
                  }}
                  className="px-3 py-1.5 rounded-xl btn-secondary font-bold shrink-0 cursor-pointer"
                >
                  + Foto
                </button>
              </div>
              {(form.images || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(form.images || []).map((img) => (
                    <span
                      key={img.id}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border theme-border bg-white/40 text-[10px] font-semibold"
                    >
                      <ImageIcon className="w-3 h-3 text-[var(--c-secondary)]" />
                      <span className="max-w-[140px] truncate">{img.caption || img.url}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            images: (prev.images || []).filter((x) => x.id !== img.id),
                          }))
                        }
                        className="text-[#BA0001] cursor-pointer"
                        title="Hapus foto"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <p className="text-[10px] theme-muted">
                Tip: Untuk upload foto langsung dari laptop/HP, simpan proker lalu buka tombol <strong>Dokumentasi PDDK</strong> agar foto otomatis tersimpan rapi di Google Drive.
              </p>
            </div>
          </div>
        </form>
      </TcModal>

      {/* Per-Proker Evaluasi Modal */}
      <ProkerEvalModal
        open={!!evalProker}
        proker={evalProker}
        isAdmin={isAdmin}
        onClose={() => setEvalProkerId(null)}
        onSaveEvaluation={handleSaveEvaluation}
      />

      {/* Per-Proker Dokumentasi PDDK (Google Drive) Modal */}
      <ProkerDocsDriveModal
        open={!!docsProker}
        proker={docsProker}
        isAdmin={isAdmin}
        driveToken={driveToken}
        userEmail={userEmail}
        onConnectDrive={onConnectDrive}
        onDriveTokenExpired={onDriveTokenExpired}
        onUpdateProker={(updated) => onSaveProker(updated, false)}
        onPreviewImage={(url, caption) => setLightboxImage({ url, caption })}
        onClose={() => setDocsProkerId(null)}
        onToast={onToast}
      />

      {/* Image Lightbox */}
      <ProkerImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

      <TcConfirmDialog
        open={!!deleting}
        title="Hapus Program Kerja"
        message={`Hapus "${deleting?.name}" dari daftar program kerja?`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) onDeleteProker(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

export function MemberFormModal({
  open,
  editing,
  defaultNo,
  state,
  driveToken,
  onConnectDrive,
  onDriveTokenExpired,
  onToast,
  onClose,
  onSave,
}: {
  open: boolean;
  editing: TcMember | null;
  defaultNo: string;
  state?: TcArchiveState;
  driveToken?: string | null;
  onConnectDrive?: () => Promise<string | null>;
  onDriveTokenExpired?: () => void;
  onToast?: ToastFn;
  onClose: () => void;
  onSave: (m: TcMember, isNew: boolean) => void;
}) {
  const [form, setForm] = useState<TcMember>(
    editing
      ? { ...editing }
      : {
          id: uid('m'),
          no: defaultNo,
          role: 'Staf',
          name: '',
          nim: '',
          major: 'AKN',
          batch: '63',
          birthday: '1 Januari',
          bMonth: 1,
          bDay: 1,
          ig: '',
          photoLink: '',
          bProcess: 'Belum',
          wishwallUrl: '',
        }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const monthLabel = MONTH_NAMES[(form.bMonth || 1) - 1] || 'Januari';
    const next: TcMember = {
      ...form,
      name: form.name.trim(),
      birthday: form.birthday.trim() || `${form.bDay} ${monthLabel}`,
    };
    onSave(next, !editing);
    onClose();
  };

  return (
    <TcModal
      open={open}
      title={editing ? 'Edit Data Anggota' : 'Tambah Anggota'}
      onClose={onClose}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="member-form"
            className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan Anggota
          </button>
        </>
      }
    >
      <form id="member-form" onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="grid grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="font-semibold">No / Label</span>
            <input
              value={form.no}
              onChange={(e) => setForm({ ...form, no: e.target.value })}
              placeholder="SC / 1 / 2"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1 col-span-2">
            <span className="font-semibold">Jabatan</span>
            <input
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="font-semibold">Nama Lengkap</span>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            required
          />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="font-semibold">NIM</span>
            <input
              value={form.nim}
              onChange={(e) => setForm({ ...form, nim: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent font-mono"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Prodi</span>
            <input
              value={form.major}
              onChange={(e) => setForm({ ...form, major: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Angkatan</span>
            <input
              value={form.batch}
              onChange={(e) => setForm({ ...form, batch: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="font-semibold">Tgl Lahir</span>
            <input
              type="number"
              min={1}
              max={31}
              value={form.bDay}
              onChange={(e) => {
                const d = Number(e.target.value) || 1;
                setForm({ ...form, bDay: d, birthday: `${d} ${MONTH_NAMES[(form.bMonth || 1) - 1]}` });
              }}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1 col-span-2">
            <span className="font-semibold">Bulan Lahir</span>
            <select
              value={form.bMonth}
              onChange={(e) => {
                const mo = Number(e.target.value) || 1;
                setForm({ ...form, bMonth: mo, birthday: `${form.bDay} ${MONTH_NAMES[mo - 1]}` });
              }}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            >
              {MONTH_NAMES.map((mn, i) => (
                <option key={mn} value={i + 1}>
                  {mn}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="font-semibold">Instagram</span>
            <input
              value={form.ig}
              onChange={(e) => setForm({ ...form, ig: e.target.value })}
              placeholder="@username"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Status Ucapan Ultah</span>
            <select
              value={form.bProcess}
              onChange={(e) => setForm({ ...form, bProcess: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            >
              <option value="Belum">Belum</option>
              <option value="Desain">Desain</option>
              <option value="Terposting">Terposting</option>
              <option value="Selesai">Selesai</option>
            </select>
          </label>
        </div>
        <MemberPhotoPicker
          label="Foto Anggota (Perangkat / Google Drive / URL)"
          value={form.photoLink}
          onChange={(photoLink) => setForm({ ...form, photoLink })}
          state={state}
          driveToken={driveToken}
          onConnectDrive={onConnectDrive}
          onDriveTokenExpired={onDriveTokenExpired}
          onToast={onToast}
          maxDim={320}
          maxBytes={22000}
        />
        <label className="block space-y-1">
          <span className="font-semibold">Link Birthday Wishwall</span>
          <input
            value={form.wishwallUrl || ''}
            onChange={(e) => setForm({ ...form, wishwallUrl: e.target.value })}
            placeholder="https://padlet.com/... atau https://..."
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
      </form>
    </TcModal>
  );
}

export function PengurusView({
  state,
  isAdmin,
  driveToken,
  onConnectDrive,
  onDriveTokenExpired,
  onSaveMember,
  onDeleteMember,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  driveToken?: string | null;
  onConnectDrive?: () => Promise<string | null>;
  onDriveTokenExpired?: () => void;
  onSaveMember: (m: TcMember, isNew: boolean) => void;
  onDeleteMember: (id: string) => void;
  onToast: ToastFn;
}) {
  const [batchFilter, setBatchFilter] = useState<'Semua' | '62' | '63'>('Semua');
  const [majorFilter, setMajorFilter] = useState<'Semua' | 'AKN' | 'MAB'>('Semua');
  const [query, setQuery] = useState('');
  const [modalKey, setModalKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TcMember | null>(null);
  const [deleting, setDeleting] = useState<TcMember | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.members.filter((m) => {
      if (batchFilter !== 'Semua' && m.batch !== batchFilter) return false;
      if (majorFilter !== 'Semua' && m.major !== majorFilter) return false;
      if (!q) return true;
      return `${m.name} ${m.nim} ${m.role} ${m.ig} ${m.major} ${m.batch}`.toLowerCase().includes(q);
    });
  }, [state.members, batchFilter, majorFilter, query]);

  const exportCsv = () => {
    downloadCSV(
      'database-pengurus-pddk-tc-sv-ipb.csv',
      ['No', 'Jabatan', 'Nama', 'NIM', 'Prodi', 'Angkatan', 'Ulang Tahun', 'Instagram', 'Link Foto', 'Link Wishwall', 'Status Ucapan'],
      filtered.map((m) => [m.no, m.role, m.name, m.nim, m.major, m.batch, m.birthday, m.ig, m.photoLink, m.wishwallUrl || '', m.bProcess])
    );
    onToast('CSV Database Pengurus berhasil diunduh.', 'success');
  };

  return (
    <div className="space-y-4 animate-in">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['Semua', '62', '63'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBatchFilter(b)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                batchFilter === b ? 'btn-primary' : 'border theme-border hover:bg-black/5'
              }`}
            >
              {b === 'Semua' ? 'Semua Angkatan' : `Angkatan ${b}`}
            </button>
          ))}
          <select
            value={majorFilter}
            onChange={(e) => setMajorFilter(e.target.value as 'Semua' | 'AKN' | 'MAB')}
            className="px-3 py-1.5 rounded-xl border theme-border bg-transparent text-xs font-semibold cursor-pointer"
          >
            <option value="Semua">Semua Prodi</option>
            <option value="AKN">AKN</option>
            <option value="MAB">MAB</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama / NIM / IG..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border theme-border bg-transparent text-xs"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalKey((k) => k + 1);
                setModalOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Anggota
            </button>
          )}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b theme-border bg-black/[0.03] uppercase tracking-wider text-[10px] theme-muted">
              <tr>
                <th className="py-3 px-4">No</th>
                <th className="py-3 px-4">Nama & Jabatan</th>
                <th className="py-3 px-4">NIM</th>
                <th className="py-3 px-4">Prodi / Angk.</th>
                <th className="py-3 px-4">Ulang Tahun</th>
                <th className="py-3 px-4">Instagram</th>
                {isAdmin && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y theme-border">
              {filtered.map((m) => {
                const igHandle = m.ig.replace(/^@/, '').trim();
                return (
                  <tr key={m.id} className="hover:bg-black/[0.025] transition">
                    <td className="py-3 px-4 font-mono font-bold">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-lg text-[11px] ${
                          m.no === 'SC' ? 'btn-secondary' : 'bg-black/6'
                        }`}
                      >
                        {m.no}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar
                          name={m.name}
                          photoUrl={m.photoLink}
                          sizeClass="w-8 h-8"
                          textClass="text-[10px]"
                          roundedClass="rounded-xl"
                        />
                        <div>
                          <p className="font-bold text-xs sm:text-sm">{m.name}</p>
                          <p className="text-[11px] theme-muted">{m.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyToClipboard(m.nim);
                          onToast(ok ? `NIM ${m.nim} disalin!` : 'Gagal menyalin NIM.', ok ? 'success' : 'error');
                        }}
                        className="font-mono font-semibold hover:text-[var(--c-secondary)] flex items-center gap-1 cursor-pointer"
                        title="Klik untuk salin NIM"
                      >
                        {m.nim} <Copy className="w-3 h-3 opacity-50" />
                      </button>
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      {m.major} · {m.batch}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{m.birthday}</td>
                    <td className="py-3 px-4">
                      {igHandle ? (
                        <a
                          href={`https://instagram.com/${igHandle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--c-secondary)] font-semibold hover:underline"
                        >
                          <Instagram className="w-3.5 h-3.5" /> {m.ig}
                        </a>
                      ) : (
                        <span className="theme-muted">-</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(m);
                              setModalKey((k) => k + 1);
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(m)}
                            className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <MemberFormModal
          key={modalKey}
          open={modalOpen}
          editing={editing}
          defaultNo={String(state.members.filter((m) => m.no !== 'SC').length + 1)}
          state={state}
          driveToken={driveToken}
          onConnectDrive={onConnectDrive}
          onDriveTokenExpired={onDriveTokenExpired}
          onToast={onToast}
          onClose={() => setModalOpen(false)}
          onSave={onSaveMember}
        />
      )}

      <TcConfirmDialog
        open={!!deleting}
        title="Hapus Anggota"
        message={`Hapus "${deleting?.name}" dari database pengurus?`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) onDeleteMember(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

export function BirthdayView({
  state,
  isAdmin,
  calendarToken,
  userEmail,
  onConnectCalendar,
  onCalendarTokenExpired,
  onSaveMember,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  calendarToken: string | null;
  userEmail: string;
  onConnectCalendar: () => Promise<string | null>;
  onCalendarTokenExpired: () => void;
  onSaveMember: (m: TcMember, isNew: boolean) => void;
  onToast: ToastFn;
}) {
  const [monthFilter, setMonthFilter] = useState<number>(0);
  const [editing, setEditing] = useState<TcMember | null>(null);
  const [modalKey, setModalKey] = useState(0);
  const [wishwallTarget, setWishwallTarget] = useState<{ member: TcMember; url: string } | null>(null);
  const [photoTarget, setPhotoTarget] = useState<{ member: TcMember; url: string } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);

  // Google Calendar reminder state (live from API, only for users with Fams's Birthday access)
  const [syncedEvents, setSyncedEvents] = useState<Record<string, SyncedBirthdayEvent>>({});
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [connectingCal, setConnectingCal] = useState(false);
  const [calBusy, setCalBusy] = useState(false);
  const [calError, setCalError] = useState<string | null>(null);
  const [syncProgress, setSyncProgress] = useState<{ done: number; total: number } | null>(null);
  const [config, setConfig] = useState<BirthdayReminderConfig>({
    offsetDays: 0,
    time: '08:00',
    includePrepAlert: true,
  });

  // Explicit confirmation dialog state for every Google Calendar mutation
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'bulk-sync' }
    | { kind: 'bulk-delete' }
    | { kind: 'single-sync'; member: TcMember }
    | { kind: 'single-delete'; member: TcMember; eventId: string }
    | null
  >(null);

  const loadSyncedEvents = async (token: string) => {
    setLoadingEvents(true);
    setCalError(null);
    try {
      const map = await listSyncedBirthdayEvents(token);
      setSyncedEvents(map);
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        setCalError(err.message);
        onCalendarTokenExpired();
      } else {
        setCalError(err instanceof Error ? err.message : 'Gagal memuat jadwal dari Google Calendar.');
      }
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    if (!isAdmin || !calendarToken) {
      setSyncedEvents({});
      return;
    }
    void loadSyncedEvents(calendarToken);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, calendarToken]);

  const handleConnect = async () => {
    setConnectingCal(true);
    setCalError(null);
    try {
      const token = await onConnectCalendar();
      if (!token) {
        setCalError('Izin akses Google Calendar belum diterima. Coba klik hubungkan lagi.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setCalError('Gagal menghubungkan Google Calendar. Pastikan pop-up diizinkan.');
      }
    } finally {
      setConnectingCal(false);
    }
  };

  const executeConfirmedCalendarAction = async () => {
    if (!confirmAction || !calendarToken) {
      setConfirmAction(null);
      return;
    }
    const action = confirmAction;
    setConfirmAction(null);
    setCalBusy(true);
    setCalError(null);

    try {
      if (action.kind === 'bulk-sync') {
        setSyncProgress({ done: 0, total: state.members.length });
        const result = await syncManyBirthdayReminders(
          calendarToken,
          state.members,
          config,
          syncedEvents,
          (done, total) => setSyncProgress({ done, total })
        );
        setSyncedEvents(result.nextMap);
        onToast(
          `Berhasil sinkronisasi Google Calendar (${result.created} baru, ${result.updated} diperbarui).`,
          'success'
        );
      } else if (action.kind === 'bulk-delete') {
        const list = Object.values(syncedEvents);
        setSyncProgress({ done: 0, total: list.length });
        for (let i = 0; i < list.length; i++) {
          await deleteBirthdayReminderEvent(calendarToken, list[i].id);
          setSyncProgress({ done: i + 1, total: list.length });
        }
        setSyncedEvents({});
        onToast(`${list.length} pengingat ulang tahun dihapus dari Google Calendar.`, 'info');
      } else if (action.kind === 'single-sync') {
        const existing = syncedEvents[action.member.id];
        const saved = await upsertBirthdayReminderEvent(
          calendarToken,
          action.member,
          config,
          existing?.id
        );
        setSyncedEvents((prev) => ({ ...prev, [action.member.id]: saved }));
        onToast(
          existing
            ? `Reminder ${action.member.name} diperbarui di Google Calendar.`
            : `Reminder ${action.member.name} ditambahkan ke Google Calendar!`,
          'success'
        );
      } else if (action.kind === 'single-delete') {
        await deleteBirthdayReminderEvent(calendarToken, action.eventId);
        setSyncedEvents((prev) => {
          const next = { ...prev };
          delete next[action.member.id];
          return next;
        });
        onToast(`Reminder ${action.member.name} dihapus dari Google Calendar.`, 'info');
      }
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        setCalError(err.message);
        onCalendarTokenExpired();
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal memperbarui Google Calendar.';
        setCalError(msg);
        onToast(msg, 'error');
      }
    } finally {
      setSyncProgress(null);
      setCalBusy(false);
    }
  };

  const scheduleSummary = `${
    config.offsetDays === 0 ? 'Hari-H ulang tahun' : `H-${config.offsetDays} sebelum ulang tahun`
  } pukul ${config.time} WIB (berulang setiap tahun)`;

  const existingCountForBulk = state.members.filter((m) => Boolean(syncedEvents[m.id])).length;
  const newCountForBulk = state.members.length - existingCountForBulk;

  const confirmDialogProps = useMemo(() => {
    if (!confirmAction) return null;
    if (confirmAction.kind === 'bulk-sync') {
      return {
        title: 'Sinkronkan Semua Reminder ke Google Calendar?',
        message: `Tindakan ini akan membuat ${newCountForBulk} pengingat baru dan memperbarui ${existingCountForBulk} pengingat yang sudah ada di Google Calendar kamu (${state.members.length} anggota). Jadwal: ${scheduleSummary}.${
          config.includePrepAlert ? ' Termasuk notifikasi pop-up persiapan tambahan.' : ''
        }`,
        confirmLabel: 'Ya, Sinkronkan',
        danger: false,
      };
    }
    if (confirmAction.kind === 'bulk-delete') {
      const count = Object.keys(syncedEvents).length;
      return {
        title: 'Hapus Semua Reminder Ulang Tahun?',
        message: `Tindakan ini akan menghapus ${count} jadwal pengingat Fams's Birthday dari Google Calendar pribadimu. Data ulang tahun di arsip departemen tidak akan terhapus.`,
        confirmLabel: 'Hapus Semua Reminder',
        danger: true,
      };
    }
    if (confirmAction.kind === 'single-sync') {
      const exists = Boolean(syncedEvents[confirmAction.member.id]);
      return {
        title: exists ? 'Perbarui Reminder di Google Calendar?' : 'Tambahkan Reminder ke Google Calendar?',
        message: `${exists ? 'Perbarui' : 'Tambahkan'} pengingat tahunan untuk posting ulang tahun ${confirmAction.member.name} (${confirmAction.member.birthday}) pada ${scheduleSummary}.`,
        confirmLabel: exists ? 'Ya, Perbarui' : 'Ya, Tambahkan',
        danger: false,
      };
    }
    return {
      title: 'Hapus Reminder dari Google Calendar?',
      message: `Hapus pengingat ulang tahun ${confirmAction.member.name} dari Google Calendar pribadimu?`,
      confirmLabel: 'Hapus Reminder',
      danger: true,
    };
  }, [confirmAction, config.includePrepAlert, existingCountForBulk, newCountForBulk, scheduleSummary, state.members.length, syncedEvents]);

  const items = useMemo(() => {
    return state.members
      .filter((m) => (monthFilter === 0 ? true : m.bMonth === monthFilter))
      .map((m) => ({
        ...m,
        daysLeft: daysUntilBirthday(m.bMonth || 1, m.bDay || 1),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [state.members, monthFilter]);

  const statusColor = (status: string) => {
    if (status === 'Selesai') return 'bg-emerald-500/15 text-emerald-700';
    if (status === 'Terposting') return 'bg-[var(--c-secondary)]/18 text-[var(--c-secondary)]';
    if (status === 'Desain') return 'bg-amber-500/18 text-amber-800';
    return 'bg-black/8 theme-muted';
  };

  return (
    <div className="space-y-4 animate-in">
      <TcBirthdayCalendarPanel
        hasBirthdayAccess={isAdmin}
        totalMembers={state.members.length}
        calendarToken={calendarToken}
        userEmail={userEmail}
        connecting={connectingCal}
        loadingEvents={loadingEvents}
        busy={calBusy}
        errorText={calError}
        syncedEvents={syncedEvents}
        config={config}
        syncProgress={syncProgress}
        onConfigChange={setConfig}
        onConnectCalendar={handleConnect}
        onRefreshEvents={async () => {
          if (calendarToken) await loadSyncedEvents(calendarToken);
        }}
        onRequestBulkSync={() => setConfirmAction({ kind: 'bulk-sync' })}
        onRequestBulkDelete={() => setConfirmAction({ kind: 'bulk-delete' })}
      />

      <div className="glass-card p-4 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMonthFilter(0)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
            monthFilter === 0 ? 'btn-primary' : 'border theme-border hover:bg-black/5'
          }`}
        >
          Semua Bulan
        </button>
        {MONTH_NAMES.map((mn, i) => (
          <button
            key={mn}
            type="button"
            onClick={() => setMonthFilter(i + 1)}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
              monthFilter === i + 1 ? 'btn-secondary' : 'border theme-border hover:bg-black/5'
            }`}
          >
            {mn.slice(0, 3)}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="glass-card p-10 text-center text-sm theme-muted">
          Tidak ada anggota yang berulang tahun pada bulan ini.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((m) => {
            const igHandle = m.ig.replace(/^@/, '').trim();
            const calEvent = syncedEvents[m.id];
            return (
              <div key={m.id} className="glass-card glass-card-hover p-4 space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar
                      name={m.name}
                      photoUrl={m.photoLink}
                      sizeClass="w-12 h-12"
                      textClass="text-sm"
                      onPreview={(url, caption) => setLightboxImage({ url, caption })}
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm truncate">{m.name}</h3>
                      <p className="text-[11px] theme-muted truncate">
                        {m.birthday} · {m.role}
                      </p>
                      {isAdmin && !m.photoLink && (
                        <button
                          type="button"
                          onClick={() => setPhotoTarget({ member: m, url: '' })}
                          className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border border-dashed theme-border hover:bg-black/5 cursor-pointer"
                        >
                          <Camera className="w-2.5 h-2.5" /> + Foto
                        </button>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 tabular-nums ${
                      m.daysLeft === 0
                        ? 'btn-accent'
                        : m.daysLeft <= 14
                        ? 'btn-secondary'
                        : 'bg-black/8'
                    }`}
                  >
                    {m.daysLeft === 0 ? 'Hari Ini!' : `${m.daysLeft} hari`}
                  </span>
                </div>

                {isAdmin && calendarToken && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/[0.03] text-[11px]">
                    {calEvent ? (
                      <>
                        <span className="font-semibold text-emerald-700 flex items-center gap-1 min-w-0 truncate">
                          <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" /> Di Google Calendar
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {calEvent.htmlLink && (
                            <a
                              href={safeUrl(calEvent.htmlLink)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-0.5 rounded-md border theme-border hover:bg-black/5 font-semibold"
                              title="Buka di Google Calendar"
                            >
                              Buka
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={calBusy}
                            onClick={() => setConfirmAction({ kind: 'single-sync', member: m })}
                            className="px-2 py-0.5 rounded-md border theme-border hover:bg-black/5 font-semibold cursor-pointer"
                            title="Perbarui jadwal reminder"
                          >
                            Update
                          </button>
                          <button
                            type="button"
                            disabled={calBusy}
                            onClick={() =>
                              setConfirmAction({
                                kind: 'single-delete',
                                member: m,
                                eventId: calEvent.id,
                              })
                            }
                            className="p-1 rounded-md text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                            title="Hapus reminder dari Google Calendar"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="theme-muted flex items-center gap-1">
                          <BellRing className="w-3.5 h-3.5 shrink-0" /> Belum di kalender
                        </span>
                        <button
                          type="button"
                          disabled={calBusy}
                          onClick={() => setConfirmAction({ kind: 'single-sync', member: m })}
                          className="px-2.5 py-0.5 rounded-md btn-secondary font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <CalendarPlus className="w-3 h-3" /> Pasang
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Birthday Wishwall Link Strip */}
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-fuchsia-500/20 bg-fuchsia-500/[0.06] text-[11px]">
                  {m.wishwallUrl ? (
                    <>
                      <a
                        href={safeUrl(m.wishwallUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-fuchsia-800 hover:underline flex items-center gap-1.5 min-w-0 truncate"
                      >
                        <MessageSquareHeart className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Buka Wishwall</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(m.wishwallUrl || '');
                            onToast(
                              ok ? `Link Wishwall ${m.name} disalin!` : 'Gagal menyalin tautan.',
                              ok ? 'success' : 'error'
                            );
                          }}
                          className="px-2 py-0.5 rounded-md border theme-border bg-white/50 hover:bg-white/80 font-semibold cursor-pointer inline-flex items-center gap-1"
                          title="Salin link Wishwall"
                        >
                          <Copy className="w-3 h-3" /> Salin
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              setWishwallTarget({ member: m, url: m.wishwallUrl || '' })
                            }
                            className="p-1 rounded-md border theme-border bg-white/50 hover:bg-white/80 cursor-pointer"
                            title="Edit link Wishwall"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="theme-muted flex items-center gap-1.5 min-w-0 truncate">
                        <MessageSquareHeart className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        <span className="truncate">Wishwall belum diisi</span>
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setWishwallTarget({ member: m, url: '' })}
                          className="px-2 py-0.5 rounded-md btn-secondary font-bold cursor-pointer shrink-0"
                        >
                          + Link
                        </button>
                      )}
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t theme-border">
                  {isAdmin ? (
                    <select
                      value={m.bProcess}
                      onChange={(e) => onSaveMember({ ...m, bProcess: e.target.value }, false)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border theme-border bg-transparent cursor-pointer`}
                    >
                      <option value="Belum">Belum</option>
                      <option value="Desain">Desain</option>
                      <option value="Terposting">Terposting</option>
                      <option value="Selesai">Selesai</option>
                    </select>
                  ) : (
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${statusColor(m.bProcess)}`}>
                      {m.bProcess || 'Belum'}
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    {igHandle && (
                      <a
                        href={`https://instagram.com/${igHandle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg border theme-border hover:bg-black/5"
                        title="Instagram"
                      >
                        <Instagram className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {m.photoLink && !m.photoLink.startsWith('data:image/') && (
                      <a
                        href={safeUrl(m.photoLink)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 text-[11px] font-semibold flex items-center gap-1"
                        title="Buka link sumber foto"
                      >
                        Foto <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setPhotoTarget({ member: m, url: m.photoLink || '' })}
                        className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                        title="Tambah / ganti foto ulang tahun"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(m);
                          setModalKey((k) => k + 1);
                        }}
                        className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                        title="Edit data ulang tahun"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <MemberFormModal
          key={modalKey}
          open={!!editing}
          editing={editing}
          defaultNo={editing.no}
          state={state}
          driveToken={calendarToken}
          onConnectDrive={onConnectCalendar}
          onDriveTokenExpired={onCalendarTokenExpired}
          onToast={onToast}
          onClose={() => setEditing(null)}
          onSave={onSaveMember}
        />
      )}

      {photoTarget && (
        <TcModal
          open={!!photoTarget}
          title={`Foto Ulang Tahun · ${photoTarget.member.name}`}
          onClose={() => setPhotoTarget(null)}
          maxWidth="max-w-md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setPhotoTarget(null)}
                className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveMember(
                    { ...photoTarget.member, photoLink: photoTarget.url.trim() },
                    false
                  );
                  setPhotoTarget(null);
                }}
                className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
              >
                Simpan Foto
              </button>
            </>
          }
        >
          <div className="space-y-3 text-xs">
            <p className="theme-muted leading-relaxed">
              Unggah foto langsung dari perangkat (dikompresi otomatis) atau simpan ke Google Drive agar kapasitas database tetap lega.
            </p>
            <MemberPhotoPicker
              label="Foto Anggota"
              value={photoTarget.url}
              onChange={(url) => setPhotoTarget({ ...photoTarget, url })}
              state={state}
              driveToken={calendarToken}
              onConnectDrive={onConnectCalendar}
              onDriveTokenExpired={onCalendarTokenExpired}
              onToast={onToast}
              maxDim={320}
              maxBytes={22000}
            />
          </div>
        </TcModal>
      )}

      <ProkerImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

      {wishwallTarget && (
        <TcModal
          open={!!wishwallTarget}
          title={`Link Birthday Wishwall · ${wishwallTarget.member.name}`}
          onClose={() => setWishwallTarget(null)}
          maxWidth="max-w-md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setWishwallTarget(null)}
                className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                form="wishwall-link-form"
                className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
              >
                Simpan Link
              </button>
            </>
          }
        >
          <form
            id="wishwall-link-form"
            onSubmit={(e) => {
              e.preventDefault();
              onSaveMember(
                { ...wishwallTarget.member, wishwallUrl: wishwallTarget.url.trim() },
                false
              );
              setWishwallTarget(null);
            }}
            className="space-y-3 text-xs"
          >
            <p className="theme-muted leading-relaxed">
              Masukkan tautan papan ucapan ulang tahun (seperti Padlet, Kudoboard, Canva, atau Google Form/Docs) agar mudah dibuka dan dibagikan ke grup.
            </p>
            <label className="block space-y-1">
              <span className="font-semibold">URL Birthday Wishwall</span>
              <input
                type="url"
                value={wishwallTarget.url}
                onChange={(e) =>
                  setWishwallTarget({ ...wishwallTarget, url: e.target.value })
                }
                placeholder="https://padlet.com/..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </form>
        </TcModal>
      )}

      {confirmDialogProps && (
        <TcConfirmDialog
          open={!!confirmAction}
          title={confirmDialogProps.title}
          message={confirmDialogProps.message}
          confirmLabel={confirmDialogProps.confirmLabel}
          danger={confirmDialogProps.danger}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => void executeConfirmedCalendarAction()}
        />
      )}
    </div>
  );
}

export function KalenderView({
  state,
  isAdmin,
  onOpenDeptCalendar,
  onSelectSemester,
  onAddSemester,
  onSaveEvent,
  onDeleteEvent,
  onSaveReplacement,
  onDeleteReplacement,
  onSaveGraduation,
  onDeleteGraduation,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onOpenDeptCalendar?: () => void;
  onSelectSemester: (id: string) => void;
  onAddSemester: (sem: TcCalendarSemester) => void;
  onSaveEvent: (semId: string, ev: TcCalendarEvent, isNew: boolean) => void;
  onDeleteEvent: (semId: string, evId: string) => void;
  onSaveReplacement: (semId: string, rp: TcCalendarReplacement, isNew: boolean) => void;
  onDeleteReplacement: (semId: string, rpId: string) => void;
  onSaveGraduation: (semId: string, gr: TcCalendarGraduation, isNew: boolean) => void;
  onDeleteGraduation: (semId: string, grId: string) => void;
}) {
  const active = state.calendars.find((c) => c.id === state.activeSemesterId) || state.calendars[0];
  const [query, setQuery] = useState('');
  const [semModal, setSemModal] = useState(false);
  const [semName, setSemName] = useState('');

  const [evModal, setEvModal] = useState(false);
  const [evEditing, setEvEditing] = useState<TcCalendarEvent | null>(null);
  const [evForm, setEvForm] = useState<TcCalendarEvent>({ id: '', category: 'Perkuliahan', title: '', date: '' });

  const [rpModal, setRpModal] = useState(false);
  const [rpForm, setRpForm] = useState<TcCalendarReplacement>({ id: '', holiday: '', substitute: '' });

  const [grModal, setGrModal] = useState(false);
  const [grForm, setGrForm] = useState<TcCalendarGraduation>({ id: '', stage: '', date: '' });

  const events = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (active?.events || []).filter((e) =>
      !q ? true : `${e.title} ${e.category} ${e.date}`.toLowerCase().includes(q)
    );
  }, [active, query]);

  if (!active) return null;

  return (
    <div className="space-y-4 animate-in">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {state.calendars.map((sem) => (
            <button
              key={sem.id}
              type="button"
              onClick={() => onSelectSemester(sem.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                sem.id === active.id ? 'btn-primary' : 'border theme-border hover:bg-black/5'
              }`}
            >
              {sem.name}
            </button>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSemModal(true)}
              className="px-3 py-1.5 rounded-xl border border-dashed theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Semester
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {onOpenDeptCalendar && (
            <button
              type="button"
              onClick={onOpenDeptCalendar}
              className="px-3 py-1.5 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <CalendarIcon className="w-3.5 h-3.5" /> Kalender Departemen
            </button>
          )}
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari jadwal UTS, KRS, UAS..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border theme-border bg-transparent text-xs"
            />
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Main Events */}
        <div className="lg:col-span-2 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm sm:text-base">Agenda · {active.name}</h3>
              <p className="text-xs theme-muted">{events.length} agenda tercatat</p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEvEditing(null);
                  setEvForm({ id: uid('ev'), category: 'Perkuliahan', title: '', date: '' });
                  setEvModal(true);
                }}
                className="px-3 py-1.5 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Agenda
              </button>
            )}
          </div>
          <div className="space-y-2">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-3.5 rounded-2xl border theme-border bg-black/[0.02]"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--c-secondary)]/16 text-[var(--c-secondary)] inline-block mb-1">
                    {ev.category}
                  </span>
                  <p className="font-bold text-xs sm:text-sm">{ev.title}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  <span className="text-xs font-mono font-semibold text-right">{ev.date}</span>
                  {isAdmin && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEvEditing(ev);
                          setEvForm({ ...ev });
                          setEvModal(true);
                        }}
                        className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(active.id, ev.id)}
                        className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Sidebar: Kuliah Pengganti & Wisuda */}
        <div className="space-y-4">
          <div className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Kuliah Pengganti</h3>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setRpForm({ id: uid('rp'), holiday: '', substitute: '' });
                    setRpModal(true);
                  }}
                  className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="space-y-2 text-xs">
              {active.replacements.length === 0 ? (
                <p className="theme-muted">Belum ada jadwal pengganti.</p>
              ) : (
                active.replacements.map((rp) => (
                  <div key={rp.id} className="p-3 rounded-xl border theme-border bg-black/[0.02] flex items-center justify-between gap-2">
                    <div>
                      <p className="theme-muted text-[11px] line-through">{rp.holiday}</p>
                      <p className="font-bold mt-0.5">{rp.substitute}</p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteReplacement(active.id, rp.id)}
                        className="p-1 rounded-lg text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Jadwal Wisuda</h3>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setGrForm({ id: uid('gr'), stage: '', date: '' });
                    setGrModal(true);
                  }}
                  className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="space-y-2 text-xs">
              {active.graduations.length === 0 ? (
                <p className="theme-muted">Belum ada jadwal wisuda.</p>
              ) : (
                active.graduations.map((gr) => (
                  <div key={gr.id} className="p-3 rounded-xl border theme-border bg-black/[0.02] flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">{gr.stage}</p>
                      <p className="theme-muted text-[11px] font-mono">{gr.date}</p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteGraduation(active.id, gr.id)}
                        className="p-1 rounded-lg text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Semester Modal */}
      <TcModal
        open={semModal}
        title="Tambah Semester Baru"
        onClose={() => setSemModal(false)}
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => {
              if (!semName.trim()) return;
              onAddSemester({ id: uid('sem'), name: semName.trim(), isActive: false, events: [], replacements: [], graduations: [] });
              setSemName('');
              setSemModal(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan
          </button>
        }
      >
        <label className="block space-y-1 text-xs">
          <span className="font-semibold">Nama Semester</span>
          <input
            value={semName}
            onChange={(e) => setSemName(e.target.value)}
            placeholder="Contoh: Genap 2026/2027"
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
      </TcModal>

      {/* Event Modal */}
      <TcModal
        open={evModal}
        title={evEditing ? 'Edit Agenda Kalender' : 'Tambah Agenda Kalender'}
        onClose={() => setEvModal(false)}
        maxWidth="max-w-md"
        footer={
          <button
            type="button"
            onClick={() => {
              if (!evForm.title.trim()) return;
              onSaveEvent(active.id, evForm, !evEditing);
              setEvModal(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan Agenda
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Kategori</span>
            <input
              value={evForm.category}
              onChange={(e) => setEvForm({ ...evForm, category: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Nama Kegiatan</span>
            <input
              value={evForm.title}
              onChange={(e) => setEvForm({ ...evForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Tanggal / Rentang Waktu</span>
            <input
              value={evForm.date}
              onChange={(e) => setEvForm({ ...evForm, date: e.target.value })}
              placeholder="Contoh: 10 – 15 Mei 2027"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </div>
      </TcModal>

      {/* Replacement Modal */}
      <TcModal
        open={rpModal}
        title="Tambah Kuliah Pengganti"
        onClose={() => setRpModal(false)}
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => {
              if (!rpForm.holiday.trim() || !rpForm.substitute.trim()) return;
              onSaveReplacement(active.id, rpForm, true);
              setRpModal(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Hari Libur</span>
            <input
              value={rpForm.holiday}
              onChange={(e) => setRpForm({ ...rpForm, holiday: e.target.value })}
              placeholder="Senin, 17 Agustus 2026"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Tanggal Pengganti</span>
            <input
              value={rpForm.substitute}
              onChange={(e) => setRpForm({ ...rpForm, substitute: e.target.value })}
              placeholder="Senin, 5 Oktober 2026"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </div>
      </TcModal>

      {/* Graduation Modal */}
      <TcModal
        open={grModal}
        title="Tambah Jadwal Wisuda"
        onClose={() => setGrModal(false)}
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => {
              if (!grForm.stage.trim() || !grForm.date.trim()) return;
              onSaveGraduation(active.id, grForm, true);
              setGrModal(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Tahap Wisuda</span>
            <input
              value={grForm.stage}
              onChange={(e) => setGrForm({ ...grForm, stage: e.target.value })}
              placeholder="Tahap I Sekolah Vokasi (SV)"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Tanggal</span>
            <input
              value={grForm.date}
              onChange={(e) => setGrForm({ ...grForm, date: e.target.value })}
              placeholder="13 – 14 Oktober 2026"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </div>
      </TcModal>
    </div>
  );
}
