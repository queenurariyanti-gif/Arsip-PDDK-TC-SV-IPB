import { useState } from 'react';
import type { Letter, Meeting, Member, Program, WorkspaceSettings } from '../types';
import { formatPeriodLabel } from '../lib/validation';
import { EmptyState, SectionHeader } from '../components/UiPrimitives';
import { MembersView } from './MembersView';
import { ProgramsView } from './ProgramsView';
import { LettersView } from './LettersView';
import { AttendanceView } from './AttendanceView';

type ArchiveTab = 'members' | 'programs' | 'letters' | 'meetings';

export function ArchiveView({
  settings,
  members,
  programs,
  letters,
  meetings,
  onChanged,
  onToast,
}: {
  settings: WorkspaceSettings;
  members: Member[];
  programs: Program[];
  letters: Letter[];
  meetings: Meeting[];
  onChanged: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const pastPeriods = settings.periods.filter((p) => p !== settings.activePeriodId);
  const allPeriods = pastPeriods.length > 0 ? pastPeriods : settings.periods;
  const [selectedPeriod, setSelectedPeriod] = useState(allPeriods[0] || settings.activePeriodId);
  const [tab, setTab] = useState<ArchiveTab>('programs');

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Arsip Database Tahun Lalu"
        description="Telusuri kembali susunan pengurus, evaluasi proker, surat-menyurat, dan presensi rapat dari kepengurusan sebelumnya."
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="archive-period" className="text-xs font-medium text-[#6E6084] whitespace-nowrap">
              Periode
            </label>
            <select
              id="archive-period"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E5DDF0] bg-white text-sm font-mono tabular-nums text-[#231932] focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/25"
            >
              {allPeriods.map((p) => (
                <option key={p} value={p}>
                  {formatPeriodLabel(p)}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {pastPeriods.length === 0 ? (
        <EmptyState
          title="Belum ada periode arsip"
          description="Tambahkan periode sebelumnya (misalnya 2024-2025) melalui menu Pengaturan agar data lama bisa dikelompokkan rapi."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F3EEF9] p-1.5 rounded-lg w-fit">
            {[
              { id: 'programs', label: 'Evaluasi Proker' },
              { id: 'members', label: 'Member' },
              { id: 'letters', label: 'List Surat' },
              { id: 'meetings', label: 'Presensi Radept' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as ArchiveTab)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                  tab === item.id ? 'bg-white text-[#231932] shadow-xs' : 'text-[#6E6084] hover:text-[#231932]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'members' && (
            <MembersView
              members={members}
              activePeriodId={selectedPeriod}
              periods={settings.periods}
              isEditUnlocked={false}
              readOnlyArchive
              onChanged={onChanged}
              onToast={onToast}
            />
          )}
          {tab === 'programs' && (
            <ProgramsView
              programs={programs}
              activePeriodId={selectedPeriod}
              periods={settings.periods}
              isEditUnlocked={false}
              readOnlyArchive
              onChanged={onChanged}
              onToast={onToast}
            />
          )}
          {tab === 'letters' && (
            <LettersView
              mode="list"
              letters={letters}
              activePeriodId={selectedPeriod}
              periods={settings.periods}
              isEditUnlocked={false}
              readOnlyArchive
              onChanged={onChanged}
              onToast={onToast}
            />
          )}
          {tab === 'meetings' && (
            <AttendanceView
              meetings={meetings}
              members={members}
              activePeriodId={selectedPeriod}
              periods={settings.periods}
              isEditUnlocked={false}
              readOnlyArchive
              onChanged={onChanged}
              onToast={onToast}
            />
          )}
        </>
      )}
    </div>
  );
}
