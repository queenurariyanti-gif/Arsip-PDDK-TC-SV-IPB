import { useState } from 'react';
import { Cake } from 'lucide-react';
import type { Member } from '../types';
import { daysUntilNextBirthday, formatBirthDayMonth, formatPeriodLabel } from '../lib/validation';
import { EmptyState, SectionHeader } from '../components/UiPrimitives';

const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function BirthdaysView({
  members,
  activePeriodId,
}: {
  members: Member[];
  activePeriodId: string;
}) {
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');

  const withBirthdays = members
    .filter((m) => m.periodId === activePeriodId && m.birthDate)
    .map((m) => {
      const month = Number(m.birthDate.split('-')[1]);
      return {
        member: m,
        month,
        days: daysUntilNextBirthday(m.birthDate) ?? 999,
      };
    })
    .sort((a, b) => a.days - b.days);

  const soonList = withBirthdays.filter((x) => x.days <= 30);
  const filtered =
    selectedMonth === 'all' ? withBirthdays : withBirthdays.filter((x) => x.month === selectedMonth);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Birthday Tracker"
        description={`Pengingat ulang tahun pengurus periode ${formatPeriodLabel(activePeriodId)} yang tersinkron otomatis dari data tanggal lahir di Direktori Member.`}
      />

      {soonList.length > 0 && (
        <section className="bg-[#F3EEF9] border border-[#DDD6FE] rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#231932] flex items-center gap-2">
            <Cake className="w-4 h-4 text-[#6D28D9]" />
            Dalam 30 Hari ke Depan
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {soonList.map(({ member, days }) => (
              <div key={member.id} className="bg-white border border-[#E5DDF0] rounded-lg p-4">
                <p className="text-sm font-semibold text-[#231932]">{member.name}</p>
                <p className="text-xs text-[#6E6084] mt-0.5">{member.division} · {member.role}</p>
                <div className="mt-3 pt-3 border-t border-[#E5DDF0] flex items-center justify-between text-xs">
                  <span className="font-mono tabular-nums text-[#231932]">
                    {formatBirthDayMonth(member.birthDate)}
                  </span>
                  <span className="font-medium text-[#6D28D9] font-mono tabular-nums">
                    {days === 0 ? 'Hari ini' : `${days} hari lagi`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Month Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#F3EEF9] p-1.5 rounded-lg w-fit max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setSelectedMonth('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            selectedMonth === 'all' ? 'bg-white text-[#231932] shadow-xs' : 'text-[#6E6084] hover:text-[#231932]'
          }`}
        >
          Semua Bulan
        </button>
        {MONTHS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setSelectedMonth(idx + 1)}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              selectedMonth === idx + 1
                ? 'bg-white text-[#231932] shadow-xs'
                : 'text-[#6E6084] hover:text-[#231932]'
            }`}
          >
            {label.slice(0, 3)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada tanggal lahir di filter ini"
          description="Lengkapi kolom tanggal lahir pada Direktori Member agar pengingat ulang tahun muncul di sini."
        />
      ) : (
        <div className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
          <div className="divide-y divide-[#E5DDF0]">
            {filtered.map(({ member, days }) => (
              <div
                key={member.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FAF8FC] transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-[#231932]">{member.name}</p>
                  <p className="text-xs text-[#6E6084] mt-0.5">
                    {member.division}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {member.role}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                  <span className="text-[#231932]">{formatBirthDayMonth(member.birthDate)}</span>
                  <span className="text-[#6D28D9] w-24 sm:text-right">
                    {days === 0 ? 'Hari ini' : `${days} hari lagi`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
