import { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Jobdesk } from '../types';
import { deleteJobdesk, saveJobdesk } from '../lib/dataService';
import { DIVISIONS, LIMITS } from '../lib/validation';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmDialog,
  EmptyState,
  Field,
  inputCls,
  Modal,
  SectionHeader,
} from '../components/UiPrimitives';

export function JobdesksView({
  jobdesks,
  isEditUnlocked,
  onChanged,
  onToast,
}: {
  jobdesks: Jobdesk[];
  isEditUnlocked: boolean;
  onChanged: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const [divisionFilter, setDivisionFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Jobdesk | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Jobdesk | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    division: DIVISIONS[0],
    summary: '',
    responsibilitiesText: '',
    cadence: '',
    sopUrl: '',
    order: 1,
  });

  const divisions = Array.from(new Set([...DIVISIONS, ...jobdesks.map((j) => j.division)]));
  const filtered = jobdesks.filter((j) => divisionFilter === 'all' || j.division === divisionFilter);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      division: DIVISIONS[0],
      summary: '',
      responsibilitiesText: '',
      cadence: '',
      sopUrl: '',
      order: jobdesks.length + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (j: Jobdesk) => {
    setEditing(j);
    setForm({
      title: j.title,
      division: j.division,
      summary: j.summary,
      responsibilitiesText: j.responsibilities.join('\n'),
      cadence: j.cadence,
      sopUrl: j.sopUrl,
      order: j.order,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      onToast('error', 'Nama jabatan wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const responsibilities = form.responsibilitiesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 20);
      await saveJobdesk(
        {
          title: form.title,
          division: form.division,
          summary: form.summary,
          responsibilities,
          cadence: form.cadence,
          sopUrl: form.sopUrl,
          order: Number(form.order) || 0,
        },
        editing?.id
      );
      setModalOpen(false);
      await onChanged();
      onToast('success', editing ? 'Guide jobdesk diperbarui.' : 'Guide jobdesk ditambahkan.');
    } catch {
      onToast('error', 'Gagal menyimpan guide jobdesk.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteJobdesk(deleteTarget.id);
      setDeleteTarget(null);
      await onChanged();
      onToast('success', 'Guide jobdesk dihapus.');
    } catch {
      onToast('error', 'Gagal menghapus guide jobdesk.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Guide Jobdesk & SOP"
        description="Panduan tugas pokok, ritme koordinasi, dan tautan SOP setiap jabatan agar alur kerja dan serah terima selalu jelas."
        actions={
          isEditUnlocked ? (
            <button type="button" onClick={openCreate} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              Tambah Jobdesk
            </button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-1.5 bg-[#F3EEF9] p-1.5 rounded-lg w-fit max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setDivisionFilter('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
            divisionFilter === 'all' ? 'bg-white text-[#231932] shadow-xs' : 'text-[#6E6084] hover:text-[#231932]'
          }`}
        >
          Semua Divisi
        </button>
        {divisions.map((div) => (
          <button
            key={div}
            type="button"
            onClick={() => setDivisionFilter(div)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
              divisionFilter === div ? 'bg-white text-[#231932] shadow-xs' : 'text-[#6E6084] hover:text-[#231932]'
            }`}
          >
            {div}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada panduan jobdesk"
          description="Catat pembagian tugas dan tautan SOP masing-masing jabatan di departemen."
          action={
            isEditUnlocked ? (
              <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                Tambah Jobdesk Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((j) => (
            <article key={j.id} className="bg-white border border-[#E5DDF0] rounded-xl p-6 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#6E6084]">
                    {j.division}
                    {j.cadence && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {j.cadence}
                      </>
                    )}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-[#231932]">{j.title}</h2>
                </div>
                {isEditUnlocked && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(j)}
                      aria-label={`Ubah ${j.title}`}
                      className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(j)}
                      aria-label={`Hapus ${j.title}`}
                      className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {j.summary && <p className="mt-3 text-sm text-[#4A3E5D] leading-relaxed">{j.summary}</p>}

              {j.responsibilities.length > 0 && (
                <ul className="mt-4 pt-4 border-t border-[#E5DDF0] space-y-2 text-sm text-[#4A3E5D] flex-1">
                  {j.responsibilities.map((item, idx) => (
                    <li key={`${j.id}-${idx}`} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-[#6D28D9] mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              )}

              {j.sopUrl && (
                <div className="mt-5 pt-4 border-t border-[#E5DDF0]">
                  <a
                    href={j.sopUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6]"
                  >
                    Buka Dokumen SOP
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
        title={editing ? 'Ubah Guide Jobdesk' : 'Tambah Guide Jobdesk'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama Posisi / Jabatan" required>
              <input
                type="text"
                required
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Divisi" required>
              <select
                value={form.division}
                onChange={(e) => setForm({ ...form, division: e.target.value })}
                className={inputCls}
              >
                {divisions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Ringkasan Peran">
            <textarea
              rows={2}
              maxLength={LIMITS.jobdeskSummary}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Daftar Tugas Pokok (1 baris per poin, maks. 20)">
            <textarea
              rows={5}
              value={form.responsibilitiesText}
              onChange={(e) => setForm({ ...form, responsibilitiesText: e.target.value })}
              placeholder={'Menyusun jadwal rapat bulanan\nMemperbarui arsip surat'}
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Ritme Kerja">
              <input
                type="text"
                maxLength={LIMITS.cadence}
                value={form.cadence}
                onChange={(e) => setForm({ ...form, cadence: e.target.value })}
                placeholder="Mingguan / Bulanan"
                className={inputCls}
              />
            </Field>
            <Field label="Urutan Tampil">
              <input
                type="number"
                min={0}
                max={999}
                value={form.order}
                onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
                className={inputCls}
              />
            </Field>
            <Field label="Tautan SOP">
              <input
                type="url"
                maxLength={LIMITS.url}
                value={form.sopUrl}
                onChange={(e) => setForm({ ...form, sopUrl: e.target.value })}
                placeholder="https://docs.google.com/..."
                className={inputCls}
              />
            </Field>
          </div>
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
        title="Hapus Guide Jobdesk"
        message={`Hapus panduan untuk ${deleteTarget?.title || 'jabatan ini'}?`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
