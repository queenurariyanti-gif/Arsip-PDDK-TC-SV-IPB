import { useState } from 'react';
import { Download, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Program, ProgramCategory, ProgramStatus } from '../types';
import { deleteProgram, saveProgram } from '../lib/dataService';
import { exportToCsv, formatPeriodLabel, LABEL_MAP, LIMITS } from '../lib/validation';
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

export function ProgramsView({
  programs,
  activePeriodId,
  periods,
  isEditUnlocked,
  readOnlyArchive = false,
  onChanged,
  onToast,
}: {
  programs: Program[];
  activePeriodId: string;
  periods: string[];
  isEditUnlocked: boolean;
  readOnlyArchive?: boolean;
  onChanged: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const canEdit = isEditUnlocked && !readOnlyArchive;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProgramCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProgramStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Program | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Program | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: 'pendidikan' as ProgramCategory,
    periodId: activePeriodId,
    pic: '',
    schedule: '',
    status: 'rencana' as ProgramStatus,
    target: '',
    realization: '',
    score: 80,
    evaluation: '',
    followUp: '',
    docLink: '',
  });

  const periodPrograms = programs.filter((p) => p.periodId === activePeriodId);
  const filtered = periodPrograms.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.pic.toLowerCase().includes(q) ||
      p.evaluation.toLowerCase().includes(q);
    const matchCat = categoryFilter === 'all' || p.category === categoryFilter;
    const matchStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchSearch && matchCat && matchStatus;
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      category: 'pendidikan',
      periodId: activePeriodId,
      pic: '',
      schedule: '',
      status: 'rencana',
      target: '',
      realization: '',
      score: 0,
      evaluation: '',
      followUp: '',
      docLink: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Program) => {
    setEditing(p);
    setForm({
      title: p.title,
      category: p.category,
      periodId: p.periodId,
      pic: p.pic,
      schedule: p.schedule,
      status: p.status,
      target: p.target,
      realization: p.realization,
      score: p.score,
      evaluation: p.evaluation,
      followUp: p.followUp,
      docLink: p.docLink,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.pic.trim()) {
      onToast('error', 'Nama program kerja dan PIC wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      await saveProgram(
        {
          ...form,
          score: Number(form.score) || 0,
        },
        editing?.id
      );
      setModalOpen(false);
      await onChanged();
      onToast('success', editing ? 'Evaluasi proker diperbarui.' : 'Program kerja baru ditambahkan.');
    } catch {
      onToast('error', 'Gagal menyimpan evaluasi proker.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteProgram(deleteTarget.id);
      setDeleteTarget(null);
      await onChanged();
      onToast('success', 'Program kerja dihapus.');
    } catch {
      onToast('error', 'Gagal menghapus program kerja.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      `evaluasi-proker-${activePeriodId}.csv`,
      ['Nama Proker', 'Kategori', 'PIC', 'Jadwal', 'Status', 'Capaian (%)', 'Target', 'Realisasi', 'Evaluasi', 'Tindak Lanjut'],
      filtered.map((p) => [
        p.title,
        LABEL_MAP.programCategory[p.category],
        p.pic,
        p.schedule,
        LABEL_MAP.programStatus[p.status],
        p.score,
        p.target,
        p.realization,
        p.evaluation,
        p.followUp,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {!readOnlyArchive && (
        <SectionHeader
          title="Evaluasi Proker"
          description={`Dokumentasi target, realisasi, catatan evaluasi, dan tindak lanjut seluruh program kerja periode ${formatPeriodLabel(activePeriodId)}.`}
          actions={
            <>
              <button type="button" onClick={handleExport} className={btnOutlineCls}>
                <Download className="w-4 h-4" />
                Ekspor CSV
              </button>
              {canEdit && (
                <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                  <Plus className="w-4 h-4" />
                  Tambah Proker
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
            placeholder="Cari nama proker, PIC, atau catatan evaluasi..."
            className={`${inputCls} pl-9`}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ProgramCategory)}
          aria-label="Filter kategori"
          className={`${inputCls} md:w-44`}
        >
          <option value="all">Semua Kategori</option>
          <option value="pendidikan">Pendidikan</option>
          <option value="pengabdian">Pengabdian</option>
          <option value="internal">Internal</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ProgramStatus)}
          aria-label="Filter status"
          className={`${inputCls} md:w-40`}
        >
          <option value="all">Semua Status</option>
          <option value="rencana">Rencana</option>
          <option value="berjalan">Berjalan</option>
          <option value="selesai">Selesai</option>
          <option value="ditunda">Ditunda</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada evaluasi proker"
          description="Catat program kerja beserta target, capaian, dan rekomendasi agar mudah dijadikan bahan LPJ dan serah terima."
          action={
            canEdit ? (
              <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                Tambah Proker Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((p) => (
            <article key={p.id} className="bg-white border border-[#E5DDF0] rounded-xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E5DDF0]">
                <div className="min-w-0">
                  <p className="text-xs text-[#6E6084]">
                    {LABEL_MAP.programCategory[p.category]}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    PIC {p.pic}
                    {p.schedule && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {p.schedule}
                      </>
                    )}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-[#231932]">{p.title}</h2>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className={`text-xs ${statusColorText(p.status)}`}>
                      {LABEL_MAP.programStatus[p.status]}
                    </p>
                    <p className="font-mono tabular-nums text-sm font-semibold text-[#231932] mt-0.5">
                      {p.score}%
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`Ubah ${p.title}`}
                        className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        aria-label={`Hapus ${p.title}`}
                        className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Clean progress bar */}
              <div className="mt-4 h-1.5 w-full bg-[#F3EEF9] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#6D28D9] rounded-full transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, p.score))}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
                <div>
                  <p className="text-xs font-medium text-[#6E6084]">Target</p>
                  <p className="mt-1 text-[#4A3E5D] leading-relaxed">{p.target || '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-[#6E6084]">Realisasi</p>
                  <p className="mt-1 text-[#4A3E5D] leading-relaxed">{p.realization || '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-[#6E6084]">Catatan Evaluasi</p>
                  <p className="mt-1 text-[#4A3E5D] leading-relaxed">{p.evaluation || '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-[#6E6084]">Tindak Lanjut</p>
                  <p className="mt-1 text-[#4A3E5D] leading-relaxed">{p.followUp || '—'}</p>
                </div>
              </div>

              {p.docLink && (
                <div className="mt-4 pt-4 border-t border-[#E5DDF0]">
                  <a
                    href={p.docLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6]"
                  >
                    Buka Tautan LPJ / Dokumentasi
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Evaluasi Proker' : 'Tambah Evaluasi Proker'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama Program Kerja" required>
              <input
                type="text"
                required
                maxLength={LIMITS.title}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Penanggung Jawab (PIC)" required>
              <input
                type="text"
                required
                maxLength={LIMITS.pic}
                value={form.pic}
                onChange={(e) => setForm({ ...form, pic: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Kategori">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ProgramCategory })}
                className={inputCls}
              >
                <option value="pendidikan">Pendidikan</option>
                <option value="pengabdian">Pengabdian</option>
                <option value="internal">Internal</option>
              </select>
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProgramStatus })}
                className={inputCls}
              >
                <option value="rencana">Rencana</option>
                <option value="berjalan">Berjalan</option>
                <option value="selesai">Selesai</option>
                <option value="ditunda">Ditunda</option>
              </select>
            </Field>
            <Field label="Capaian (0–100)">
              <input
                type="number"
                min={0}
                max={100}
                value={form.score}
                onChange={(e) => setForm({ ...form, score: Number(e.target.value) })}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Jadwal Pelaksanaan">
              <input
                type="text"
                maxLength={LIMITS.schedule}
                value={form.schedule}
                onChange={(e) => setForm({ ...form, schedule: e.target.value })}
                placeholder="Misal: November 2026"
                className={inputCls}
              />
            </Field>
            <Field label="Tautan LPJ / Dokumentasi">
              <input
                type="url"
                maxLength={LIMITS.url}
                value={form.docLink}
                onChange={(e) => setForm({ ...form, docLink: e.target.value })}
                placeholder="https://drive.google.com/..."
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Target">
              <textarea
                rows={2}
                maxLength={LIMITS.target}
                value={form.target}
                onChange={(e) => setForm({ ...form, target: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Realisasi">
              <textarea
                rows={2}
                maxLength={LIMITS.realization}
                value={form.realization}
                onChange={(e) => setForm({ ...form, realization: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>

          <Field label="Catatan Evaluasi">
            <textarea
              rows={3}
              maxLength={LIMITS.evaluation}
              value={form.evaluation}
              onChange={(e) => setForm({ ...form, evaluation: e.target.value })}
              className={inputCls}
            />
          </Field>

          <Field label="Tindak Lanjut / Saran Periode Berikutnya">
            <textarea
              rows={2}
              maxLength={LIMITS.followUp}
              value={form.followUp}
              onChange={(e) => setForm({ ...form, followUp: e.target.value })}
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
        title="Hapus Evaluasi Proker"
        message={`Hapus program kerja "${deleteTarget?.title || ''}" dari arsip?`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
