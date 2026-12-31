import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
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
  MessageCircle,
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
import { safeImageSrc, toDirectImageUrl } from '../../lib/googleDrive';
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
import { buildStnkWaUrl, normalizeIgUrl } from './TcStnkView';
import { copyToClipboard, TcConfirmDialog, TcModal } from './TcUi';

type ToastFn = (msg: string, type?: TcToast['type']) => void;

const DEFAULT_SECTION_ORDER = ['hero', 'shortcuts', 'prokers', 'stats', 'slideshow', 'progress', 'lower'];
const DEFAULT_SUB_ORDERS: Record<string, string[]> = {
  kpi: ['proker', 'members', 'letters', 'calendar'],
  progress: ['proker', 'attendance', 'birthday', 'upcoming-bday'],
  shortcuts: ['kalender-dept', 'guidejob', 'panitia', 'stnk', 'arsip', 'notulensi'],
  lower: ['stnk', 'resources', 'quick-search'],
};

const SECTION_LABELS: Record<string, string> = {
  hero: 'Hero & Pengumuman',
  shortcuts: 'Akses Cepat Departemen',
  prokers: 'Sorotan Program Kerja',
  stats: 'Pita Statistik Utama',
  slideshow: 'Banner Slideshow',
  progress: 'Progres & Agenda',
  lower: 'STNK, Panduan & Cari Cepat',
};

function ProkerShowcaseThumb({ proker, index }: { proker: TcProker; index: number }) {
  const [failed, setFailed] = useState(false);
  const rawImg = proker.imageUrl || proker.images?.[0]?.url || '';
  const direct = rawImg ? safeImageSrc(toDirectImageUrl(rawImg)) : '';
  const showImg = Boolean(direct && !failed);
  const badgeText =
    (proker.status || '').toLowerCase().includes('selesai') ||
    (proker.status || '').toLowerCase().includes('terlaksana')
      ? 'SELESAI'
      : proker.category === 'Triwulan'
      ? 'TRIWULAN'
      : 'RUTIN';

  return (
    <div
      className="relative h-36 w-full overflow-hidden border-b-2 border-[var(--c-border)]"
      style={{
        backgroundColor: index % 2 === 0 ? 'var(--c-hero-bg)' : 'var(--c-nav-bg)',
      }}
    >
      {showImg ? (
        <img
          src={direct}
          alt={proker.fullName || proker.name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center relative">
          <div
            className={`w-11 h-11 rounded-lg flex items-center justify-center mb-2 ${
              index % 2 === 0
                ? 'bg-[var(--c-primary)] text-[var(--c-primary-ink)] border border-black/20'
                : 'bg-[var(--c-secondary)] text-[var(--c-secondary-ink)] border border-white/25'
            }`}
          >
            <Briefcase className="w-5 h-5" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white truncate max-w-full">
            {proker.quarter || proker.date || proker.category}
          </p>
        </div>
      )}
      <span
        className={`absolute top-2.5 left-2.5 text-[10px] font-extrabold uppercase tracking-[0.06em] px-2.5 py-0.5 rounded border ${
          badgeText === 'SELESAI'
            ? 'bg-[var(--c-primary)] text-[var(--c-primary-ink)] border-black/20'
            : badgeText === 'TRIWULAN'
            ? 'bg-[var(--c-secondary)] text-[var(--c-secondary-ink)] border-black/20'
            : 'bg-[var(--c-green)] text-[var(--c-green-ink)] border-black/20'
        }`}
      >
        {badgeText}
      </span>
    </div>
  );
}

export function DashboardView({
  state,
  isAdmin,
  onNavigate,
  onOpenSiteSettings,
  onOpenSlideManager,
  onOpenSearch,
  onSaveDashboardLayout,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onNavigate: (id: string) => void;
  onOpenSiteSettings: (tab?: 'identity' | 'home') => void;
  onOpenSlideManager: () => void;
  onOpenSearch?: () => void;
  onSaveDashboardLayout?: (order: string[], subOrders: Record<string, string[]>) => void;
  onToast: ToastFn;
}) {
  const [arrangeModeRaw, setArrangeModeRaw] = useState(false);
  const [prokerFilter, setProkerFilter] = useState<'all' | 'Triwulan' | 'Bulanan' | 'selesai'>('all');
  const canArrange = isAdmin && Boolean(onSaveDashboardLayout);
  const arrangeMode = canArrange && arrangeModeRaw;

  const sectionOrder = useMemo(
    () => reconcileOrder(DEFAULT_SECTION_ORDER, state.site.dashboardOrder),
    [state.site.dashboardOrder]
  );

  const getSubOrder = (group: keyof typeof DEFAULT_SUB_ORDERS) =>
    reconcileOrder(DEFAULT_SUB_ORDERS[group], state.site.dashboardSubOrders?.[group]);

  const commitLayout = (nextOrder: string[], nextSubOrders: Record<string, string[]>) => {
    if (!canArrange || !onSaveDashboardLayout) return;
    onSaveDashboardLayout(nextOrder, nextSubOrders);
  };

  const currentSubOrdersMap = (): Record<string, string[]> => ({
    kpi: getSubOrder('kpi'),
    progress: getSubOrder('progress'),
    shortcuts: getSubOrder('shortcuts'),
    lower: getSubOrder('lower'),
  });

  const handleReorderSection = (fromId: string, toId: string) => {
    if (!canArrange) return;
    const fromIdx = sectionOrder.indexOf(fromId);
    const toIdx = sectionOrder.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    commitLayout(moveArrayItem(sectionOrder, fromIdx, toIdx), currentSubOrdersMap());
  };

  const handleMoveSection = (id: string, dir: -1 | 1) => {
    if (!canArrange) return;
    const idx = sectionOrder.indexOf(id);
    if (idx < 0) return;
    commitLayout(moveArrayItem(sectionOrder, idx, idx + dir), currentSubOrdersMap());
  };

  const handleReorderSub = (group: keyof typeof DEFAULT_SUB_ORDERS, fromId: string, toId: string) => {
    if (!canArrange) return;
    const current = getSubOrder(group);
    const fromIdx = current.indexOf(fromId);
    const toIdx = current.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    commitLayout(sectionOrder, { ...currentSubOrdersMap(), [group]: moveArrayItem(current, fromIdx, toIdx) });
  };

  const handleMoveSub = (group: keyof typeof DEFAULT_SUB_ORDERS, id: string, dir: -1 | 1) => {
    if (!canArrange) return;
    const current = getSubOrder(group);
    const idx = current.indexOf(id);
    if (idx < 0) return;
    commitLayout(sectionOrder, { ...currentSubOrdersMap(), [group]: moveArrayItem(current, idx, idx + dir) });
  };

  const handleResetLayout = () => {
    if (!canArrange || !onSaveDashboardLayout) return;
    onSaveDashboardLayout(DEFAULT_SECTION_ORDER, {});
    onToast('Urutan kotak dashboard dikembalikan ke default.', 'info');
  };

  const isCustomLayout = useMemo(() => {
    const orderChanged = sectionOrder.some((id, idx) => id !== DEFAULT_SECTION_ORDER[idx]);
    if (orderChanged) return true;
    const keys = Object.keys(DEFAULT_SUB_ORDERS) as Array<keyof typeof DEFAULT_SUB_ORDERS>;
    return keys.some((k) => {
      const cur = reconcileOrder(DEFAULT_SUB_ORDERS[k], state.site.dashboardSubOrders?.[k]);
      return cur.some((id, idx) => id !== DEFAULT_SUB_ORDERS[k][idx]);
    });
  }, [sectionOrder, state.site.dashboardSubOrders]);

  const sectionDrag = useDragReorder(handleReorderSection);
  const kpiDrag = useDragReorder((a, b) => handleReorderSub('kpi', a, b));
  const progressDrag = useDragReorder((a, b) => handleReorderSub('progress', a, b));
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
      .slice(0, 3);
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

  const filteredProkers = useMemo(() => {
    const list = state.prokers.filter((p) => {
      if (prokerFilter === 'all') return true;
      if (prokerFilter === 'selesai') {
        const s = (p.status || '').toLowerCase();
        return s.includes('selesai') || s.includes('terlaksana') || s.includes('done');
      }
      return p.category === prokerFilter;
    });
    return list.slice(0, 4);
  }, [state.prokers, prokerFilter]);

  const kpiItems: Record<
    string,
    { label: string; value: number; suffix?: string; icon: React.ReactNode; view: string }
  > = {
    proker: {
      label: 'Program Kerja',
      value: state.prokers.length,
      icon: <Briefcase className="w-6 h-6" />,
      view: 'proker',
    },
    members: {
      label: 'Total Anggota',
      value: state.members.length,
      suffix: '+',
      icon: <Users className="w-6 h-6" />,
      view: 'pengurus',
    },
    letters: {
      label: 'Surat Tercatat',
      value: state.letters.length,
      icon: <Mail className="w-6 h-6" />,
      view: 'surat',
    },
    calendar: {
      label: 'Agenda Akademik',
      value: activeSemester ? activeSemester.events.length : 0,
      icon: <CalendarIcon className="w-6 h-6" />,
      view: 'kalender',
    },
  };

  const shortcutItems: Record<
    string,
    { id: string; label: string; desc: string; icon: React.ReactNode }
  > = {
    'kalender-dept': {
      id: 'kalender-dept',
      label: 'Kalender Dept',
      desc: 'Timeline kegiatan departemen & rapat',
      icon: <CalendarIcon className="w-6 h-6" />,
    },
    guidejob: {
      id: 'guidejob',
      label: 'Guide Job',
      desc: 'Panduan tugas BPH, Kadiv & Staff',
      icon: <Star className="w-6 h-6" />,
    },
    panitia: {
      id: 'panitia',
      label: 'Struktur Panitia',
      desc: 'Susunan divisi & kontak WhatsApp',
      icon: <Network className="w-6 h-6" />,
    },
    stnk: {
      id: 'stnk',
      label: 'Pemenang STNK',
      desc: 'Apresiasi pengurus terbaik bulanan',
      icon: <Trophy className="w-6 h-6" />,
    },
    arsip: {
      id: 'arsip',
      label: 'Arsip Periode',
      desc: 'Dokumen historis lintas tahun',
      icon: <Archive className="w-6 h-6" />,
    },
    notulensi: {
      id: 'notulensi',
      label: 'Notulensi Rapat',
      desc: 'Ringkasan hasil & tautan RADEPT',
      icon: <FileText className="w-6 h-6" />,
    },
  };

  const kpiOrder = getSubOrder('kpi');
  const progressOrder = getSubOrder('progress');
  const shortcutOrder = getSubOrder('shortcuts');
  const lowerOrder = getSubOrder('lower');

  const cardDragStyle = (isDragged: boolean, isOver: boolean) =>
    `${arrangeMode ? 'ring-1 ring-dashed ring-[var(--c-secondary)]/55' : ''} ${
      isDragged ? 'opacity-50 scale-[0.99]' : ''
    } ${isOver ? 'ring-2 ring-[var(--c-secondary)] shadow-lg' : ''} transition-all`;

  const ht = state.site.homeTexts || {};
  const formatHomeText = (tpl: string | undefined, fallback: string) => {
    const base = (tpl || '').trim() || fallback;
    return base
      .replace(/\{periode\}/gi, state.site.periodeBadge || '')
      .replace(/\{jumlah\}/gi, String(state.members.length));
  };
  const ctaTitleRaw = formatHomeText(ht.ctaCardTitle, 'Siap Kelola Periode {periode}?');
  const ctaMatch = ctaTitleRaw.match(/^(.*?)(\bPeriode\s+.+)$/i);
  const ctaTitleLead = ctaMatch ? ctaMatch[1] : ctaTitleRaw;
  const ctaTitleAccent = ctaMatch ? ctaMatch[2] : '';

  const renderSection = (sectionId: string) => {
    switch (sectionId) {
      case 'hero': {
        const titleWords = (state.site.heroTitle || '').trim().split(/\s+/).filter(Boolean);
        const accentCount = titleWords.length >= 4 ? 2 : titleWords.length >= 2 ? 1 : 0;
        const heroTitleLead =
          accentCount > 0 ? titleWords.slice(0, -accentCount).join(' ') : state.site.heroTitle;
        const heroTitleAccent = accentCount > 0 ? titleWords.slice(-accentCount).join(' ') : '';

        return (
          <div>
            {/* Solid Dynamic Hero Band (No Hero Image, Editable by Admin) */}
            <section className="futura-hero-band relative">
              <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-12 sm:pb-18">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  {/* Left Editorial Column */}
                  <div className="lg:col-span-7 space-y-5 relative z-10">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] px-3 py-1 rounded border border-white/25 bg-[var(--c-green)] text-[var(--c-green-ink)] break-words">
                        <Star className="w-3.5 h-3.5 fill-[var(--c-primary)] text-[var(--c-primary)] shrink-0" />
                        {state.site.heroBadge}
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onOpenSiteSettings('identity')}
                          className="text-[11px] font-semibold px-3 py-1 rounded border border-white/30 bg-white/15 hover:bg-white/25 text-[var(--c-hero-ink)] cursor-pointer flex items-center gap-1 transition"
                        >
                          <Pencil className="w-3 h-3" /> Edit Sambutan
                        </button>
                      )}
                    </div>

                    <h2 className="text-3xl sm:text-[40px] lg:text-[46px] font-extrabold tracking-[-0.025em] leading-[1.1] text-[var(--c-hero-ink)] break-words">
                      {heroTitleLead}
                      {heroTitleAccent && (
                        <>
                          {' '}
                          <span className="text-[var(--c-primary)]">{heroTitleAccent}</span>
                        </>
                      )}
                    </h2>

                    <p className="text-sm sm:text-[15px] text-[var(--c-hero-ink)]/85 leading-[1.7] max-w-xl whitespace-pre-wrap break-words">
                      {state.site.heroDesc}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => onNavigate('proker')}
                        className="px-5 py-2.5 rounded-lg btn-primary text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer"
                      >
                        {formatHomeText(ht.heroCtaPrimaryLabel, 'Lihat Program Kerja')}{' '}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('pengurus')}
                        className="px-5 py-2.5 rounded-lg border border-white/30 bg-[var(--c-green)] hover:brightness-95 text-[var(--c-green-ink)] text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer transition"
                      >
                        {formatHomeText(ht.heroCtaSecondaryLabel, 'Database Pengurus')}{' '}
                        <ArrowRight className="w-4 h-4 text-[var(--c-primary)]" />
                      </button>
                    </div>

                    {/* Social Proof Avatar Row */}
                    <div className="flex items-center gap-3.5 pt-2">
                      <div className="flex -space-x-2.5">
                        {state.members.slice(0, 4).map((m) => (
                          <div
                            key={m.id}
                            className="rounded-full ring-2 ring-[var(--c-hero-bg)] overflow-hidden"
                          >
                            <MemberAvatar
                              name={m.name}
                              photoUrl={m.photoLink}
                              sizeClass="w-8 h-8"
                              textClass="text-[10px]"
                              roundedClass="rounded-full"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="text-xs leading-snug">
                        <p className="font-bold text-[var(--c-primary)] flex items-center gap-1 tabular-nums">
                          {formatHomeText(ht.heroSocialProofLabel, '{jumlah}+ Pengurus Aktif & SC')}
                        </p>
                        <p className="text-[var(--c-hero-ink)]/80">
                          {formatHomeText(ht.heroSocialProofSub, 'Arsip terpadu periode {periode}')}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right Summary Grid: 4 Solid White KPI Cards with Dynamic Top Stripes */}
                  <div className="lg:col-span-5 grid grid-cols-2 gap-3.5 relative z-10">
                    <button
                      type="button"
                      onClick={() => onNavigate('proker')}
                      className="glass-card glass-card-hover border-t-4 border-t-[var(--c-primary)] p-4 sm:p-5 text-left flex flex-col gap-3 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg icon-tile-yellow flex items-center justify-center shrink-0">
                        <Trophy className="w-5 h-5" />
                      </div>
                      <div className="leading-tight">
                        <p className="text-xl sm:text-2xl font-extrabold text-[var(--c-text)] tabular-nums">
                          {prokerProgress.done}/{prokerProgress.total}
                        </p>
                        <p className="text-[11px] font-semibold theme-muted mt-1">
                          Proker Terlaksana
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('pengurus')}
                      className="glass-card glass-card-hover border-t-4 border-t-[var(--c-secondary)] p-4 sm:p-5 text-left flex flex-col gap-3 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg icon-tile-lavender flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="leading-tight">
                        <p className="text-xl sm:text-2xl font-extrabold text-[var(--c-secondary)] tabular-nums">
                          {state.members.length}+
                        </p>
                        <p className="text-[11px] font-semibold theme-muted mt-1">
                          Total Anggota
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('absensi')}
                      className="glass-card glass-card-hover border-t-4 border-t-[var(--c-green)] p-4 sm:p-5 text-left flex flex-col gap-3 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg icon-tile-sage flex items-center justify-center shrink-0">
                        <ClipboardCheck className="w-5 h-5" />
                      </div>
                      <div className="leading-tight">
                        <p className="text-xl sm:text-2xl font-extrabold text-[var(--c-green)] tabular-nums">
                          {attendanceProgress.pct !== null ? `${attendanceProgress.pct}%` : '—'}
                        </p>
                        <p className="text-[11px] font-semibold theme-muted mt-1">
                          Kehadiran RADEPT
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('surat')}
                      className="glass-card glass-card-hover border-t-4 border-t-[var(--c-secondary)] p-4 sm:p-5 text-left flex flex-col gap-3 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg icon-tile-lavender flex items-center justify-center shrink-0">
                        <Mail className="w-5 h-5" />
                      </div>
                      <div className="leading-tight">
                        <p className="text-xl sm:text-2xl font-extrabold text-[var(--c-secondary)] tabular-nums">
                          {state.letters.length}
                        </p>
                        <p className="text-[11px] font-semibold theme-muted mt-1">
                          Surat Tercatat
                        </p>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Solid Crisp Overlap Strip — Announcement (Full Text Visible) */}
            <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 -mt-7 relative z-20">
              <div className="glass-card px-5 sm:px-6 py-4 border-l-[5px] border-l-[var(--c-primary)] border-[var(--c-border-strong)]">
                {state.site.announcement?.trim() ? (
                  <div className="flex items-start sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      <span className="w-9 h-9 rounded-lg futura-circle-primary flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[var(--c-secondary)]">
                          {formatHomeText(ht.announcementTitle, 'Pengumuman Departemen')}
                        </p>
                        <p className="text-xs sm:text-[13.5px] font-semibold text-[var(--c-text)] whitespace-pre-wrap break-words leading-relaxed">
                          {state.site.announcement}
                        </p>
                      </div>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onOpenSiteSettings('identity')}
                        className="text-[11px] font-bold px-3 py-1.5 rounded-lg border border-[var(--c-border-strong)] bg-black/[0.03] hover:bg-black/[0.08] text-[var(--c-text)] shrink-0 cursor-pointer flex items-center gap-1 transition"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
                    {['Program Kerja', 'Kalender Dept', 'Kalender Akademik', 'Struktur Panitia', 'Letter Tracker', 'Fams Birthday'].map((label) => (
                      <p key={label} className="text-xs font-extrabold tracking-tight text-[var(--c-text)]">
                        {label}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      }

      case 'shortcuts':
        return (
          <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex items-center justify-center gap-4">
              <span className="hidden sm:block flex-1 max-w-28 futura-section-rule" />
              <div className="text-center">
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--c-text)]">
                  {formatHomeText(ht.shortcutsSectionTitle, 'Akses Cepat Departemen')}
                </h3>
                {arrangeMode && (
                  <p className="text-[11px] theme-muted mt-0.5">
                    Geser kotak untuk mengatur ulang urutan
                  </p>
                )}
              </div>
              <span className="hidden sm:block flex-1 max-w-28 futura-section-rule" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {shortcutOrder.map((id, idx) => {
                const tile = shortcutItems[id];
                if (!tile) return null;
                return (
                  <div
                    key={id}
                    {...shortcutDrag.getDragProps(id, arrangeMode)}
                    className={`flex flex-col gap-1.5 rounded-2xl ${cardDragStyle(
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
                      className={`group glass-card glass-card-hover p-5 flex flex-col items-center text-center gap-3 w-full flex-1 bg-white ${
                        arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                      }`}
                    >
                      <div
                        className={`w-14 h-14 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
                          idx % 2 === 0 ? 'futura-circle-secondary' : 'futura-circle-primary'
                        }`}
                      >
                        {tile.icon}
                      </div>
                      <div className="space-y-1">
                        <p className="text-[13px] font-extrabold leading-tight text-[var(--c-text)]">
                          {tile.label}
                        </p>
                        <p className="text-[11px] theme-muted leading-snug">
                          {tile.desc}
                        </p>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );

      case 'prokers':
        return (
          <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  {formatHomeText(ht.prokersSectionTitle, 'Program Kerja')}
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: 'all', label: 'Semua' },
                    { key: 'Triwulan', label: 'Triwulan' },
                    { key: 'Bulanan', label: 'Rutin' },
                    { key: 'selesai', label: 'Selesai' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setProkerFilter(tab.key as typeof prokerFilter)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap border ${
                        prokerFilter === tab.key
                          ? 'bg-[var(--c-green)] text-[var(--c-primary)] border-black/20'
                          : 'bg-[var(--c-surface-hex)] border-[var(--c-border-strong)] text-[var(--c-text)] hover:border-[var(--c-secondary)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('proker')}
                className="text-xs font-extrabold text-[#162311] hover:text-[#6E4BD6] flex items-center gap-1 cursor-pointer whitespace-nowrap transition"
              >
                Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {filteredProkers.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredProkers.map((p, idx) => (
                  <div
                    key={p.id}
                    className="group glass-card glass-card-hover overflow-hidden flex flex-col justify-between bg-white"
                  >
                    <div>
                      <ProkerShowcaseThumb proker={p} index={idx} />
                      <div className="p-4 space-y-2">
                        <h4 className="font-extrabold text-sm leading-snug text-[#162311] line-clamp-2 min-h-[2.5rem]">
                          {p.fullName || p.name}
                        </h4>
                        <div className="flex items-center justify-between gap-2 text-[11px] theme-muted">
                          <span className="truncate font-semibold">
                            {p.date || p.quarter || p.category}
                          </span>
                          {p.evaluation?.score ? (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-700 shrink-0 tabular-nums">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                              {p.evaluation.score}/5
                            </span>
                          ) : (
                            <span className="shrink-0 font-semibold text-[#6E4BD6]">
                              {p.status || 'Terjadwal'}
                            </span>
                          )}
                        </div>
                        {p.pj && (
                          <p className="text-[11px] theme-muted truncate">
                            PJ: <span className="font-semibold text-[#162311]">{p.pj}</span>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="px-4 pb-4">
                      <button
                        type="button"
                        onClick={() => onNavigate('proker')}
                        className="w-full py-2.5 rounded-xl btn-primary text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Buka Proker <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="glass-card p-8 text-center space-y-2">
                <p className="font-bold text-sm">Belum ada program kerja pada kategori ini.</p>
                <button
                  type="button"
                  onClick={() => setProkerFilter('all')}
                  className="text-xs font-bold text-[#6E4BD6] hover:underline cursor-pointer"
                >
                  Tampilkan semua program kerja
                </button>
              </div>
            )}
          </section>
        );

      case 'stats':
        if (!state.site.showQuickStats) return null;
        return (
          <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="futura-dark-ribbon rounded-2xl px-6 sm:px-10 py-7">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 lg:divide-x lg:divide-white/20">
                {kpiOrder.map((id, idx) => {
                  const k = kpiItems[id];
                  if (!k) return null;
                  const tileClass =
                    idx % 3 === 0
                      ? 'bg-[var(--c-primary)] text-[var(--c-primary-ink)] border border-black/15'
                      : idx % 3 === 1
                      ? 'bg-[var(--c-secondary)] text-[var(--c-secondary-ink)] border border-white/25'
                      : 'bg-[var(--c-green)] text-[var(--c-green-ink)] border border-white/25';
                  return (
                    <div
                      key={id}
                      {...kpiDrag.getDragProps(id, arrangeMode)}
                      className={`flex flex-col gap-1.5 rounded-xl ${idx > 0 ? 'lg:pl-8' : ''} ${cardDragStyle(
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
                        className={`flex items-center gap-4 text-left group ${
                          arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                        }`}
                      >
                        <div
                          className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${tileClass}`}
                        >
                          {k.icon}
                        </div>
                        <div className="min-w-0">
                          <p className="text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight leading-none text-[var(--c-primary)]">
                            {k.value}
                            {k.suffix || ''}
                          </p>
                          <p className="text-xs font-semibold text-[var(--c-nav-ink)] mt-1.5 truncate">
                            {k.label}
                          </p>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'slideshow':
        return (
          <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
            <TcHeroSlideshow
              slides={state.site.heroSlides || []}
              isAdmin={isAdmin}
              onOpenManager={onOpenSlideManager}
              onNavigate={onNavigate}
            />
          </section>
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
                className={`glass-card glass-card-hover p-5 text-left flex flex-col justify-between gap-3 w-full h-full bg-white ${
                  arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                }`}
              >
                <div className="space-y-2.5 w-full">
                  <div className="w-10 h-10 rounded-xl icon-tile-lavender flex items-center justify-center">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.06em] theme-muted">
                    Progres &amp; Evaluasi
                  </p>
                  <p className="text-2xl font-extrabold tabular-nums text-[#162311]">
                    {prokerProgress.done}/{prokerProgress.total}
                    <span className="text-xs font-semibold theme-muted ml-1">selesai</span>
                  </p>
                </div>
                <div className="space-y-1.5 w-full">
                  <div className="h-2 rounded-full bg-black/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#A88AED] transition-all"
                      style={{ width: `${prokerProgress.pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-semibold theme-muted tabular-nums">
                    {prokerProgress.avgEval
                      ? `Rata-rata nilai ${prokerProgress.avgEval}/5`
                      : 'Belum ada penilaian'}
                  </p>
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
                className={`glass-card glass-card-hover p-5 text-left flex flex-col justify-between gap-3 w-full h-full bg-white ${
                  arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                }`}
              >
                <div className="space-y-2.5 w-full">
                  <div className="w-10 h-10 rounded-xl icon-tile-sage flex items-center justify-center">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.06em] theme-muted">
                    Kehadiran RADEPT
                  </p>
                  <p className="text-2xl font-extrabold tabular-nums text-[#162311]">
                    {attendanceProgress.pct !== null ? `${attendanceProgress.pct}%` : '—'}
                    <span className="text-xs font-semibold theme-muted ml-1">hadir</span>
                  </p>
                </div>
                <div className="space-y-1.5 w-full">
                  <div className="h-2 rounded-full bg-black/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#CBD83B] transition-all"
                      style={{ width: `${attendanceProgress.pct ?? 0}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-semibold theme-muted tabular-nums">
                    {attendanceProgress.meetings} rapat tercatat
                  </p>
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
                className={`glass-card glass-card-hover p-5 text-left flex flex-col justify-between gap-3 w-full h-full bg-white ${
                  arrangeMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                }`}
              >
                <div className="space-y-2.5 w-full">
                  <div className="w-10 h-10 rounded-xl icon-tile-lavender flex items-center justify-center">
                    <Cake className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.06em] theme-muted">
                    Birthday &amp; Wishwall
                  </p>
                  <p className="text-2xl font-extrabold tabular-nums text-[#162311]">
                    {birthdayProgress.posted}/{birthdayProgress.total}
                    <span className="text-xs font-semibold theme-muted ml-1">terucap</span>
                  </p>
                </div>
                <div className="space-y-1.5 w-full">
                  <div className="h-2 rounded-full bg-black/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#A88AED] transition-all"
                      style={{ width: `${birthdayProgress.pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-semibold theme-muted tabular-nums">
                    {birthdayProgress.wishwalls} wishwall · {birthdayProgress.withPhoto} foto
                  </p>
                </div>
              </button>
            ),
          },
          'upcoming-bday': {
            label: 'Ulang Tahun Terdekat',
            node: (
              <div className="glass-card p-5 flex flex-col justify-between h-full bg-white">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <p className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#162311]">
                      Ultah Terdekat
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('birthday')}
                      className="text-[11px] font-bold text-[#6E4BD6] hover:underline cursor-pointer"
                    >
                      Semua
                    </button>
                  </div>
                  <div className="divide-y divide-black/[0.06]">
                    {upcomingBirthdays.map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <MemberAvatar
                            name={m.name}
                            photoUrl={m.photoLink}
                            sizeClass="w-8 h-8"
                            textClass="text-[10px]"
                            roundedClass="rounded-lg"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-xs truncate">{m.name}</p>
                            <p className="text-[10px] theme-muted truncate">{m.birthday}</p>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold shrink-0 tabular-nums ${
                            m.daysLeft === 0
                              ? 'text-[#BA0001]'
                              : m.daysLeft <= 14
                              ? 'text-[#6E4BD6]'
                              : 'theme-muted'
                          }`}
                        >
                          {m.daysLeft === 0 ? 'Hari Ini!' : `${m.daysLeft}h`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ),
          },
        };

        return (
          <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex items-center justify-center gap-4">
              <span className="hidden sm:block flex-1 max-w-28 futura-section-rule" />
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--c-text)] text-center">
                {formatHomeText(ht.progressSectionTitle, 'Progres & Agenda Departemen')}
              </h3>
              <span className="hidden sm:block flex-1 max-w-28 futura-section-rule" />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
              <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

              {/* Solid Dynamic Accent CTA Card on the Right */}
              <div className="xl:col-span-3 futura-dark-card rounded-2xl p-6 flex flex-col justify-between gap-4 relative">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onOpenSiteSettings('home')}
                    title="Edit teks kartu ajakan"
                    className="self-end -mt-2 -mr-2 px-2.5 py-1 rounded-lg border border-white/25 bg-white/12 hover:bg-white/22 text-[10px] font-bold text-[var(--c-hero-ink)] flex items-center gap-1 cursor-pointer transition"
                  >
                    <Pencil className="w-2.5 h-2.5" /> Edit Teks
                  </button>
                )}
                <div className="space-y-2 text-center">
                  <h4 className="text-lg font-extrabold leading-snug text-[var(--c-hero-ink)]">
                    {ctaTitleLead}
                    {ctaTitleAccent && (
                      <span className="text-[var(--c-primary)]">{ctaTitleAccent}</span>
                    )}
                  </h4>
                  <p className="text-xs text-[var(--c-hero-ink)]/82 leading-relaxed whitespace-pre-wrap">
                    {formatHomeText(
                      ht.ctaCardDesc,
                      'Pantau timeline departemen, jadwal akademik IPB, dan dokumen penting dari satu dashboard.'
                    )}
                  </p>
                </div>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('kalender-dept')}
                    className="w-full py-2.5 px-4 rounded-lg btn-primary text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {formatHomeText(ht.ctaCardPrimaryBtn, 'Buka Kalender Dept')}{' '}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('arsip')}
                    className="w-full py-2.5 px-4 rounded-lg border border-white/25 bg-[var(--c-green)] hover:brightness-95 text-[var(--c-green-ink)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <Archive className="w-3.5 h-3.5 text-[var(--c-primary)]" />{' '}
                    {formatHomeText(ht.ctaCardSecondaryBtn, 'Arsip Periode Lalu')}
                  </button>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'lower': {
        const cards: Record<string, { label: string; spanClass: string; node: React.ReactNode }> = {
          stnk: {
            label: 'Pemenang STNK',
            spanClass: 'lg:col-span-4',
            node: (
              <div className="glass-card p-6 flex flex-col justify-between gap-4 h-full bg-white">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-base tracking-tight">
                      {formatHomeText(ht.stnkCardTitle, 'Pemenang STNK')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNavigate('stnk')}
                      className="text-xs font-bold text-[#6E4BD6] hover:underline cursor-pointer"
                    >
                      Lihat Semua →
                    </button>
                  </div>

                  {latestStnk ? (
                    <div className="flex items-start gap-3.5">
                      <MemberAvatar
                        name={latestStnk.winnerName}
                        photoUrl={latestStnk.photoUrl}
                        sizeClass="w-16 h-16"
                        textClass="text-xl"
                        roundedClass="rounded-full"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-1 text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          {latestStnk.score && (
                            <span className="text-[11px] font-bold text-[#162311] ml-1 tabular-nums">
                              {latestStnk.score}
                            </span>
                          )}
                        </div>
                        <p className="text-xs theme-muted leading-relaxed break-words italic">
                          &ldquo;{latestStnk.reason || latestStnk.role || 'Pengurus terbaik dengan dedikasi luar biasa bulan ini.'}&rdquo;
                        </p>
                        <div>
                          <p className="font-extrabold text-sm text-[#162311]">{latestStnk.winnerName}</p>
                          <p className="text-[11px] theme-muted">
                            {MONTH_NAMES[(latestStnk.month || 1) - 1]} {latestStnk.year}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-5 rounded-2xl border border-dashed theme-border text-center space-y-1">
                      <p className="text-xs font-bold">Belum ada pemenang STNK</p>
                      <p className="text-[11px] theme-muted">
                        Catat apresiasi bulanan pengurus lengkap dengan foto &amp; nilai.
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 border-t theme-border">
                  {state.stnkTransparencyUrl && (
                    <a
                      href={safeUrl(state.stnkTransparencyUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--c-text)] hover:text-[#6E4BD6] transition"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Transparansi Nilai{' '}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {latestStnk && normalizeIgUrl(latestStnk.igUrl) && (
                    <a
                      href={normalizeIgUrl(latestStnk.igUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--c-text)] hover:text-[#6E4BD6] transition"
                    >
                      <Instagram className="w-3.5 h-3.5" /> Postingan IG
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <a
                    href={buildStnkWaUrl(latestStnk, state.stnkTransparencyUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline transition ml-auto"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Share WA
                  </a>
                </div>
              </div>
            ),
          },
          resources: {
            label: 'Panduan & Timeline',
            spanClass: 'lg:col-span-5',
            node: (
              <div className="glass-card p-6 space-y-4 h-full bg-white">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-extrabold text-base tracking-tight">
                    {formatHomeText(ht.resourcesCardTitle, 'Panduan & Timeline Terdekat')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('kalender-dept')}
                    className="text-xs font-bold text-[#6E4BD6] hover:underline cursor-pointer"
                  >
                    Lihat Semua →
                  </button>
                </div>

                <div className="space-y-2.5">
                  {state.guides.slice(0, 2).map((g) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-lg border border-[#D2CEE0] bg-[#F4F2FA] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#6E4BD6]">
                          {g.tag}
                        </p>
                        <p className="font-bold text-xs sm:text-[13px] truncate">{g.title}</p>
                        <p className="text-[11px] theme-muted truncate">{g.desc}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(g.url);
                            onToast(ok ? 'Tautan panduan disalin!' : 'Gagal menyalin tautan.', ok ? 'success' : 'error');
                          }}
                          className="p-1.5 rounded-lg border theme-border bg-white hover:bg-black/5 cursor-pointer"
                          title="Salin tautan"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {g.url && (
                          <a
                            href={safeUrl(g.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg btn-primary text-[11px] font-extrabold flex items-center gap-1"
                          >
                            Buka <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}

                  {upcomingDeptEvents.length > 0 && (
                    <div className="pt-2 border-t theme-border space-y-1.5">
                      {upcomingDeptEvents.map((ev) => (
                        <div key={ev.id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold truncate">{ev.title}</span>
                          <span className="text-[11px] font-mono theme-muted shrink-0 tabular-nums">
                            {formatTimelineLabel(ev.startDate, ev.endDate) || ev.startDate}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {nextHoliday && (
                    <div className="flex items-center justify-between gap-2 text-[11px] pt-2 border-t theme-border text-[#BA0001] font-semibold">
                      <span className="truncate">Libur: {nextHoliday.name}</span>
                      <span className="font-mono shrink-0 tabular-nums">{nextHoliday.date}</span>
                    </div>
                  )}
                </div>
              </div>
            ),
          },
          'quick-search': {
            label: 'Cari Cepat & Notulensi',
            spanClass: 'lg:col-span-3',
            node: (
              <div className="futura-dark-card rounded-2xl p-6 flex flex-col justify-between gap-4 h-full">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[var(--c-primary)]">
                      {formatHomeText(ht.quickSearchBadge, 'Akses Kilat')}
                    </p>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onOpenSiteSettings('home')}
                        title="Edit teks kartu"
                        className="p-1 rounded-lg border border-white/25 bg-white/12 hover:bg-white/22 text-[var(--c-hero-ink)] cursor-pointer transition"
                      >
                        <Pencil className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                  <h3 className="text-lg font-extrabold text-[var(--c-hero-ink)] leading-snug">
                    {formatHomeText(ht.quickSearchTitle, 'Cari Dokumen & Arsip')}
                  </h3>
                  <p className="text-xs text-[var(--c-hero-ink)]/82 leading-relaxed whitespace-pre-wrap">
                    {formatHomeText(
                      ht.quickSearchDesc,
                      'Temukan proker, nama pengurus, nomor surat, atau notulensi rapat dalam hitungan detik.'
                    )}
                  </p>
                </div>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenSearch?.()}
                    className="w-full py-2.5 px-3.5 rounded-lg bg-white/15 border border-white/25 hover:bg-white/22 text-xs font-semibold text-[var(--c-hero-ink)] flex items-center justify-between cursor-pointer transition"
                  >
                    <span className="flex items-center gap-2 text-[var(--c-hero-ink)]/90">
                      <Search className="w-3.5 h-3.5 text-[var(--c-primary)]" /> Cari cepat...
                    </span>
                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/25 text-[var(--c-primary)] border border-white/20">Ctrl+K</kbd>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('notulensi')}
                    className="w-full py-2.5 px-4 rounded-lg btn-primary text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />{' '}
                    {formatHomeText(ht.quickSearchBtnLabel, 'Buka Notulensi Rapat')}
                  </button>
                </div>
              </div>
            ),
          },
        };

        return (
          <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {lowerOrder.map((id, idx) => {
                const item = cards[id];
                if (!item) return null;
                return (
                  <div
                    key={id}
                    {...lowerDrag.getDragProps(id, arrangeMode)}
                    className={`${item.spanClass} flex flex-col gap-1.5 rounded-3xl ${cardDragStyle(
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
          </section>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="space-y-10 sm:space-y-12 pb-6 animate-in">
      {/* Reorder Controls Toolbar (Admin Only) */}
      {canArrange && (
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 -mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] theme-muted font-medium">
              {arrangeMode
                ? 'Mode Atur aktif: geser (drag) atau klik panah untuk memindahkan semua kotak (tersimpan ke semua pengunjung).'
                : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {(arrangeMode || isCustomLayout) && (
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="px-3 py-1.5 rounded-xl border theme-border bg-white hover:bg-black/5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Urutan
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenSiteSettings('home')}
                className="px-3 py-1.5 rounded-xl border theme-border bg-white hover:bg-black/5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit Teks Beranda
              </button>
              <button
                type="button"
                onClick={() => setArrangeModeRaw((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition ${
                  arrangeMode
                    ? 'btn-secondary'
                    : 'border theme-border bg-white hover:bg-black/5'
                }`}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                {arrangeMode ? 'Selesai Atur Urutan' : 'Atur Urutan Kotak'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reorderable Dashboard Sections */}
      <div className="space-y-10 sm:space-y-12">
        {sectionOrder.map((secId, idx) => {
          const content = renderSection(secId);
          if (!content) return null;
          return (
            <div
              key={secId}
              {...sectionDrag.getDragProps(secId, arrangeMode)}
              className={`space-y-2 ${
                arrangeMode
                  ? 'p-2.5 mx-2 rounded-3xl border-2 border-dashed border-[var(--c-secondary)]/55 bg-[var(--c-secondary)]/[0.05]'
                  : ''
              } ${sectionDrag.draggedId === secId ? 'opacity-50' : ''} ${
                sectionDrag.overId === secId && sectionDrag.draggedId !== secId
                  ? 'ring-2 ring-[var(--c-secondary)]'
                  : ''
              } transition-all`}
            >
              <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
                <SortableControlsBar
                  label={`Bagian: ${SECTION_LABELS[secId] || secId}`}
                  index={idx}
                  total={sectionOrder.length}
                  orientation="vertical"
                  visible={arrangeMode}
                  onMove={(dir) => handleMoveSection(secId, dir)}
                />
              </div>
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
  const [focusMastersheet, setFocusMastersheet] = useState(false);
  const mastersheetInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (modalOpen && focusMastersheet) {
      const timer = window.setTimeout(() => {
        mastersheetInputRef.current?.focus();
        mastersheetInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      setFocusMastersheet(false);
      return () => window.clearTimeout(timer);
    }
  }, [modalOpen, focusMastersheet]);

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
    mastersheetUrl: '',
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
    setFocusMastersheet(false);
    setForm(emptyProker());
    setGalleryUrlDraft('');
    setGalleryCaptionDraft('');
    setModalOpen(true);
  };

  const openEdit = (p: TcProker, focusSheet = false) => {
    setEditing(p);
    setFocusMastersheet(focusSheet);
    setForm({ ...p, mastersheetUrl: p.mastersheetUrl || '', images: p.images || [] });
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
      ['Nama', 'Kepanjangan', 'Kategori', 'Periode', 'Status', 'Tanggal', 'Lokasi', 'Pendanaan', 'PJ', 'Deskripsi', 'Output', 'Link', 'Link Mastersheet', 'Folder Drive PDDK', 'Skor Evaluasi', 'Peserta', 'Catatan'],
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
        p.mastersheetUrl || '',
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
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[var(--c-primary)]/45 text-[var(--c-text)] border border-[var(--c-primary)]/60">
                        {p.category}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/50">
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
                              src={safeImageSrc(direct)}
                              alt={img.caption || p.name}
                              referrerPolicy="no-referrer"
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
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/45">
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
                    {p.mastersheetUrl?.trim() ? (
                      <a
                        href={safeUrl(p.mastersheetUrl.trim())}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-xl border border-emerald-600/35 bg-emerald-600/10 text-emerald-900 hover:bg-emerald-600/18 inline-flex items-center gap-1.5 font-bold transition"
                        title="Buka Mastersheet program kerja"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" /> Mastersheet
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : isAdmin ? (
                      <button
                        type="button"
                        onClick={() => openEdit(p, true)}
                        className="px-2.5 py-1.5 rounded-xl border border-dashed border-emerald-600/45 hover:bg-emerald-600/10 text-emerald-900 inline-flex items-center gap-1 font-bold cursor-pointer transition"
                        title="Tambahkan link Mastersheet untuk proker ini"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" /> + Mastersheet
                      </button>
                    ) : null}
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
            onSaveProker(
              {
                ...form,
                name: form.name.trim(),
                mastersheetUrl: (form.mastersheetUrl || '').trim(),
              },
              !editing
            );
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
            <span className="font-semibold flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Link Mastersheet (Google Sheets / Excel / Drive)
            </span>
            <input
              ref={mastersheetInputRef}
              value={form.mastersheetUrl || ''}
              onChange={(e) => setForm({ ...form, mastersheetUrl: e.target.value })}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
            {form.mastersheetUrl?.trim() && (
              <a
                href={safeUrl(form.mastersheetUrl.trim())}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 hover:underline pt-0.5"
              >
                <ExternalLink className="w-3 h-3" /> Cek link Mastersheet
              </a>
            )}
          </label>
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
                  src={safeImageSrc(toDirectImageUrl(form.imageUrl))}
                  alt="Preview cover"
                  referrerPolicy="no-referrer"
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
            <thead className="uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">No</th>
                <th className="py-3 px-4">Nama &amp; Jabatan</th>
                <th className="py-3 px-4">NIM</th>
                <th className="py-3 px-4">Prodi / Angk.</th>
                <th className="py-3 px-4">Ulang Tahun</th>
                <th className="py-3 px-4">Instagram</th>
                {isAdmin && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => {
                const igHandle = m.ig.replace(/^@/, '').trim();
                return (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-mono font-bold">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] border ${
                          m.no === 'SC'
                            ? 'bg-[#5B38B5] text-white border-[#3B2475]'
                            : 'bg-[#E2F2E7] text-[#1B5130] border-[#9ACBA8]'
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
                          roundedClass="rounded-lg"
                        />
                        <div>
                          <p className="font-bold text-xs sm:text-sm text-[#1B2418]">{m.name}</p>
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
                        className="font-mono font-semibold text-[#3B2475] hover:underline flex items-center gap-1 cursor-pointer"
                        title="Klik untuk salin NIM"
                      >
                        {m.nim} <Copy className="w-3 h-3 opacity-60" />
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
                          className="inline-flex items-center gap-1 text-[#5B38B5] font-semibold hover:underline"
                        >
                          <Instagram className="w-3.5 h-3.5" /> {m.ig}
                        </a>
                      ) : (
                        <span className="theme-muted">-</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(m);
                              setModalKey((k) => k + 1);
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg border border-[#B8B2CC] bg-white hover:bg-[#EDE7FA] text-[#3B2475] cursor-pointer"
                            title="Edit pengurus"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(m)}
                            className="p-1.5 rounded-lg btn-icon-delete cursor-pointer"
                            title="Hapus pengurus"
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
    if (status === 'Terposting') return 'bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/45';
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
  const [posterLightbox, setPosterLightbox] = useState<{ url: string; caption: string } | null>(null);

  const events = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (active?.events || []).filter((e) =>
      !q ? true : `${e.title} ${e.category} ${e.date}`.toLowerCase().includes(q)
    );
  }, [active, query]);

  if (!active) return null;

  const isGenap2627 =
    (active.name || '').toLowerCase().includes('genap') &&
    (active.name || '').includes('2026/2027');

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
          {isGenap2627 && (
            <button
              type="button"
              onClick={() =>
                setPosterLightbox({
                  url: '/assets/aistudio/IMG-20261228-WA0011_c5b98774.jpg',
                  caption: 'Poster Resmi Kalender Akademik IPB University — Semester Genap 2026/2027',
                })
              }
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5" /> Poster Resmi
            </button>
          )}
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
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/45 inline-block mb-1">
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

      <ProkerImageLightbox image={posterLightbox} onClose={() => setPosterLightbox(null)} />
    </div>
  );
}
