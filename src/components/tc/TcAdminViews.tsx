import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  Calendar as CalendarIcon,
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  GripVertical,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Square,
  Trash2,
} from 'lucide-react';
import { findMatchingProker, formatTimelineLabel } from '../../lib/tcSyncProker';
import { downloadCSV, ROMAN_MONTHS, safeUrl, toWhatsAppUrl, uid } from '../../tcData';
import type {
  TcArchiveItem,
  TcArchivePeriod,
  TcArchiveState,
  TcCommitteePeriod,
  TcCommitteeProgram,
  TcCommitteeRole,
  TcCustomCardsData,
  TcCustomEmbedData,
  TcCustomNotesData,
  TcCustomPageData,
  TcCustomTableData,
  TcGuide,
  TcLetter,
  TcMenuItem,
  TcNotulensiItem,
  TcProker,
  TcToast,
} from '../../tcTypes';
import { ProkerDocsDriveModal, ProkerImageLightbox } from './TcProkerExtras';
import { moveArrayItem } from './TcSortable';
import { copyToClipboard, TcConfirmDialog, TcModal } from './TcUi';

type ToastFn = (msg: string, type?: TcToast['type']) => void;

export function SuratView({
  state,
  isAdmin,
  onSaveLetter,
  onDeleteLetter,
  onSaveFormat,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onSaveLetter: (letter: TcLetter, isNew: boolean) => void;
  onDeleteLetter: (id: string) => void;
  onSaveFormat: (prefix: string, year: string) => void;
  onToast: ToastFn;
}) {
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TcLetter | null>(null);
  const [formatModal, setFormatModal] = useState(false);
  const [prefix, setPrefix] = useState(state.letterFormat.prefix);
  const [year, setYear] = useState(state.letterFormat.year);
  const [deleting, setDeleting] = useState<TcLetter | null>(null);

  const nextSeq = String(state.letters.length + 1).padStart(3, '0');
  const currentRoman = ROMAN_MONTHS[new Date().getMonth()] || 'I';
  const generatedNumber = `${nextSeq}/${state.letterFormat.prefix}/${currentRoman}/${state.letterFormat.year}`;

  const [form, setForm] = useState<TcLetter>({
    id: '',
    number: generatedNumber,
    activity: '',
    desc: '',
    type: 'Peminjaman Ruang',
    fileUrl: '',
    status: 'Draft',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.letters.filter((l) =>
      !q ? true : `${l.number} ${l.activity} ${l.desc} ${l.type} ${l.status}`.toLowerCase().includes(q)
    );
  }, [state.letters, query]);

  const exportCsv = () => {
    downloadCSV(
      'letter-tracker-pddk-tc-sv-ipb.csv',
      ['Nomor Surat', 'Kegiatan', 'Jenis', 'Deskripsi', 'Status', 'Link Dokumen'],
      filtered.map((l) => [l.number, l.activity, l.type, l.desc, l.status, l.fileUrl])
    );
    onToast('CSV Letter Tracker berhasil diunduh.', 'success');
  };

  return (
    <div className="space-y-4 animate-in">
      {/* Generator Banner */}
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider theme-muted">Nomor Surat Berikutnya</p>
          <p className="text-lg sm:text-2xl font-mono font-extrabold tracking-tight mt-0.5 break-all">
            {generatedNumber}
          </p>
          <p className="text-[11px] theme-muted mt-1">
            Format aktif: <span className="font-mono">000/{state.letterFormat.prefix}/BULAN/{state.letterFormat.year}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              const ok = await copyToClipboard(generatedNumber);
              onToast(ok ? 'Nomor surat disalin!' : 'Gagal menyalin nomor surat.', ok ? 'success' : 'error');
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> Salin Nomor
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setPrefix(state.letterFormat.prefix);
                setYear(state.letterFormat.year);
                setFormatModal(true);
              }}
              className="px-3.5 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" /> Ubah Format
            </button>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nomor atau kegiatan..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border theme-border bg-transparent text-xs"
          />
        </div>
        <div className="flex gap-2">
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
                setForm({
                  id: uid('l'),
                  number: generatedNumber,
                  activity: '',
                  desc: '',
                  type: 'Peminjaman Ruang',
                  fileUrl: '',
                  status: 'Draft',
                });
                setModalOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Catat Surat
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Nomor Surat</th>
                <th className="py-3 px-4">Kegiatan &amp; Deskripsi</th>
                <th className="py-3 px-4">Jenis</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Dokumen</th>
                {isAdmin && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-8 text-center theme-muted">
                    Belum ada surat tercatat.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4 font-mono font-bold whitespace-nowrap text-[#3B2475]">{l.number}</td>
                    <td className="py-3 px-4">
                      <p className="font-bold">{l.activity}</p>
                      {l.desc && <p className="text-[11px] theme-muted">{l.desc}</p>}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium">{l.type}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded border ${
                          l.status === 'Terkirim' || l.status === 'Selesai'
                            ? 'bg-[#E2F2E7] text-[#1B5130] border-[#9ACBA8]'
                            : l.status === 'Revisi'
                            ? 'bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]'
                            : 'bg-[#EDE7FA] text-[#3B2475] border-[#C3B1EB]'
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {l.fileUrl ? (
                        <a
                          href={safeUrl(l.fileUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[var(--c-secondary)] hover:underline"
                        >
                          Buka <ExternalLink className="w-3 h-3" />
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
                              setEditing(l);
                              setForm({ ...l });
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(l)}
                            className="p-1.5 rounded-lg btn-icon-delete cursor-pointer"
                            title="Hapus surat"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Letter */}
      <TcModal
        open={modalOpen}
        title={editing ? 'Edit Surat' : 'Catat Surat Baru'}
        onClose={() => setModalOpen(false)}
        footer={
          <button
            type="button"
            onClick={() => {
              if (!form.number.trim() || !form.activity.trim()) return;
              onSaveLetter(form, !editing);
              setModalOpen(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan Surat
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Nomor Surat</span>
            <input
              value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent font-mono"
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold">Kegiatan</span>
              <input
                value={form.activity}
                onChange={(e) => setForm({ ...form, activity: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Jenis Surat</span>
              <input
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Deskripsi / Perihal</span>
            <textarea
              rows={2}
              value={form.desc}
              onChange={(e) => setForm({ ...form, desc: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                <option value="Draft">Draft</option>
                <option value="Menunggu TTD">Menunggu TTD</option>
                <option value="Revisi">Revisi</option>
                <option value="Terkirim">Terkirim</option>
                <option value="Selesai">Selesai</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Link File (Drive/Docs)</span>
              <input
                value={form.fileUrl}
                onChange={(e) => setForm({ ...form, fileUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>
        </div>
      </TcModal>

      {/* Format Modal */}
      <TcModal
        open={formatModal}
        title="Ubah Format Nomor Surat"
        onClose={() => setFormatModal(false)}
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => {
              onSaveFormat(prefix.trim() || 'TC5/PDDK', year.trim() || '2027');
              setFormatModal(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan Format
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Kode Unit / Divisi</span>
            <input
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent font-mono"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Tahun</span>
            <input
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent font-mono"
            />
          </label>
        </div>
      </TcModal>

      <TcConfirmDialog
        open={!!deleting}
        title="Hapus Surat"
        message={`Hapus catatan surat "${deleting?.number}"?`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) onDeleteLetter(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

export function AbsensiView({
  state,
  isAdmin,
  onToggleIncludeSc,
  onAddMeetingCol,
  onDeleteMeetingCol,
  onCycleAttendance,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onToggleIncludeSc: () => void;
  onAddMeetingCol: (label: string) => void;
  onDeleteMeetingCol: (colName: string) => void;
  onCycleAttendance: (memberId: string, colName: string) => void;
  onToast: ToastFn;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [colLabel, setColLabel] = useState(`RADEPT ${state.attendanceCols.length + 1}`);
  const [deletingCol, setDeletingCol] = useState<string | null>(null);

  const visibleMembers = state.members.filter((m) => (state.includeScInAttendance ? true : m.no !== 'SC'));

  const badgeStyle = (val: string) => {
    if (val === 'H') return 'bg-[#E2F2E7] text-[#1B5130] border border-[#9ACBA8] font-bold';
    if (val === 'I') return 'bg-[#EDE7FA] text-[#3B2475] border border-[#C3B1EB] font-bold';
    if (val === 'S') return 'bg-[#FEF3C7] text-[#713F12] border border-[#E5B928] font-bold';
    if (val === 'A') return 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] font-bold';
    return 'bg-[#F4F2FA] border border-[#D2CEE0] theme-muted';
  };

  const exportCsv = () => {
    downloadCSV(
      'absensi-radept-pddk-tc-sv-ipb.csv',
      ['Nama Pengurus', ...state.attendanceCols, '% Hadir'],
      visibleMembers.map((m) => {
        const rec = state.attendanceRecords[m.id] || {};
        const vals = state.attendanceCols.map((c) => rec[c] || '');
        const filled = vals.filter(Boolean).length;
        const present = vals.filter((v) => v === 'H').length;
        const pct = filled ? `${Math.round((present / filled) * 100)}%` : '-';
        return [m.name, ...vals, pct];
      })
    );
    onToast('CSV Absensi RADEPT berhasil diunduh.', 'success');
  };

  return (
    <div className="space-y-4 animate-in">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[#E2F2E7] text-[#1B5130] border border-[#9ACBA8] font-bold">H = Hadir</span>
          <span className="px-2 py-0.5 rounded bg-[#EDE7FA] text-[#3B2475] border border-[#C3B1EB] font-bold">I = Izin</span>
          <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#713F12] border border-[#E5B928] font-bold">S = Sakit</span>
          <span className="px-2 py-0.5 rounded bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] font-bold">A = Alpha</span>
          {isAdmin && <span className="theme-muted ml-1">· Klik sel untuk mengubah status</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={state.includeScInAttendance}
              onChange={onToggleIncludeSc}
              className="accent-[var(--c-secondary)]"
            />
            Tampilkan SC
          </label>
          <button
            type="button"
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setColLabel(`RADEPT ${state.attendanceCols.length + 1}`);
                setAddOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl btn-secondary font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Rapat
            </button>
          )}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-[10px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 text-left sticky left-0 z-10 min-w-[200px]">
                  Nama Pengurus
                </th>
                {state.attendanceCols.map((col) => (
                  <th key={col} className="py-3 px-2.5 text-center whitespace-nowrap">
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <span>{col}</span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeletingCol(col)}
                          className="p-0.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white cursor-pointer transition shrink-0"
                          title={`Hapus kolom ${col}`}
                          aria-label={`Hapus kolom ${col}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </th>
                ))}
                <th className="py-3 px-4 text-right whitespace-nowrap">% Hadir</th>
              </tr>
            </thead>
            <tbody>
              {visibleMembers.map((m) => {
                const rec = state.attendanceRecords[m.id] || {};
                const filled = state.attendanceCols.filter((c) => rec[c]).length;
                const present = state.attendanceCols.filter((c) => rec[c] === 'H').length;
                const pct = filled ? Math.round((present / filled) * 100) : null;
                return (
                  <tr key={m.id}>
                    <td className="py-2.5 px-4 font-bold sticky left-0 z-10 whitespace-nowrap border-r border-[#D2CEE0]">
                      {m.name}
                    </td>
                    {state.attendanceCols.map((col) => {
                      const val = rec[col] || '';
                      return (
                        <td key={col} className="py-2 px-1.5 text-center">
                          <button
                            type="button"
                            disabled={!isAdmin}
                            onClick={() => isAdmin && onCycleAttendance(m.id, col)}
                            className={`w-9 h-8 rounded-lg font-mono text-[11px] transition ${badgeStyle(val)} ${
                              isAdmin ? 'hover:ring-2 hover:ring-[var(--c-secondary)]/40 cursor-pointer' : 'cursor-default'
                            }`}
                          >
                            {val || '–'}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">
                      {pct === null ? '-' : `${pct}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <TcModal
        open={addOpen}
        title="Tambah Kolom Rapat"
        onClose={() => setAddOpen(false)}
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => {
              if (!colLabel.trim()) return;
              onAddMeetingCol(colLabel.trim());
              setAddOpen(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Tambahkan
          </button>
        }
      >
        <label className="block space-y-1 text-xs">
          <span className="font-semibold">Nama Kolom Rapat</span>
          <input
            value={colLabel}
            onChange={(e) => setColLabel(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
      </TcModal>

      <TcConfirmDialog
        open={deletingCol !== null}
        title="Hapus Kolom Rapat?"
        message={`Kolom "${deletingCol || ''}" beserta seluruh data absensi di kolom ini akan dihapus permanen.`}
        confirmLabel="Hapus Kolom"
        onCancel={() => setDeletingCol(null)}
        onConfirm={() => {
          if (deletingCol) {
            onDeleteMeetingCol(deletingCol);
            setDeletingCol(null);
          }
        }}
      />
    </div>
  );
}

export function PanitiaView({
  state,
  isAdmin,
  onAddPeriod,
  onAddRole,
  onAssignRole,
  onUpdateRole,
  onDeleteRole,
  onReorderRoles,
  onReorderPrograms,
  onDeleteProgram,
  onUpdateProgramTimeline,
  onSyncAll,
  onNavigate,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onAddPeriod: (period: TcCommitteePeriod) => void;
  onAddRole: (periodId: string, programId: string, roleTitle: string, whatsapp?: string, person?: string) => void;
  onAssignRole: (periodId: string, programId: string, roleId: string, person: string) => void;
  onUpdateRole?: (
    periodId: string,
    programId: string,
    roleId: string,
    patch: { title?: string; person?: string; whatsapp?: string }
  ) => void;
  onDeleteRole?: (periodId: string, programId: string, roleId: string) => void;
  onReorderRoles?: (periodId: string, programId: string, nextRoles: TcCommitteeRole[]) => void;
  onReorderPrograms?: (periodId: string, nextPrograms: TcCommitteeProgram[]) => void;
  onDeleteProgram?: (periodId: string, programId: string) => void;
  onUpdateProgramTimeline?: (
    periodId: string,
    programId: string,
    patch: { name?: string; startDate?: string; endDate?: string; quarter?: string; prokerId?: string }
  ) => void;
  onSyncAll?: () => void;
  onNavigate?: (menuId: string) => void;
}) {
  const [arrangeMode, setArrangeMode] = useState(false);
  const [dragProg, setDragProg] = useState<{ periodId: string; progId: string } | null>(null);
  const [dragRole, setDragRole] = useState<{ periodId: string; progId: string; roleId: string } | null>(null);

  const [periodModal, setPeriodModal] = useState(false);
  const [periodLabel, setPeriodLabel] = useState('');
  const [progName, setProgName] = useState('');
  const [selectedLinkProkerId, setSelectedLinkProkerId] = useState('');

  const [roleModal, setRoleModal] = useState<{ periodId: string; programId: string } | null>(null);
  const [roleTitle, setRoleTitle] = useState('');
  const [rolePerson, setRolePerson] = useState('');
  const [roleWa, setRoleWa] = useState('');

  const [editRoleModal, setEditRoleModal] = useState<{
    periodId: string;
    programId: string;
    role: TcCommitteeRole;
  } | null>(null);
  const [editRoleTitle, setEditRoleTitle] = useState('');
  const [editRolePerson, setEditRolePerson] = useState('');
  const [editRoleWa, setEditRoleWa] = useState('');

  const [deletingRole, setDeletingRole] = useState<{
    periodId: string;
    programId: string;
    role: TcCommitteeRole;
  } | null>(null);

  const [deletingProg, setDeletingProg] = useState<{
    periodId: string;
    program: TcCommitteeProgram;
  } | null>(null);

  const [timelineModal, setTimelineModal] = useState<{
    periodId: string;
    programId: string;
    name: string;
    startDate: string;
    endDate: string;
    quarter: string;
    prokerId: string;
  } | null>(null);

  const openEditRole = (periodId: string, programId: string, role: TcCommitteeRole) => {
    setEditRoleModal({ periodId, programId, role });
    setEditRoleTitle(role.title);
    setEditRolePerson(role.person || '');
    setEditRoleWa(role.whatsapp || '');
  };

  return (
    <div className="space-y-5 animate-in">
      <div className="glass-card p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 theme-muted">
          <RefreshCw className="w-3.5 h-3.5 text-[var(--c-secondary)] shrink-0" />
          <span>
            Perubahan <strong className="text-[var(--c-text)]">Timeline</strong> atau{' '}
            <strong className="text-[var(--c-text)]">Ketua Pelaksana / Koordinator</strong> otomatis tersinkron ke Program Kerja &amp; Kalender Departemen.
          </span>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setArrangeMode((v) => !v)}
              className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer ${
                arrangeMode ? 'btn-primary' : 'border theme-border hover:bg-black/5'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              {arrangeMode ? 'Selesai Geser' : 'Atur Urutan'}
            </button>
            {onSyncAll && (
              <button
                type="button"
                onClick={onSyncAll}
                className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Sinkronkan Proker
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPeriodLabel('');
                setProgName('');
                setSelectedLinkProkerId('');
                setPeriodModal(true);
              }}
              className="px-3.5 py-1.5 rounded-xl btn-secondary font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Periode / Proker
            </button>
          </div>
        )}
      </div>

      {isAdmin && arrangeMode && (
        <div className="glass-card px-4 py-2.5 text-xs flex items-center gap-2 border-l-4 border-l-[var(--c-secondary)]">
          <GripVertical className="w-4 h-4 text-[var(--c-secondary)] shrink-0" />
          <span>
            Mode atur urutan aktif: <strong>tarik &amp; lepas (drag)</strong> kotak proker atau posisi panitia, atau gunakan tombol panah <strong>↑ ↓</strong> untuk menggeser posisinya.
          </span>
        </div>
      )}

      {state.committees.map((period) => (
        <section key={period.id} className="space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-widest theme-muted px-1">
            {period.periodLabel}
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {period.programs.map((prog, progIdx) => {
              const linkedProker = findMatchingProker(state.prokers, {
                prokerId: prog.prokerId,
                name: prog.name,
              });
              const displayStart = prog.startDate || linkedProker?.startDate || '';
              const displayEnd = prog.endDate || linkedProker?.endDate || '';
              const displayDate =
                (displayStart ? formatTimelineLabel(displayStart, displayEnd) : '') ||
                prog.date ||
                linkedProker?.date ||
                '';
              const displayQuarter = prog.quarter || linkedProker?.quarter || '';

              const isDraggingThisProg =
                dragProg?.periodId === period.id && dragProg?.progId === prog.id;

              return (
                <div
                  key={prog.id}
                  draggable={isAdmin && Boolean(onReorderPrograms)}
                  onDragStart={(e) => {
                    if (dragRole) return;
                    setDragProg({ periodId: period.id, progId: prog.id });
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (dragProg && dragProg.periodId === period.id) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                    }
                  }}
                  onDrop={(e) => {
                    if (!dragProg || dragProg.periodId !== period.id || dragProg.progId === prog.id) return;
                    e.preventDefault();
                    const fromIdx = period.programs.findIndex((x) => x.id === dragProg.progId);
                    if (fromIdx >= 0 && onReorderPrograms) {
                      onReorderPrograms(period.id, moveArrayItem(period.programs, fromIdx, progIdx));
                    }
                    setDragProg(null);
                  }}
                  onDragEnd={() => setDragProg(null)}
                  className={`glass-card p-5 space-y-3 transition ${
                    isAdmin && arrangeMode ? 'border-2 border-dashed border-[var(--c-secondary)]/45' : ''
                  } ${isDraggingThisProg ? 'opacity-50 scale-[0.98]' : ''}`}
                >
                  {isAdmin && arrangeMode && onReorderPrograms && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--c-secondary)]/12 text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1 text-[var(--c-secondary)] cursor-grab active:cursor-grabbing">
                        <GripVertical className="w-3.5 h-3.5" /> Geser Kotak Proker
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={progIdx <= 0}
                          onClick={() =>
                            onReorderPrograms(period.id, moveArrayItem(period.programs, progIdx, progIdx - 1))
                          }
                          className="p-1 rounded-lg bg-white/80 hover:bg-white border theme-border disabled:opacity-35 cursor-pointer"
                          title="Geser ke atas/kiri"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={progIdx >= period.programs.length - 1}
                          onClick={() =>
                            onReorderPrograms(period.id, moveArrayItem(period.programs, progIdx, progIdx + 1))
                          }
                          className="p-1 rounded-lg bg-white/80 hover:bg-white border theme-border disabled:opacity-35 cursor-pointer"
                          title="Geser ke bawah/kanan"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="font-extrabold text-sm break-words">{prog.name}</h4>
                          {linkedProker && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 inline-flex items-center gap-1">
                              <Link2 className="w-2.5 h-2.5" /> Tersinkron
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] theme-muted">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <CalendarIcon className="w-3 h-3 text-[var(--c-secondary)]" />
                            {displayDate || 'Jadwal belum diatur'}
                          </span>
                          {displayQuarter && <span>· {displayQuarter}</span>}
                        </div>
                      </div>
                      {isAdmin && (
                        <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                          {onUpdateProgramTimeline && (
                            <button
                              type="button"
                              onClick={() =>
                                setTimelineModal({
                                  periodId: period.id,
                                  programId: prog.id,
                                  name: prog.name,
                                  startDate: displayStart,
                                  endDate: displayEnd,
                                  quarter: displayQuarter,
                                  prokerId: linkedProker?.id || prog.prokerId || '',
                                })
                              }
                              className="text-[11px] font-bold px-2 py-1 rounded-lg border theme-border hover:bg-black/5 inline-flex items-center gap-1 cursor-pointer"
                              title="Ubah timeline proker ini (ikut berubah di Proker & Kalender)"
                            >
                              <CalendarIcon className="w-3 h-3" /> Timeline
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRoleTitle('');
                              setRolePerson('');
                              setRoleWa('');
                              setRoleModal({ periodId: period.id, programId: prog.id });
                            }}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                          >
                            + Jabatan
                          </button>
                          {onDeleteProgram && (
                            <button
                              type="button"
                              onClick={() => setDeletingProg({ periodId: period.id, program: prog })}
                              className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                              title="Hapus kartu kepanitiaan proker ini"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {onNavigate && linkedProker && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onNavigate('proker')}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-lg border theme-border hover:bg-black/5 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Briefcase className="w-2.5 h-2.5" /> Lihat Proker
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('kalender-dept')}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-lg border theme-border hover:bg-black/5 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CalendarIcon className="w-2.5 h-2.5" /> Lihat Kalender
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    {prog.roles.length === 0 ? (
                      <p className="text-[11px] theme-muted italic px-1 py-2">
                        Belum ada posisi panitia. Klik <strong>+ Jabatan</strong> untuk menambahkan.
                      </p>
                    ) : (
                      prog.roles.map((r, roleIdx) => {
                        const waUrl = toWhatsAppUrl(r.whatsapp);
                        const isDraggingThisRole =
                          dragRole?.periodId === period.id &&
                          dragRole?.progId === prog.id &&
                          dragRole?.roleId === r.id;

                        return (
                          <div
                            key={r.id}
                            draggable={isAdmin && Boolean(onReorderRoles)}
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDragRole({ periodId: period.id, progId: prog.id, roleId: r.id });
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragOver={(e) => {
                              if (
                                dragRole &&
                                dragRole.periodId === period.id &&
                                dragRole.progId === prog.id
                              ) {
                                e.preventDefault();
                                e.stopPropagation();
                                e.dataTransfer.dropEffect = 'move';
                              }
                            }}
                            onDrop={(e) => {
                              if (
                                !dragRole ||
                                dragRole.periodId !== period.id ||
                                dragRole.progId !== prog.id ||
                                dragRole.roleId === r.id
                              ) {
                                return;
                              }
                              e.preventDefault();
                              e.stopPropagation();
                              const fromIdx = prog.roles.findIndex((x) => x.id === dragRole.roleId);
                              if (fromIdx >= 0 && onReorderRoles) {
                                onReorderRoles(
                                  period.id,
                                  prog.id,
                                  moveArrayItem(prog.roles, fromIdx, roleIdx)
                                );
                              }
                              setDragRole(null);
                            }}
                            onDragEnd={() => setDragRole(null)}
                            className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border theme-border bg-black/[0.02] text-xs transition ${
                              isDraggingThisRole ? 'opacity-50' : ''
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              {isAdmin && onReorderRoles && (
                                <GripVertical
                                  className="w-3.5 h-3.5 theme-muted opacity-55 hover:opacity-100 shrink-0 cursor-grab active:cursor-grabbing"
                                  aria-hidden="true"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <span className="font-semibold theme-muted block break-words">
                                  {r.title}
                                </span>
                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 text-[10px] font-bold transition"
                                    title={`Chat WhatsApp ${r.person || r.title}`}
                                  >
                                    <MessageCircle className="w-2.5 h-2.5" />
                                    WA{r.whatsapp && !r.whatsapp.includes('http') ? `: ${r.whatsapp}` : ''}
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap justify-end">
                              {isAdmin ? (
                                <select
                                  value={r.person}
                                  onChange={(e) =>
                                    onAssignRole(period.id, prog.id, r.id, e.target.value)
                                  }
                                  className="px-2.5 py-1 rounded-lg border theme-border bg-transparent text-xs font-semibold max-w-[170px] cursor-pointer"
                                >
                                  <option value="">— Belum Ditunjuk —</option>
                                  {r.person &&
                                    !state.members.some((m) => m.name === r.person) && (
                                      <option value={r.person}>{r.person}</option>
                                    )}
                                  {state.members.map((m) => (
                                    <option key={m.id} value={m.name}>
                                      {m.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className={`font-bold ${r.person ? '' : 'theme-muted italic'}`}>
                                  {r.person || 'Belum ditunjuk'}
                                </span>
                              )}

                              {isAdmin && arrangeMode && onReorderRoles && (
                                <>
                                  <button
                                    type="button"
                                    disabled={roleIdx <= 0}
                                    onClick={() =>
                                      onReorderRoles(
                                        period.id,
                                        prog.id,
                                        moveArrayItem(prog.roles, roleIdx, roleIdx - 1)
                                      )
                                    }
                                    className="p-1 rounded-lg border theme-border hover:bg-black/5 disabled:opacity-35 cursor-pointer"
                                    title="Geser posisi ke atas"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={roleIdx >= prog.roles.length - 1}
                                    onClick={() =>
                                      onReorderRoles(
                                        period.id,
                                        prog.id,
                                        moveArrayItem(prog.roles, roleIdx, roleIdx + 1)
                                      )
                                    }
                                    className="p-1 rounded-lg border theme-border hover:bg-black/5 disabled:opacity-35 cursor-pointer"
                                    title="Geser posisi ke bawah"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </>
                              )}

                              {isAdmin && onUpdateRole && (
                                <button
                                  type="button"
                                  onClick={() => openEditRole(period.id, prog.id, r)}
                                  className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                                  title="Edit posisi, nama & nomor WhatsApp"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}

                              {isAdmin && onDeleteRole && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeletingRole({ periodId: period.id, programId: prog.id, role: r })
                                  }
                                  className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                                  title="Hapus posisi / peran ini"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* Add Period / Proker Modal */}
      <TcModal
        open={periodModal}
        title="Tambah Periode & Proker"
        onClose={() => setPeriodModal(false)}
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => {
              if (!periodLabel.trim() || !progName.trim()) return;
              const linked = selectedLinkProkerId
                ? state.prokers.find((p) => p.id === selectedLinkProkerId)
                : findMatchingProker(state.prokers, { name: progName.trim() });
              onAddPeriod({
                id: uid('c'),
                periodLabel: periodLabel.trim().toUpperCase(),
                programs: [
                  {
                    id: uid('cp'),
                    prokerId: linked?.id,
                    name: progName.trim(),
                    date: linked?.date,
                    startDate: linked?.startDate,
                    endDate: linked?.endDate,
                    quarter: linked?.quarter,
                    roles: [
                      { id: uid('r'), title: 'Ketua Pelaksana', person: linked?.pj || '' },
                      { id: uid('r'), title: 'Sekretaris', person: '' },
                    ],
                  },
                ],
              });
              setPeriodLabel('');
              setProgName('');
              setSelectedLinkProkerId('');
              setPeriodModal(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          {state.prokers.length > 0 && (
            <label className="block space-y-1">
              <span className="font-semibold">Tautkan ke Program Kerja (opsional)</span>
              <select
                value={selectedLinkProkerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedLinkProkerId(id);
                  const pk = state.prokers.find((p) => p.id === id);
                  if (pk) {
                    setProgName(pk.name);
                    if (!periodLabel) setPeriodLabel(pk.quarter.toUpperCase());
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                <option value="">— Buat baru / tanpa tautan —</option>
                {state.prokers.map((pk) => (
                  <option key={pk.id} value={pk.id}>
                    {pk.name} ({pk.quarter})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block space-y-1">
            <span className="font-semibold">Label Periode</span>
            <input
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              placeholder="TRIWULAN IV"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Nama Program Kerja</span>
            <input
              value={progName}
              onChange={(e) => setProgName(e.target.value)}
              placeholder="Contoh: Tax Expo 2027"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </div>
      </TcModal>

      {/* Add Role Modal */}
      <TcModal
        open={!!roleModal}
        title="Tambah Jabatan Panitia"
        onClose={() => setRoleModal(null)}
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setRoleModal(null)}
              className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                if (!roleModal || !roleTitle.trim()) return;
                onAddRole(
                  roleModal.periodId,
                  roleModal.programId,
                  roleTitle.trim(),
                  roleWa.trim(),
                  rolePerson.trim()
                );
                setRoleModal(null);
              }}
              className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Tambahkan
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Nama Jabatan / Posisi *</span>
            <input
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Contoh: PJ Acara"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Nama Panitia (opsional)</span>
            <input
              list="panitia-members-list"
              value={rolePerson}
              onChange={(e) => setRolePerson(e.target.value)}
              placeholder="Pilih pengurus atau ketik nama..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5 text-emerald-700" /> Nomor / Link WhatsApp (opsional)
            </span>
            <input
              value={roleWa}
              onChange={(e) => setRoleWa(e.target.value)}
              placeholder="081234567890 atau https://wa.me/62..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
            {toWhatsAppUrl(roleWa) && (
              <p className="text-[10px] text-emerald-700 font-semibold break-all">
                Link WA aktif: {toWhatsAppUrl(roleWa)}
              </p>
            )}
          </label>
          <datalist id="panitia-members-list">
            {state.members.map((m) => (
              <option key={m.id} value={m.name} />
            ))}
          </datalist>
        </div>
      </TcModal>

      {/* Edit Role Modal (edit title, person, WhatsApp, or delete) */}
      <TcModal
        open={!!editRoleModal}
        title="Edit Posisi / Peran Panitia"
        onClose={() => setEditRoleModal(null)}
        maxWidth="max-w-sm"
        footer={
          <div className="flex items-center justify-between gap-2 w-full">
            {onDeleteRole && editRoleModal ? (
              <button
                type="button"
                onClick={() => {
                  const target = editRoleModal;
                  setEditRoleModal(null);
                  setDeletingRole(target);
                }}
                className="px-3 py-2 rounded-xl border border-[#BA0001]/35 text-[#BA0001] hover:bg-[#BA0001]/10 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Hapus Posisi
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditRoleModal(null)}
                className="px-3.5 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!editRoleModal || !editRoleTitle.trim() || !onUpdateRole) return;
                  onUpdateRole(
                    editRoleModal.periodId,
                    editRoleModal.programId,
                    editRoleModal.role.id,
                    {
                      title: editRoleTitle.trim(),
                      person: editRolePerson.trim(),
                      whatsapp: editRoleWa.trim(),
                    }
                  );
                  setEditRoleModal(null);
                }}
                className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Nama Posisi / Jabatan *</span>
            <input
              value={editRoleTitle}
              onChange={(e) => setEditRoleTitle(e.target.value)}
              placeholder="Contoh: Sekretaris / PJ Acara"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Nama Panitia</span>
            <input
              list="panitia-members-list"
              value={editRolePerson}
              onChange={(e) => setEditRolePerson(e.target.value)}
              placeholder="Pilih pengurus atau ketik nama..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5 text-emerald-700" /> Nomor / Link WhatsApp
            </span>
            <input
              value={editRoleWa}
              onChange={(e) => setEditRoleWa(e.target.value)}
              placeholder="Contoh: 081234567890 atau https://wa.me/62..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
            {editRoleWa.trim() && (
              toWhatsAppUrl(editRoleWa) ? (
                <a
                  href={toWhatsAppUrl(editRoleWa)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold hover:underline break-all"
                >
                  <MessageCircle className="w-3 h-3 shrink-0" />
                  Tes Link WA: {toWhatsAppUrl(editRoleWa)}
                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                </a>
              ) : (
                <p className="text-[10px] text-[#BA0001]">
                  Format nomor WhatsApp belum valid (gunakan minimal 8 digit angka atau tautan wa.me).
                </p>
              )
            )}
          </label>
        </div>
      </TcModal>

      <TcConfirmDialog
        open={Boolean(deletingRole)}
        title="Hapus Posisi Panitia?"
        message={`Hapus posisi "${deletingRole?.role.title || ''}"${
          deletingRole?.role.person ? ` (${deletingRole.role.person})` : ''
        } dari daftar kepanitiaan?`}
        confirmLabel="Hapus Posisi"
        danger
        onCancel={() => setDeletingRole(null)}
        onConfirm={() => {
          if (deletingRole && onDeleteRole) {
            onDeleteRole(deletingRole.periodId, deletingRole.programId, deletingRole.role.id);
          }
          setDeletingRole(null);
        }}
      />

      <TcConfirmDialog
        open={Boolean(deletingProg)}
        title="Hapus Kepanitiaan Proker?"
        message={`Hapus kotak struktur kepanitiaan "${deletingProg?.program.name || ''}" beserta seluruh posisinya?`}
        confirmLabel="Hapus"
        danger
        onCancel={() => setDeletingProg(null)}
        onConfirm={() => {
          if (deletingProg && onDeleteProgram) {
            onDeleteProgram(deletingProg.periodId, deletingProg.program.id);
          }
          setDeletingProg(null);
        }}
      />

      {/* Edit Timeline & Proker Link Modal */}
      <TcModal
        open={!!timelineModal}
        title={`Atur Timeline · ${timelineModal?.name || ''}`}
        onClose={() => setTimelineModal(null)}
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setTimelineModal(null)}
              className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                if (!timelineModal || !onUpdateProgramTimeline) return;
                onUpdateProgramTimeline(timelineModal.periodId, timelineModal.programId, {
                  name: timelineModal.name,
                  startDate: timelineModal.startDate,
                  endDate: timelineModal.endDate,
                  quarter: timelineModal.quarter,
                  prokerId: timelineModal.prokerId || undefined,
                });
                setTimelineModal(null);
              }}
              className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Simpan &amp; Sinkronkan
            </button>
          </>
        }
      >
        {timelineModal && (
          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded-xl bg-[var(--c-secondary)]/10 border border-[var(--c-secondary)]/25 text-[11px] flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 text-[var(--c-secondary)] shrink-0" />
              <span>
                Perubahan di sini otomatis memperbarui menu <strong>Program Kerja</strong> &amp; <strong>Kalender Departemen</strong>.
              </span>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold">Nama Program Kerja</span>
              <input
                value={timelineModal.name}
                onChange={(e) => setTimelineModal({ ...timelineModal, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Terhubung ke Proker</span>
              <select
                value={timelineModal.prokerId}
                onChange={(e) => setTimelineModal({ ...timelineModal, prokerId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                <option value="">— Otomatis berdasarkan nama —</option>
                {state.prokers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.quarter})
                  </option>
                ))}
              </select>
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold">Tanggal Mulai</span>
                <input
                  type="date"
                  value={timelineModal.startDate}
                  onChange={(e) => {
                    const s = e.target.value;
                    setTimelineModal((prev) =>
                      prev
                        ? {
                            ...prev,
                            startDate: s,
                            endDate: !prev.endDate || prev.endDate < s ? s : prev.endDate,
                          }
                        : null
                    );
                  }}
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Tanggal Selesai</span>
                <input
                  type="date"
                  min={timelineModal.startDate || undefined}
                  value={timelineModal.endDate}
                  onChange={(e) => setTimelineModal({ ...timelineModal, endDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold">Periode / Triwulan</span>
              <input
                value={timelineModal.quarter}
                onChange={(e) => setTimelineModal({ ...timelineModal, quarter: e.target.value })}
                placeholder="Contoh: Triwulan 2 (Mei-Ags)"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>
        )}
      </TcModal>
    </div>
  );
}

export function NotulensiView({
  state,
  isAdmin,
  onSaveNotulensi,
  onAddNotulensi,
  onDeleteNotulensi,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onSaveNotulensi: (item: TcNotulensiItem) => void;
  onAddNotulensi: (item: TcNotulensiItem) => void;
  onDeleteNotulensi: (id: string) => void;
}) {
  const [editing, setEditing] = useState<TcNotulensiItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [deleting, setDeleting] = useState<TcNotulensiItem | null>(null);

  return (
    <div className="space-y-4 animate-in">
      {isAdmin && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setIsNew(true);
              setEditing({
                id: uid('n'),
                meeting: `RADEPT ${state.notulensi.length + 1}`,
                date: '',
                topic: '',
                link: '',
                summary: '',
              });
            }}
            className="px-4 py-2 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Notulensi
          </button>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.notulensi.map((n) => (
          <div key={n.id} className="glass-card glass-card-hover p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[var(--c-primary)]/45">
                  {n.meeting}
                </span>
                {isAdmin && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNew(false);
                        setEditing({ ...n });
                      }}
                      className="p-1.5 rounded-lg border border-[var(--c-border-strong)] bg-white hover:bg-black/5 text-[var(--c-secondary)] cursor-pointer"
                      title={`Edit ${n.meeting}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(n)}
                      className="p-1.5 rounded-lg btn-icon-delete cursor-pointer"
                      title={`Hapus ${n.meeting}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
              <p className="text-[11px] theme-muted font-mono">{n.date || 'Tanggal belum diisi'}</p>
              <h4 className="font-bold text-sm">{n.topic || 'Topik rapat belum dicatat'}</h4>
              {n.summary && <p className="text-xs theme-muted leading-relaxed">{n.summary}</p>}
            </div>
            <div className="pt-2 border-t theme-border">
              {n.link ? (
                <a
                  href={safeUrl(n.link)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--c-secondary)] hover:underline"
                >
                  Buka Dokumen Notulensi <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span className="text-[11px] theme-muted italic">Tautan dokumen belum tersedia</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <TcModal
          open={!!editing}
          title={isNew ? 'Tambah Notulensi' : `Edit ${editing.meeting}`}
          onClose={() => setEditing(null)}
          footer={
            <div className="flex items-center justify-between gap-2 w-full">
              {!isNew ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = editing;
                    setEditing(null);
                    setDeleting(target);
                  }}
                  className="px-3.5 py-2 rounded-lg btn-icon-delete text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  if (!editing.meeting.trim()) return;
                  if (isNew) onAddNotulensi(editing);
                  else onSaveNotulensi(editing);
                  setEditing(null);
                }}
                className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
              >
                Simpan
              </button>
            </div>
          }
        >
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold">Nama Rapat</span>
                <input
                  value={editing.meeting}
                  onChange={(e) => setEditing({ ...editing, meeting: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Tanggal</span>
                <input
                  value={editing.date}
                  onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                  placeholder="Contoh: 12 Mar 2027"
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold">Topik Utama</span>
              <input
                value={editing.topic}
                onChange={(e) => setEditing({ ...editing, topic: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Ringkasan Hasil Rapat</span>
              <textarea
                rows={3}
                value={editing.summary}
                onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Link Google Docs / Drive</span>
              <input
                value={editing.link}
                onChange={(e) => setEditing({ ...editing, link: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>
        </TcModal>
      )}

      <TcConfirmDialog
        open={!!deleting}
        title="Hapus Notulensi?"
        message={`Notulensi "${deleting?.meeting || ''}" akan dihapus permanen.`}
        confirmLabel="Hapus"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            onDeleteNotulensi(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}

export function ArsipView({
  state,
  isAdmin,
  driveToken,
  userEmail,
  onConnectDrive,
  onDriveTokenExpired,
  onSaveGuide,
  onAddPeriod,
  onSaveItem,
  onDeleteItem,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  driveToken: string | null;
  userEmail: string;
  onConnectDrive: () => Promise<string | null>;
  onDriveTokenExpired: () => void;
  onSaveGuide: (guide: TcGuide, isNew: boolean) => void;
  onAddPeriod: (period: TcArchivePeriod) => void;
  onSaveItem: (periodId: string, item: TcArchiveItem, isNew: boolean) => void;
  onDeleteItem: (periodId: string, itemId: string) => void;
  onToast: ToastFn;
}) {
  const [guideEdit, setGuideEdit] = useState<{ data: TcGuide; isNew: boolean } | null>(null);
  const [periodModal, setPeriodModal] = useState(false);
  const [periodTitle, setPeriodTitle] = useState('');
  const [itemEdit, setItemEdit] = useState<{ periodId: string; item: TcArchiveItem; isNew: boolean } | null>(null);
  const [deletingItem, setDeletingItem] = useState<{ periodId: string; item: TcArchiveItem } | null>(null);

  // Per-archive-proker LPJ & Dokumentasi modal states
  const [lpjTarget, setLpjTarget] = useState<{
    periodId: string;
    itemId: string;
    lpjUrl: string;
    lpjNotes: string;
    label: string;
  } | null>(null);
  const [docsTarget, setDocsTarget] = useState<{ periodId: string; itemId: string } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);

  const liveDocsItem = useMemo(() => {
    if (!docsTarget) return null;
    const period = state.archivePeriods.find((p) => p.id === docsTarget.periodId);
    const item = period?.items.find((x) => x.id === docsTarget.itemId);
    return item ? { periodId: docsTarget.periodId, item } : null;
  }, [state.archivePeriods, docsTarget]);

  const docsProkerAdapter: TcProker | null = liveDocsItem
    ? {
        id: liveDocsItem.item.id,
        name: liveDocsItem.item.label,
        fullName: liveDocsItem.item.name,
        desc: liveDocsItem.item.docsNotes || '',
        output: '',
        quarter: '',
        category: 'Triwulan',
        date: '',
        location: '',
        funding: '',
        pj: '',
        link: liveDocsItem.item.url,
        status: 'Arsip',
        note: '',
        driveFolderUrl: liveDocsItem.item.docsUrl || '',
        images: liveDocsItem.item.images || [],
      }
    : null;

  return (
    <div className="space-y-6 animate-in">
      {/* Panduan Adminkeu */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-base">Panduan Resmi Adminkeu TC</h3>
            <p className="text-xs theme-muted">SOP administrasi, surat menyurat, dan keuangan departemen</p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() =>
                setGuideEdit({
                  isNew: true,
                  data: { id: uid('g'), title: '', desc: '', url: '', tag: 'Panduan' },
                })
              }
              className="px-3.5 py-1.5 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Panduan
            </button>
          )}
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {state.guides.map((g) => (
            <div key={g.id} className="glass-card p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[var(--c-primary)]/45">
                    {g.tag}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setGuideEdit({ isNew: false, data: { ...g } })}
                      className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <h4 className="font-bold text-sm">{g.title}</h4>
                <p className="text-xs theme-muted mt-1">{g.desc}</p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t theme-border">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyToClipboard(g.url);
                    onToast(ok ? 'Tautan disalin!' : 'Gagal menyalin.', ok ? 'success' : 'error');
                  }}
                  className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Salin Link
                </button>
                {g.url && (
                  <a
                    href={safeUrl(g.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 rounded-xl btn-primary text-xs font-bold flex items-center gap-1"
                  >
                    Buka <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Arsip Periode Sebelumnya */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-base">Arsip Mastersheet Periode Sebelumnya</h3>
            <p className="text-xs theme-muted">Kumpulan mastersheet, LPJ, dan dokumentasi setiap proker lintas kepengurusan</p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setPeriodModal(true)}
              className="px-3.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Periode Arsip
            </button>
          )}
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          {state.archivePeriods.map((period) => (
            <div key={period.id} className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-extrabold text-sm">{period.title}</h4>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      setItemEdit({
                        periodId: period.id,
                        isNew: true,
                        item: { id: uid('ar'), name: '', label: '', url: '', lpjUrl: '', lpjNotes: '', docsUrl: '', docsNotes: '', images: [] },
                      })
                    }
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                  >
                    + Proker / Item
                  </button>
                )}
              </div>
              <div className="space-y-2.5">
                {period.items.length === 0 ? (
                  <p className="text-xs theme-muted py-2 text-center">Belum ada item proker di periode ini.</p>
                ) : (
                  period.items.map((it) => {
                    const hasLpj = Boolean(it.lpjUrl || it.lpjNotes);
                    const hasDocs = Boolean(it.docsUrl || (it.images && it.images.length > 0));
                    const imgCount = (it.images || []).length;
                    return (
                      <div
                        key={it.id}
                        className="p-3.5 rounded-xl border theme-border bg-black/[0.02] text-xs space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold truncate">{it.label}</p>
                            {it.name && <p className="text-[11px] theme-muted truncate">{it.name}</p>}
                          </div>
                          {isAdmin && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setItemEdit({ periodId: period.id, isNew: false, item: { ...it } })}
                                className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                                title="Edit arsip proker"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingItem({ periodId: period.id, item: it })}
                                className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                                title="Hapus item arsip"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Sub-menus for each archive proker: Mastersheet, LPJ, Dokumentasi */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {it.url ? (
                            <a
                              href={safeUrl(it.url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-lg btn-secondary font-bold text-[11px] inline-flex items-center gap-1"
                            >
                              Mastersheet <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg border border-dashed theme-border text-[11px] theme-muted">
                              Mastersheet belum diisi
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setLpjTarget({
                                periodId: period.id,
                                itemId: it.id,
                                label: it.label,
                                lpjUrl: it.lpjUrl || '',
                                lpjNotes: it.lpjNotes || '',
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                              hasLpj
                                ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 hover:bg-emerald-500/18'
                                : 'theme-border hover:bg-black/5'
                            }`}
                          >
                            <FileText className="w-3 h-3" />
                            LPJ
                          </button>

                          <button
                            type="button"
                            onClick={() => setDocsTarget({ periodId: period.id, itemId: it.id })}
                            className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                              hasDocs
                                ? 'border-[var(--c-secondary)]/35 bg-[var(--c-secondary)]/12 text-[var(--c-secondary)] hover:bg-[var(--c-secondary)]/18'
                                : 'theme-border hover:bg-black/5'
                            }`}
                          >
                            <FolderOpen className="w-3 h-3" />
                            Dokumentasi
                            {imgCount > 0 && (
                              <span className="text-[10px] opacity-80">({imgCount})</span>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Guide Modal */}
      {guideEdit && (
        <TcModal
          open={!!guideEdit}
          title={guideEdit.isNew ? 'Tambah Panduan' : 'Edit Panduan'}
          onClose={() => setGuideEdit(null)}
          footer={
            <button
              type="button"
              onClick={() => {
                if (!guideEdit.data.title.trim()) return;
                onSaveGuide(guideEdit.data, guideEdit.isNew);
                setGuideEdit(null);
              }}
              className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Simpan
            </button>
          }
        >
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold">Judul</span>
              <input
                value={guideEdit.data.title}
                onChange={(e) => setGuideEdit({ ...guideEdit, data: { ...guideEdit.data, title: e.target.value } })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Tag</span>
              <input
                value={guideEdit.data.tag}
                onChange={(e) => setGuideEdit({ ...guideEdit, data: { ...guideEdit.data, tag: e.target.value } })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Deskripsi</span>
              <textarea
                rows={2}
                value={guideEdit.data.desc}
                onChange={(e) => setGuideEdit({ ...guideEdit, data: { ...guideEdit.data, desc: e.target.value } })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">URL Tautan</span>
              <input
                value={guideEdit.data.url}
                onChange={(e) => setGuideEdit({ ...guideEdit, data: { ...guideEdit.data, url: e.target.value } })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>
        </TcModal>
      )}

      {/* Period Modal */}
      <TcModal
        open={periodModal}
        title="Tambah Periode Arsip"
        onClose={() => setPeriodModal(false)}
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => {
              if (!periodTitle.trim()) return;
              onAddPeriod({ id: uid('ap'), title: periodTitle.trim(), items: [] });
              setPeriodTitle('');
              setPeriodModal(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan
          </button>
        }
      >
        <label className="block space-y-1 text-xs">
          <span className="font-semibold">Judul Periode</span>
          <input
            value={periodTitle}
            onChange={(e) => setPeriodTitle(e.target.value)}
            placeholder="Arsip Periode 2026–2027"
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </label>
      </TcModal>

      {/* Archive Item Modal */}
      {itemEdit && (
        <TcModal
          open={!!itemEdit}
          title={itemEdit.isNew ? 'Tambah Item Arsip' : 'Edit Item Arsip'}
          onClose={() => setItemEdit(null)}
          maxWidth="max-w-md"
          footer={
            <button
              type="button"
              onClick={() => {
                if (!itemEdit.item.label.trim()) return;
                onSaveItem(itemEdit.periodId, itemEdit.item, itemEdit.isNew);
                setItemEdit(null);
              }}
              className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Simpan
            </button>
          }
        >
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold">Nama Program / Folder</span>
              <input
                value={itemEdit.item.label}
                onChange={(e) => setItemEdit({ ...itemEdit, item: { ...itemEdit.item, label: e.target.value } })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Keterangan Singkat</span>
              <input
                value={itemEdit.item.name}
                onChange={(e) => setItemEdit({ ...itemEdit, item: { ...itemEdit.item, name: e.target.value } })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">URL Mastersheet / Folder Utama</span>
              <input
                value={itemEdit.item.url}
                onChange={(e) => setItemEdit({ ...itemEdit, item: { ...itemEdit.item, url: e.target.value } })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">URL LPJ Proker</span>
              <input
                value={itemEdit.item.lpjUrl || ''}
                onChange={(e) => setItemEdit({ ...itemEdit, item: { ...itemEdit.item, lpjUrl: e.target.value } })}
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">URL Folder Dokumentasi (Google Drive)</span>
              <input
                value={itemEdit.item.docsUrl || ''}
                onChange={(e) => setItemEdit({ ...itemEdit, item: { ...itemEdit.item, docsUrl: e.target.value } })}
                placeholder="https://drive.google.com/drive/folders/..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>
        </TcModal>
      )}

      {/* LPJ Modal */}
      {lpjTarget && (
        <TcModal
          open={!!lpjTarget}
          title={`LPJ · ${lpjTarget.label}`}
          onClose={() => setLpjTarget(null)}
          maxWidth="max-w-lg"
          footer={
            <>
              <button
                type="button"
                onClick={() => setLpjTarget(null)}
                className="px-4 py-2 rounded-xl border theme-border text-xs font-semibold hover:bg-black/5 cursor-pointer"
              >
                {isAdmin ? 'Batal' : 'Tutup'}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const period = state.archivePeriods.find((p) => p.id === lpjTarget.periodId);
                    const original = period?.items.find((x) => x.id === lpjTarget.itemId);
                    if (original) {
                      onSaveItem(
                        lpjTarget.periodId,
                        {
                          ...original,
                          lpjUrl: lpjTarget.lpjUrl.trim(),
                          lpjNotes: lpjTarget.lpjNotes.trim(),
                        },
                        false
                      );
                    }
                    setLpjTarget(null);
                  }}
                  className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
                >
                  Simpan LPJ
                </button>
              )}
            </>
          }
        >
          {!isAdmin && !lpjTarget.lpjUrl && !lpjTarget.lpjNotes ? (
            <div className="p-6 text-center text-xs theme-muted rounded-2xl border theme-border bg-black/[0.02]">
              Belum ada tautan atau catatan LPJ untuk <strong>{lpjTarget.label}</strong>.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold">Tautan Dokumen LPJ (Google Drive / PDF)</span>
                <div className="flex gap-2">
                  <input
                    disabled={!isAdmin}
                    value={lpjTarget.lpjUrl}
                    onChange={(e) => setLpjTarget({ ...lpjTarget, lpjUrl: e.target.value })}
                    placeholder="https://drive.google.com/..."
                    className="flex-1 px-3 py-2 rounded-xl border theme-border bg-transparent disabled:opacity-75"
                  />
                  {lpjTarget.lpjUrl && (
                    <a
                      href={safeUrl(lpjTarget.lpjUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl btn-secondary font-bold flex items-center gap-1 shrink-0"
                    >
                      Buka <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </label>
              {lpjTarget.lpjUrl && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyToClipboard(lpjTarget.lpjUrl);
                    onToast(ok ? 'Tautan LPJ disalin!' : 'Gagal menyalin.', ok ? 'success' : 'error');
                  }}
                  className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Salin Link LPJ
                </button>
              )}
              <label className="block space-y-1">
                <span className="font-semibold">Catatan LPJ (Status, Realisasi Dana, Revisi, dll.)</span>
                <textarea
                  disabled={!isAdmin}
                  rows={4}
                  value={lpjTarget.lpjNotes}
                  onChange={(e) => setLpjTarget({ ...lpjTarget, lpjNotes: e.target.value })}
                  placeholder="Contoh: LPJ final sudah disetujui SC & BPH inti. Total realisasi Rp1.850.000..."
                  className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent disabled:opacity-75"
                />
              </label>
            </div>
          )}
        </TcModal>
      )}

      {/* Dokumentasi Google Drive Modal (reuses ProkerDocsDriveModal) */}
      <ProkerDocsDriveModal
        open={!!docsProkerAdapter}
        proker={docsProkerAdapter}
        isAdmin={isAdmin}
        driveToken={driveToken}
        userEmail={userEmail}
        onConnectDrive={onConnectDrive}
        onDriveTokenExpired={onDriveTokenExpired}
        onUpdateProker={(updated) => {
          if (!liveDocsItem) return;
          onSaveItem(
            liveDocsItem.periodId,
            {
              ...liveDocsItem.item,
              docsUrl: updated.driveFolderUrl || '',
              images: updated.images || [],
            },
            false
          );
        }}
        onPreviewImage={(url, caption) => setLightboxImage({ url, caption })}
        onClose={() => setDocsTarget(null)}
        onToast={onToast}
      />

      <ProkerImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

      <TcConfirmDialog
        open={!!deletingItem}
        title="Hapus Item Arsip?"
        message={`Hapus "${deletingItem?.item.label || ''}" dari periode arsip ini?`}
        confirmLabel="Hapus Item"
        danger
        onCancel={() => setDeletingItem(null)}
        onConfirm={() => {
          if (deletingItem) onDeleteItem(deletingItem.periodId, deletingItem.item.id);
          setDeletingItem(null);
        }}
      />
    </div>
  );
}

/* ==================== CUSTOM DYNAMIC PAGE VIEWS ==================== */

export function CustomTableView({
  menu,
  data,
  isAdmin,
  onChange,
  onToast,
}: {
  menu: TcMenuItem;
  data: TcCustomTableData;
  isAdmin: boolean;
  onChange: (next: TcCustomPageData) => void;
  onToast: ToastFn;
}) {
  const [colDraft, setColDraft] = useState('');

  const addRow = () => {
    onChange({
      ...data,
      rows: [...data.rows, { id: uid('row'), data: data.columns.map(() => '') }],
    });
  };

  const addCol = () => {
    const label = colDraft.trim();
    if (!label) return;
    onChange({
      columns: [...data.columns, label],
      rows: data.rows.map((r) => ({ ...r, data: [...r.data, ''] })),
    });
    setColDraft('');
  };

  return (
    <div className="space-y-4 animate-in">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="theme-muted">{data.rows.length} baris · {data.columns.length} kolom</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              downloadCSV(`${menu.id}.csv`, data.columns, data.rows.map((r) => r.data));
              onToast('CSV berhasil diunduh.', 'success');
            }}
            className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          {isAdmin && (
            <>
              <input
                value={colDraft}
                onChange={(e) => setColDraft(e.target.value)}
                placeholder="Nama kolom baru..."
                className="px-3 py-1.5 rounded-xl border theme-border bg-transparent w-36"
              />
              <button
                type="button"
                onClick={addCol}
                className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold cursor-pointer"
              >
                + Kolom
              </button>
              <button
                type="button"
                onClick={addRow}
                className="px-3 py-1.5 rounded-xl btn-secondary font-bold cursor-pointer"
              >
                + Baris
              </button>
            </>
          )}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="uppercase text-[10px] tracking-wider">
            <tr>
              {data.columns.map((c, idx) => (
                <th key={idx} className="py-3 px-4">{c}</th>
              ))}
              {isAdmin && <th className="py-3 px-3 w-12 text-center">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {data.rows.length === 0 ? (
              <tr>
                <td colSpan={data.columns.length + (isAdmin ? 1 : 0)} className="py-8 text-center theme-muted">
                  Belum ada data. {isAdmin ? 'Klik "+ Baris" untuk menambahkan.' : ''}
                </td>
              </tr>
            ) : (
              data.rows.map((r) => (
                <tr key={r.id}>
                  {data.columns.map((_, ci) => {
                    const val = r.data[ci] || '';
                    return (
                      <td key={ci} className="py-2 px-3">
                        {isAdmin ? (
                          <input
                            value={val}
                            onChange={(e) => {
                              const nextRows = data.rows.map((row) =>
                                row.id === r.id
                                  ? { ...row, data: row.data.map((v, i) => (i === ci ? e.target.value : v)) }
                                  : row
                              );
                              onChange({ ...data, rows: nextRows });
                            }}
                            className="w-full px-2 py-1 rounded-md border border-[#D2CEE0] focus:border-[#5B38B5] bg-white focus:outline-none"
                          />
                        ) : /^https?:\/\//i.test(val.trim()) ? (
                          <a
                            href={safeUrl(val)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--c-secondary)] font-semibold hover:underline inline-flex items-center gap-1"
                          >
                            Buka Tautan <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          val || '-'
                        )}
                      </td>
                    );
                  })}
                  {isAdmin && (
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => onChange({ ...data, rows: data.rows.filter((x) => x.id !== r.id) })}
                        className="p-1.5 rounded-lg btn-icon-delete cursor-pointer"
                        title="Hapus baris"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}

export function CustomCardsView({
  data,
  isAdmin,
  onChange,
}: {
  data: TcCustomCardsData;
  isAdmin: boolean;
  onChange: (next: TcCustomPageData) => void;
}) {
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ id: '', title: '', tag: 'Referensi', desc: '', url: '' });

  return (
    <div className="space-y-4 animate-in">
      {isAdmin && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setForm({ id: uid('card'), title: '', tag: 'Referensi', desc: '', url: '' });
              setModal(true);
            }}
            className="px-4 py-2 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Kartu
          </button>
        </div>
      )}
      {data.cards.length === 0 ? (
        <div className="glass-card p-10 text-center text-sm theme-muted">Belum ada kartu pada halaman ini.</div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.cards.map((c) => (
            <div key={c.id} className="glass-card p-5 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--c-primary)]/45">
                    {c.tag}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onChange({ cards: data.cards.filter((x) => x.id !== c.id) })}
                      className="p-1 text-[#BA0001] hover:bg-[#BA0001]/10 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <h4 className="font-bold text-sm">{c.title}</h4>
                <p className="text-xs theme-muted">{c.desc}</p>
              </div>
              {c.url && (
                <a
                  href={safeUrl(c.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--c-secondary)] hover:underline pt-2 border-t theme-border"
                >
                  Buka Tautan <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      <TcModal
        open={modal}
        title="Tambah Kartu Baru"
        onClose={() => setModal(false)}
        footer={
          <button
            type="button"
            onClick={() => {
              if (!form.title.trim()) return;
              onChange({ cards: [...data.cards, form] });
              setModal(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Judul kartu"
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
          <input
            value={form.tag}
            onChange={(e) => setForm({ ...form, tag: e.target.value })}
            placeholder="Kategori / Tag"
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
          <textarea
            rows={2}
            value={form.desc}
            onChange={(e) => setForm({ ...form, desc: e.target.value })}
            placeholder="Deskripsi singkat..."
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
          <input
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
        </div>
      </TcModal>
    </div>
  );
}

export function CustomNotesView({
  data,
  isAdmin,
  onChange,
}: {
  data: TcCustomNotesData;
  isAdmin: boolean;
  onChange: (next: TcCustomPageData) => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  return (
    <div className="space-y-4 animate-in">
      {isAdmin && (
        <div className="glass-card p-4 space-y-2 text-xs">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul catatan atau tugas..."
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
          />
          <div className="flex gap-2">
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Detail singkat (opsional)..."
              className="flex-1 px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
            <button
              type="button"
              onClick={() => {
                if (!title.trim()) return;
                onChange({ notes: [{ id: uid('note'), title: title.trim(), body: body.trim(), done: false }, ...data.notes] });
                setTitle('');
                setBody('');
              }}
              className="px-4 py-2 rounded-xl btn-secondary font-bold cursor-pointer"
            >
              Tambah
            </button>
          </div>
        </div>
      )}
      <div className="space-y-2.5">
        {data.notes.length === 0 ? (
          <div className="glass-card p-10 text-center text-sm theme-muted">Belum ada catatan atau checklist.</div>
        ) : (
          data.notes.map((n) => (
            <div key={n.id} className="glass-card p-4 flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    notes: data.notes.map((x) => (x.id === n.id ? { ...x, done: !x.done } : x)),
                  })
                }
                className="flex items-start gap-3 text-left flex-1 cursor-pointer"
              >
                {n.done ? (
                  <CheckSquare className="w-4 h-4 text-[var(--c-secondary)] shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 theme-muted shrink-0 mt-0.5" />
                )}
                <div>
                  <p className={`text-sm font-bold ${n.done ? 'line-through opacity-55' : ''}`}>{n.title}</p>
                  {n.body && <p className="text-xs theme-muted mt-0.5">{n.body}</p>}
                </div>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onChange({ notes: data.notes.filter((x) => x.id !== n.id) })}
                  className="p-1.5 text-[#BA0001] hover:bg-[#BA0001]/10 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function CustomEmbedView({
  data,
  isAdmin,
  onChange,
}: {
  data: TcCustomEmbedData;
  isAdmin: boolean;
  onChange: (next: TcCustomPageData) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(data);

  return (
    <div className="space-y-4 animate-in">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="theme-muted">{data.caption || 'Tampilan halaman embed eksternal'}</p>
        <div className="flex gap-2">
          {data.openUrl && (
            <a
              href={safeUrl(data.openUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1"
            >
              <Link2 className="w-3.5 h-3.5" /> Buka Asli
            </a>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setForm(data);
                setEditing(true);
              }}
              className="px-3 py-1.5 rounded-xl btn-secondary font-bold cursor-pointer"
            >
              Atur Embed
            </button>
          )}
        </div>
      </div>

      {data.embedUrl ? (
        <div className="glass-card overflow-hidden">
          <iframe
            src={safeUrl(data.embedUrl)}
            title={data.caption || 'Embed'}
            className="w-full h-[68vh] border-0 bg-white"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="glass-card p-12 text-center text-sm theme-muted">
          Belum ada URL embed. {isAdmin ? 'Klik "Atur Embed" untuk menyematkan Google Sheets, Canva, atau Drive.' : ''}
        </div>
      )}

      <TcModal
        open={editing}
        title="Konfigurasi Embed Iframe"
        onClose={() => setEditing(false)}
        footer={
          <button
            type="button"
            onClick={() => {
              onChange(form);
              setEditing(false);
            }}
            className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan Embed
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">URL Embed (Iframe Src)</span>
            <input
              value={form.embedUrl}
              onChange={(e) => setForm({ ...form, embedUrl: e.target.value })}
              placeholder="https://docs.google.com/..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">URL Buka Langsung (Opsional)</span>
            <input
              value={form.openUrl}
              onChange={(e) => setForm({ ...form, openUrl: e.target.value })}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Keterangan</span>
            <input
              value={form.caption}
              onChange={(e) => setForm({ ...form, caption: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </div>
      </TcModal>
    </div>
  );
}
