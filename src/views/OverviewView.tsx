import { ArrowRight, CalendarDays, Mail, Sparkles } from 'lucide-react';
import type {
  CalendarEvent,
  Letter,
  Member,
  NavSection,
  Program,
  WorkspaceSettings,
} from '../types';
import {
  daysUntilNextBirthday,
  formatBirthDayMonth,
  formatDateId,
  formatPeriodLabel,
  LABEL_MAP,
  todayIso,
} from '../lib/validation';
import { btnPrimaryCls, statusColorText } from '../components/UiPrimitives';

export function OverviewView({
  settings,
  isAdmin,
  isEditUnlocked,
  members,
  programs,
  letters,
  events,
  seeding,
  onNavigate,
  onSeedSample,
}: {
  settings: WorkspaceSettings;
  isAdmin: boolean;
  isEditUnlocked: boolean;
  members: Member[];
  programs: Program[];
  letters: Letter[];
  events: CalendarEvent[];
  seeding: boolean;
  onNavigate: (section: NavSection) => void;
  onSeedSample: () => void;
}) {
  const activePeriod = settings.activePeriodId;
  const periodMembers = members.filter((m) => m.periodId === activePeriod);
  const periodPrograms = programs.filter((p) => p.periodId === activePeriod);
  const periodLetters = letters.filter((l) => l.periodId === activePeriod);
  const pendingLetters = periodLetters.filter(
    (l) => l.trackerStatus === 'draft' || l.trackerStatus === 'review' || l.trackerStatus === 'ttd'
  );

  const today = todayIso();
  const upcomingEvents = events
    .filter((e) => e.startDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 5);

  const upcomingBirthdays = periodMembers
    .map((m) => ({ member: m, days: daysUntilNextBirthday(m.birthDate) }))
    .filter((item): item is { member: Member; days: number } => item.days !== null)
    .sort((a, b) => a.days - b.days)
    .slice(0, 4);

  const avgScore = periodPrograms.length
    ? Math.round(periodPrograms.reduce((acc, p) => acc + p.score, 0) / periodPrograms.length)
    : 0;

  const isEmptyArchive = members.length === 0 && programs.length === 0 && letters.length === 0;

  return (
    <div className="space-y-8">
      {/* Editorial Header Banner */}
      <section className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between">
          <div>
            <p className="text-xs text-[#6E6084]">
              Periode {formatPeriodLabel(activePeriod)}
              <span className="mx-2" aria-hidden="true">·</span>
              {settings.cabinetName}
            </p>
            <h1 className="mt-2.5 text-2xl sm:text-3xl font-semibold tracking-tight text-[#231932] text-balance leading-tight">
              {settings.departmentName}
            </h1>
            <p className="mt-2.5 text-sm text-[#6E6084] leading-relaxed max-w-xl">
              {isEditUnlocked
                ? 'Mode Edit sedang terbuka. Semua perubahan data akan tersimpan otomatis ke database online.'
                : 'Anda berada dalam Mode Lihat. Klik Buka Mode Edit di kanan atas dengan PIN pengurus untuk mengubah arsip.'}
            </p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('letter-tracker')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6D28D9] text-white text-sm font-medium hover:bg-[#5B21B6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Pantau Letter Tracker
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('programs')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F3EEF9] text-[#4A3E5D] text-sm font-medium hover:bg-[#EAE2F4] transition-colors cursor-pointer whitespace-nowrap"
            >
              Evaluasi Proker
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[180px] bg-gradient-to-br from-[#F3EEF9] to-[#E5DDF0]">
          <img
            src="/src/assets/images/banner_lavender_desk_1797666916753.jpg"
            alt="Meja arsip dengan binder lavender lembut"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {isEmptyArchive && isAdmin && (
        <div className="bg-[#F3EEF9] border border-[#DDD6FE] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#231932]">Arsip masih kosong</h2>
            <p className="mt-1 text-sm text-[#6E6084]">
              Muat contoh data awal (pengurus, proker, surat, template, kalender, jobdesk, dan radept) dengan PIN bawaan <span className="font-mono text-[#231932]">123456</span> agar portal siap dipakai.
            </p>
          </div>
          <button type="button" disabled={seeding} onClick={onSeedSample} className={btnPrimaryCls}>
            <Sparkles className="w-4 h-4" />
            {seeding ? 'Memuat...' : 'Muat Data Contoh'}
          </button>
        </div>
      )}

      {/* 4-column Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Member Aktif', value: periodMembers.length, sub: `Periode ${formatPeriodLabel(activePeriod)}`, target: 'members' as NavSection },
          { label: 'Program Kerja', value: periodPrograms.length, sub: `Rata-rata capaian ${avgScore}%`, target: 'programs' as NavSection },
          { label: 'Surat Perlu Tindak', value: pendingLetters.length, sub: `Dari ${periodLetters.length} arsip surat`, target: 'letter-tracker' as NavSection },
          { label: 'Agenda Mendatang', value: upcomingEvents.length, sub: 'Akademik & departemen', target: 'calendar-dept' as NavSection },
        ].map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => onNavigate(stat.target)}
            className="text-left bg-white border border-[#E5DDF0] hover:border-[#C4B5FD] rounded-xl p-5 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-[#6E6084]">{stat.label}</p>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold text-[#231932] font-mono tabular-nums">
              {stat.value}
            </p>
            <p className="mt-1 text-xs text-[#6E6084] truncate">{stat.sub}</p>
          </button>
        ))}
      </section>

      {/* Two-column editorial workspace preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Letter Tracker preview */}
        <div className="lg:col-span-7 bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5DDF0] flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[#231932]">Surat dalam Proses</h2>
            <button
              type="button"
              onClick={() => onNavigate('letter-tracker')}
              className="text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6] cursor-pointer whitespace-nowrap"
            >
              Lihat semua
            </button>
          </div>
          {pendingLetters.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#6E6084]">
              Tidak ada surat yang sedang menunggu proses.
            </div>
          ) : (
            <div className="divide-y divide-[#E5DDF0]">
              {pendingLetters.slice(0, 5).map((letter) => (
                <div
                  key={letter.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FAF8FC] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#231932] truncate">{letter.subject}</p>
                    <p className="text-xs text-[#6E6084] mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span className="font-mono tabular-nums">{letter.letterNumber || 'Belum bernomor'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{letter.counterparty}</span>
                      {letter.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Batas {formatDateId(letter.dueDate, true)}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <span className={`text-xs shrink-0 whitespace-nowrap ${statusColorText(letter.trackerStatus)}`}>
                    {LABEL_MAP.trackerStatus[letter.trackerStatus]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Side summary: Agenda + Birthdays */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5DDF0] flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#231932] inline-flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#6D28D9]" />
                Agenda Terdekat
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar-dept')}
                className="text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6] cursor-pointer whitespace-nowrap"
              >
                Kalender
              </button>
            </div>
            {upcomingEvents.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-[#6E6084]">
                Belum ada agenda mendatang.
              </div>
            ) : (
              <div className="divide-y divide-[#E5DDF0]">
                {upcomingEvents.slice(0, 4).map((evt) => (
                  <div key={evt.id} className="px-6 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#231932] truncate">{evt.title}</p>
                      <p className="text-xs text-[#6E6084] mt-0.5">
                        {evt.calendarType === 'akademik' ? 'Akademik' : 'Departemen'}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {evt.location || LABEL_MAP.calendarCategory[evt.category]}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#6D28D9] shrink-0 whitespace-nowrap">
                      {formatDateId(evt.startDate, true)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5DDF0] flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#231932] inline-flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#6D28D9]" />
                Ulang Tahun Terdekat
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('birthdays')}
                className="text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6] cursor-pointer whitespace-nowrap"
              >
                Semua
              </button>
            </div>
            {upcomingBirthdays.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-[#6E6084]">
                Belum ada tanggal lahir anggota.
              </div>
            ) : (
              <div className="divide-y divide-[#E5DDF0]">
                {upcomingBirthdays.map(({ member, days }) => (
                  <div key={member.id} className="px-6 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#231932] truncate">{member.name}</p>
                      <p className="text-xs text-[#6E6084] truncate">{member.division}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono tabular-nums text-[#231932]">
                        {formatBirthDayMonth(member.birthDate)}
                      </p>
                      <p className="text-[11px] text-[#6D28D9] font-mono tabular-nums">
                        {days === 0 ? 'Hari ini' : `${days} hari lagi`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
