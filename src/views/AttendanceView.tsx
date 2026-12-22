import { useEffect, useState } from 'react';
import { Download, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import type { AttendanceRecord, AttendanceStatus, Meeting, Member } from '../types';
import {
  deleteMeeting,
  fetchAttendance,
  saveAttendanceEntry,
  saveMeeting,
} from '../lib/dataService';
import {
  exportToCsv,
  formatDateId,
  formatPeriodLabel,
  LABEL_MAP,
  LIMITS,
  todayIso,
} from '../lib/validation';
import {
  btnOutlineCls,
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmDialog,
  EmptyState,
  Field,
  inputCls,
  Modal,
  SectionHeader,
  statusColorText,
} from '../components/UiPrimitives';

const STATUS_LIST: AttendanceStatus[] = ['hadir', 'izin', 'sakit', 'alpa'];

export function AttendanceView({
  meetings,
  members,
  activePeriodId,
  periods,
  isEditUnlocked,
  readOnlyArchive = false,
  onChanged,
  onToast,
}: {
  meetings: Meeting[];
  members: Member[];
  activePeriodId: string;
  periods: string[];
  isEditUnlocked: boolean;
  readOnlyArchive?: boolean;
  onChanged: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const canEdit = isEditUnlocked && !readOnlyArchive;
  const periodMeetings = meetings
    .filter((m) => m.periodId === activePeriodId)
    .sort((a, b) => b.meetingDate.localeCompare(a.meetingDate));
  const periodMembers = members.filter((m) => m.periodId === activePeriodId);

  const [selectedMeetingId, setSelectedMeetingId] = useState<string>('');
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loadingAtt, setLoadingAtt] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Meeting | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    meetingDate: todayIso(),
    location: '',
    summary: '',
    minutesUrl: '',
    periodId: activePeriodId,
  });

  const activeMeeting =
    periodMeetings.find((m) => m.id === selectedMeetingId) || periodMeetings[0] || null;

  useEffect(() => {
    if (!activeMeeting) {
      setAttendance([]);
      return;
    }
    let alive = true;
    setLoadingAtt(true);
    fetchAttendance(activeMeeting.id)
      .then((rows) => {
        if (alive) setAttendance(rows);
      })
      .catch(() => {
        if (alive) onToast('error', 'Gagal memuat daftar hadir rapat.');
      })
      .finally(() => {
        if (alive) setLoadingAtt(false);
      });
    return () => {
      alive = false;
    };
  }, [activeMeeting?.id]);

  const attendanceMap = new Map(attendance.map((a) => [a.id, a]));

  const rowsToShow = periodMembers.map((m) => ({
    memberId: m.id,
    memberName: m.name,
    division: m.division,
    record: attendanceMap.get(m.id),
  }));

  // Also include historical attendance rows whose member may have been removed
  for (const rec of attendance) {
    if (!periodMembers.some((m) => m.id === rec.id)) {
      rowsToShow.push({
        memberId: rec.id,
        memberName: rec.memberName,
        division: rec.division,
        record: rec,
      });
    }
  }

  const counts = STATUS_LIST.reduce(
    (acc, st) => {
      acc[st] = rowsToShow.filter((r) => r.record?.status === st).length;
      return acc;
    },
    { hadir: 0, izin: 0, sakit: 0, alpa: 0 }
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      meetingDate: todayIso(),
      location: '',
      summary: '',
      minutesUrl: '',
      periodId: activePeriodId,
    });
    setModalOpen(true);
  };

  const openEdit = (m: Meeting) => {
    setEditing(m);
    setForm({
      title: m.title,
      meetingDate: m.meetingDate,
      location: m.location,
      summary: m.summary,
      minutesUrl: m.minutesUrl,
      periodId: m.periodId,
    });
    setModalOpen(true);
  };

  const handleSaveMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.meetingDate) {
      onToast('error', 'Judul rapat dan tanggal wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const id = await saveMeeting(form, editing?.id);
      setModalOpen(false);
      await onChanged();
      setSelectedMeetingId(id);
      onToast('success', editing ? 'Data radept diperbarui.' : 'Sesi radept baru dibuat.');
    } catch {
      onToast('error', 'Gagal menyimpan sesi rapat.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMeeting = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteMeeting(deleteTarget.id);
      setDeleteTarget(null);
      await onChanged();
      onToast('success', 'Sesi rapat dihapus.');
    } catch {
      onToast('error', 'Gagal menghapus sesi rapat.');
    } finally {
      setBusy(false);
    }
  };

  const handleMark = async (
    memberId: string,
    memberName: string,
    division: string,
    status: AttendanceStatus,
    note?: string
  ) => {
    if (!activeMeeting) return;
    const prev = attendanceMap.get(memberId);
    try {
      await saveAttendanceEntry(
        activeMeeting.id,
        memberId,
        {
          memberName,
          division,
          status,
          note: note !== undefined ? note : prev?.note || '',
        },
        Boolean(prev)
      );
      const updated = await fetchAttendance(activeMeeting.id);
      setAttendance(updated);
    } catch {
      onToast('error', 'Gagal menyimpan status presensi.');
    }
  };

  const handleExport = () => {
    if (!activeMeeting) return;
    exportToCsv(
      `presensi-${activeMeeting.meetingDate}.csv`,
      ['Nama', 'Divisi', 'Status', 'Keterangan'],
      rowsToShow.map((r) => [
        r.memberName,
        r.division,
        r.record ? LABEL_MAP.attendanceStatus[r.record.status] : 'Belum dicatat',
        r.record?.note || '',
      ])
    );
  };

  return (
    <div className="space-y-6">
      {!readOnlyArchive && (
        <SectionHeader
          title="Presensi Radept"
          description={`Pencatatan kehadiran rapat departemen, notulensi, dan rekap otomatis periode ${formatPeriodLabel(activePeriodId)}.`}
          actions={
            <>
              {activeMeeting && (
                <button type="button" onClick={handleExport} className={btnOutlineCls}>
                  <Download className="w-4 h-4" />
                  Ekspor CSV
                </button>
              )}
              {canEdit && (
                <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                  <Plus className="w-4 h-4" />
                  Buat Sesi Radept
                </button>
              )}
            </>
          }
        />
      )}

      {periodMeetings.length === 0 ? (
        <EmptyState
          title="Belum ada sesi rapat departemen"
          description="Buat sesi Radept pertama untuk mulai mencatat daftar hadir dan menautkan notulensi."
          action={
            canEdit ? (
              <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                Buat Sesi Radept
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Meeting list */}
          <div className="lg:col-span-4 bg-white border border-[#E5DDF0] rounded-xl overflow-hidden divide-y divide-[#E5DDF0]">
            {periodMeetings.map((m) => {
              const selected = activeMeeting?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMeetingId(m.id)}
                  className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                    selected ? 'bg-[#F3EEF9]' : 'hover:bg-[#FAF8FC]'
                  }`}
                >
                  <p className="text-xs font-mono tabular-nums text-[#6D28D9]">
                    {formatDateId(m.meetingDate, true)}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#231932]">{m.title}</p>
                  {m.location && <p className="text-xs text-[#6E6084] mt-0.5">{m.location}</p>}
                </button>
              );
            })}
          </div>

          {/* Attendance sheet */}
          {activeMeeting && (
            <div className="lg:col-span-8 bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-[#E5DDF0] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#6E6084]">
                    <span className="font-mono tabular-nums">{formatDateId(activeMeeting.meetingDate)}</span>
                    {activeMeeting.location && ` · ${activeMeeting.location}`}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-[#231932]">{activeMeeting.title}</h2>
                  {activeMeeting.summary && (
                    <p className="mt-1.5 text-sm text-[#4A3E5D] leading-relaxed">{activeMeeting.summary}</p>
                  )}
                  {activeMeeting.minutesUrl && (
                    <a
                      href={activeMeeting.minutesUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6]"
                    >
                      Buka Notulensi
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(activeMeeting)}
                      aria-label="Ubah sesi rapat"
                      className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(activeMeeting)}
                      aria-label="Hapus sesi rapat"
                      className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Compact summary */}
              <div className="grid grid-cols-4 border-b border-[#E5DDF0] bg-[#FAF8FC] divide-x divide-[#E5DDF0] text-center">
                {STATUS_LIST.map((st) => (
                  <div key={st} className="py-3 px-2">
                    <p className="text-[11px] text-[#6E6084]">{LABEL_MAP.attendanceStatus[st]}</p>
                    <p className={`text-base font-mono tabular-nums font-semibold mt-0.5 ${statusColorText(st)}`}>
                      {counts[st]}
                    </p>
                  </div>
                ))}
              </div>

              {loadingAtt ? (
                <div className="px-6 py-10 text-center text-sm text-[#6E6084]">Memuat presensi...</div>
              ) : rowsToShow.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-[#6E6084]">
                  Belum ada anggota pada periode ini. Tambahkan data member terlebih dahulu.
                </div>
              ) : (
                <div className="divide-y divide-[#E5DDF0]">
                  {rowsToShow.map((row) => (
                    <div
                      key={row.memberId}
                      className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#231932] truncate">{row.memberName}</p>
                        <p className="text-xs text-[#6E6084]">
                          {row.division}
                          {row.record?.note && ` · ${row.record.note}`}
                        </p>
                      </div>
                      {canEdit ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {STATUS_LIST.map((st) => {
                            const active = row.record?.status === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleMark(row.memberId, row.memberName, row.division, st)}
                                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                                    : 'bg-white text-[#4A3E5D] border-[#E5DDF0] hover:bg-[#F3EEF9]'
                                }`}
                              >
                                {LABEL_MAP.attendanceStatus[st]}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className={`text-xs ${row.record ? statusColorText(row.record.status) : 'text-[#6E6084]'}`}>
                          {row.record ? LABEL_MAP.attendanceStatus[row.record.status] : 'Belum dicatat'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Sesi Radept' : 'Buat Sesi Radept Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveMeeting} className="space-y-4">
          <Field label="Judul Rapat" required>
            <input
              type="text"
              required
              maxLength={LIMITS.title}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Radept #5 — Evaluasi Semester"
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Tanggal Rapat" required>
              <input
                type="date"
                required
                value={form.meetingDate}
                onChange={(e) => setForm({ ...form, meetingDate: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Periode">
              <select
                value={form.periodId}
                onChange={(e) => setForm({ ...form, periodId: e.target.value })}
                className={inputCls}
              >
                {periods.map((p) => (
                  <option key={p} value={p}>
                    {formatPeriodLabel(p)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Lokasi / Tautan Meet">
            <input
              type="text"
              maxLength={LIMITS.location}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Ringkasan Pembahasan">
            <textarea
              rows={3}
              maxLength={LIMITS.meetingSummary}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Tautan Notulensi">
            <input
              type="url"
              maxLength={LIMITS.url}
              value={form.minutesUrl}
              onChange={(e) => setForm({ ...form, minutesUrl: e.target.value })}
              placeholder="https://docs.google.com/..."
              className={inputCls}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Batal
            </button>
            <button type="submit" disabled={busy} className={btnPrimaryCls}>
              {busy ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Sesi Radept"
        message={`Hapus sesi "${deleteTarget?.title || ''}" dari daftar rapat?`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteMeeting}
      />
    </div>
  );
}
