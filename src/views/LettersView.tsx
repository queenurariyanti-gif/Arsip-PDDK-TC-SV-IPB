import { useState } from 'react';
import { Copy, Download, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Letter, LetterTrackerStatus, LetterType } from '../types';
import { deleteLetter, saveLetter } from '../lib/dataService';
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

const TRACKER_STAGES: LetterTrackerStatus[] = ['draft', 'review', 'ttd', 'terkirim', 'diarsipkan'];

export function LettersView({
  mode,
  letters,
  activePeriodId,
  periods,
  isEditUnlocked,
  readOnlyArchive = false,
  onChanged,
  onToast,
}: {
  mode: 'list' | 'tracker';
  letters: Letter[];
  activePeriodId: string;
  periods: string[];
  isEditUnlocked: boolean;
  readOnlyArchive?: boolean;
  onChanged: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const canEdit = isEditUnlocked && !readOnlyArchive;
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | LetterType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | LetterTrackerStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Letter | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Letter | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    letterNumber: '',
    type: 'keluar' as LetterType,
    subject: '',
    counterparty: '',
    letterDate: todayIso(),
    dueDate: '',
    periodId: activePeriodId,
    trackerStatus: 'draft' as LetterTrackerStatus,
    pic: '',
    notes: '',
    fileUrl: '',
  });

  const periodLetters = letters
    .filter((l) => l.periodId === activePeriodId)
    .sort((a, b) => b.letterDate.localeCompare(a.letterDate));

  const filtered = periodLetters.filter((l) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      l.subject.toLowerCase().includes(q) ||
      l.letterNumber.toLowerCase().includes(q) ||
      l.counterparty.toLowerCase().includes(q) ||
      l.pic.toLowerCase().includes(q);
    const matchType = typeFilter === 'all' || l.type === typeFilter;
    const matchStatus = statusFilter === 'all' || l.trackerStatus === statusFilter;
    return matchSearch && matchType && matchStatus;
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      letterNumber: '',
      type: 'keluar',
      subject: '',
      counterparty: '',
      letterDate: todayIso(),
      dueDate: '',
      periodId: activePeriodId,
      trackerStatus: 'draft',
      pic: '',
      notes: '',
      fileUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (l: Letter) => {
    setEditing(l);
    setForm({
      letterNumber: l.letterNumber,
      type: l.type,
      subject: l.subject,
      counterparty: l.counterparty,
      letterDate: l.letterDate,
      dueDate: l.dueDate,
      periodId: l.periodId,
      trackerStatus: l.trackerStatus,
      pic: l.pic,
      notes: l.notes,
      fileUrl: l.fileUrl,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.counterparty.trim() || !form.letterDate) {
      onToast('error', 'Perihal, tujuan/pengirim, dan tanggal surat wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      await saveLetter(form, editing?.id);
      setModalOpen(false);
      await onChanged();
      onToast('success', editing ? 'Arsip surat diperbarui.' : 'Surat baru ditambahkan.');
    } catch {
      onToast('error', 'Gagal menyimpan surat.');
    } finally {
      setBusy(false);
    }
  };

  const handleStageChange = async (letter: Letter, nextStatus: LetterTrackerStatus) => {
    try {
      await saveLetter(
        {
          letterNumber: letter.letterNumber,
          type: letter.type,
          subject: letter.subject,
          counterparty: letter.counterparty,
          letterDate: letter.letterDate,
          dueDate: letter.dueDate,
          periodId: letter.periodId,
          trackerStatus: nextStatus,
          pic: letter.pic,
          notes: letter.notes,
          fileUrl: letter.fileUrl,
        },
        letter.id
      );
      await onChanged();
      onToast('success', `Status surat diubah menjadi ${LABEL_MAP.trackerStatus[nextStatus]}.`);
    } catch {
      onToast('error', 'Gagal memperbarui status surat.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteLetter(deleteTarget.id);
      setDeleteTarget(null);
      await onChanged();
      onToast('success', 'Surat dihapus dari arsip.');
    } catch {
      onToast('error', 'Gagal menghapus surat.');
    } finally {
      setBusy(false);
    }
  };

  const copyNumber = async (num: string) => {
    if (!num) return;
    try {
      await navigator.clipboard.writeText(num);
      onToast('success', 'Nomor surat disalin.');
    } catch {
      onToast('error', 'Gagal menyalin nomor surat.');
    }
  };

  const handleExport = () => {
    exportToCsv(
      `list-surat-${activePeriodId}.csv`,
      ['Nomor Surat', 'Jenis', 'Perihal', 'Pengirim/Tujuan', 'Tanggal', 'Tenggat', 'Status', 'PIC', 'Tautan File'],
      filtered.map((l) => [
        l.letterNumber,
        LABEL_MAP.letterType[l.type],
        l.subject,
        l.counterparty,
        l.letterDate,
        l.dueDate,
        LABEL_MAP.trackerStatus[l.trackerStatus],
        l.pic,
        l.fileUrl,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {!readOnlyArchive && (
        <SectionHeader
          title={mode === 'tracker' ? 'Letter Tracker' : 'List Surat'}
          description={
            mode === 'tracker'
              ? `Pantau alur setiap surat dari tahap draft hingga terkirim dan diarsipkan pada periode ${formatPeriodLabel(activePeriodId)}.`
              : `Rekap arsip surat masuk dan keluar Departemen Pendidikan & Pengabdian periode ${formatPeriodLabel(activePeriodId)}.`
          }
          actions={
            <>
              <button type="button" onClick={handleExport} className={btnOutlineCls}>
                <Download className="w-4 h-4" />
                Ekspor CSV
              </button>
              {canEdit && (
                <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                  <Plus className="w-4 h-4" />
                  Tambah Surat
                </button>
              )}
            </>
          }
        />
      )}

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6E6084] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor surat, perihal, instansi, atau PIC..."
            className={`${inputCls} pl-9`}
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | LetterType)}
          aria-label="Filter jenis surat"
          className={`${inputCls} md:w-44`}
        >
          <option value="all">Semua Jenis</option>
          <option value="masuk">Surat Masuk</option>
          <option value="keluar">Surat Keluar</option>
        </select>
        {mode === 'list' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | LetterTrackerStatus)}
            aria-label="Filter status surat"
            className={`${inputCls} md:w-44`}
          >
            <option value="all">Semua Status</option>
            {TRACKER_STAGES.map((st) => (
              <option key={st} value={st}>
                {LABEL_MAP.trackerStatus[st]}
              </option>
            ))}
          </select>
        )}
      </div>

      {mode === 'tracker' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {TRACKER_STAGES.map((stage) => {
            const stageItems = filtered.filter((l) => l.trackerStatus === stage);
            return (
              <div key={stage} className="bg-[#F3EEF9]/70 border border-[#E5DDF0] rounded-xl p-3.5 space-y-3 min-h-[240px]">
                <div className="flex items-center justify-between px-1 pb-2 border-b border-[#E5DDF0]">
                  <h3 className="text-xs font-semibold text-[#231932]">
                    {LABEL_MAP.trackerStatus[stage]}
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#6E6084]">
                    {stageItems.length}
                  </span>
                </div>
                {stageItems.length === 0 ? (
                  <p className="text-xs text-[#6E6084] px-1 py-4">Tidak ada surat</p>
                ) : (
                  stageItems.map((item) => (
                    <div key={item.id} className="bg-white border border-[#E5DDF0] rounded-lg p-3.5 space-y-2">
                      <p className="text-[11px] font-mono tabular-nums text-[#6E6084]">
                        {item.letterNumber || 'Belum bernomor'}
                      </p>
                      <p className="text-sm font-medium text-[#231932] leading-snug">{item.subject}</p>
                      <p className="text-xs text-[#6E6084]">
                        {item.counterparty}
                        {item.dueDate && ` · Batas ${formatDateId(item.dueDate, true)}`}
                      </p>
                      {canEdit && (
                        <div className="pt-2 border-t border-[#E5DDF0] flex items-center gap-2">
                          <select
                            aria-label={`Ubah status ${item.subject}`}
                            value={item.trackerStatus}
                            onChange={(e) => handleStageChange(item, e.target.value as LetterTrackerStatus)}
                            className="flex-1 min-w-0 px-2 py-1 rounded border border-[#E5DDF0] text-[11px] bg-[#FAF8FC] text-[#231932]"
                          >
                            {TRACKER_STAGES.map((st) => (
                              <option key={st} value={st}>
                                {LABEL_MAP.trackerStatus[st]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.subject}`}
                            className="p-1 rounded text-[#6E6084] hover:text-[#6D28D9] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum ada arsip surat"
          description="Tambahkan surat masuk atau keluar agar penomoran dan pelacakan status selalu terdokumentasi."
          action={
            canEdit ? (
              <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                Tambah Surat Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#E5DDF0] bg-[#FAF8FC] text-xs font-medium text-[#6E6084]">
                  <th className="py-3 px-5">Nomor Surat</th>
                  <th className="py-3 px-4">Perihal &amp; Instansi</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DDF0] text-sm">
                {filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-[#FAF8FC] transition-colors">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums text-[#231932]">
                      <div className="flex items-center gap-1.5">
                        <span>{l.letterNumber || '—'}</span>
                        {l.letterNumber && (
                          <button
                            type="button"
                            onClick={() => copyNumber(l.letterNumber)}
                            aria-label="Salin nomor surat"
                            className="p-1 text-[#6E6084] hover:text-[#6D28D9] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#231932]">{l.subject}</p>
                      <p className="text-xs text-[#6E6084] mt-0.5">
                        {l.counterparty}
                        {l.pic && ` · PIC ${l.pic}`}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4A3E5D]">
                      {LABEL_MAP.letterType[l.type]}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#6E6084]">
                      {formatDateId(l.letterDate, true)}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs ${statusColorText(l.trackerStatus)}`}>
                        {LABEL_MAP.trackerStatus[l.trackerStatus]}
                      </span>
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-1">
                        {l.fileUrl && (
                          <a
                            href={l.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Buka berkas surat"
                            className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9]"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(l)}
                              aria-label={`Ubah ${l.subject}`}
                              className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(l)}
                              aria-label={`Hapus ${l.subject}`}
                              className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Data Surat' : 'Tambah Surat Baru'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nomor Surat">
              <input
                type="text"
                maxLength={LIMITS.letterNumber}
                value={form.letterNumber}
                onChange={(e) => setForm({ ...form, letterNumber: e.target.value })}
                placeholder="015/A/PENDIKAB/XII/2026"
                className={inputCls}
              />
            </Field>
            <Field label="Jenis Surat">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as LetterType })}
                className={inputCls}
              >
                <option value="keluar">Surat Keluar</option>
                <option value="masuk">Surat Masuk</option>
              </select>
            </Field>
          </div>
          <Field label="Perihal Surat" required>
            <input
              type="text"
              required
              maxLength={LIMITS.subject}
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={form.type === 'masuk' ? 'Pengirim' : 'Tujuan / Penerima'} required>
              <input
                type="text"
                required
                maxLength={LIMITS.counterparty}
                value={form.counterparty}
                onChange={(e) => setForm({ ...form, counterparty: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="PIC / Penanggung Jawab">
              <input
                type="text"
                maxLength={LIMITS.pic}
                value={form.pic}
                onChange={(e) => setForm({ ...form, pic: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Tanggal Surat" required>
              <input
                type="date"
                required
                value={form.letterDate}
                onChange={(e) => setForm({ ...form, letterDate: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Tenggat Proses">
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Status Tracker">
              <select
                value={form.trackerStatus}
                onChange={(e) => setForm({ ...form, trackerStatus: e.target.value as LetterTrackerStatus })}
                className={inputCls}
              >
                {TRACKER_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {LABEL_MAP.trackerStatus[st]}
                  </option>
                ))}
              </select>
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
          <Field label="Tautan File Surat (Drive / PDF)">
            <input
              type="url"
              maxLength={LIMITS.url}
              value={form.fileUrl}
              onChange={(e) => setForm({ ...form, fileUrl: e.target.value })}
              placeholder="https://drive.google.com/..."
              className={inputCls}
            />
          </Field>
          <Field label="Catatan / Revisi">
            <textarea
              rows={2}
              maxLength={LIMITS.letterNotes}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
        title="Hapus Surat"
        message={`Hapus surat "${deleteTarget?.subject || ''}" dari arsip?`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
