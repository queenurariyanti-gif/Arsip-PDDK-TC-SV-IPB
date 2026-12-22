import { useState } from 'react';
import { Copy, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import type { LetterTemplate, TemplateCategory } from '../types';
import { deleteLetterTemplate, saveLetterTemplate } from '../lib/dataService';
import { LABEL_MAP, LIMITS } from '../lib/validation';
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

export function TemplatesView({
  templates,
  isEditUnlocked,
  onChanged,
  onToast,
}: {
  templates: LetterTemplate[];
  isEditUnlocked: boolean;
  onChanged: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const [catFilter, setCatFilter] = useState<'all' | TemplateCategory>('all');
  const [preview, setPreview] = useState<LetterTemplate | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LetterTemplate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LetterTemplate | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: 'undangan' as TemplateCategory,
    summary: '',
    body: '',
    placeholdersText: '',
    docUrl: '',
  });

  const filtered = templates.filter((t) => catFilter === 'all' || t.category === catFilter);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      category: 'undangan',
      summary: '',
      body: '',
      placeholdersText: '',
      docUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: LetterTemplate) => {
    setEditing(t);
    setForm({
      title: t.title,
      category: t.category,
      summary: t.summary,
      body: t.body,
      placeholdersText: t.placeholders.join(', '),
      docUrl: t.docUrl,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) {
      onToast('error', 'Judul dan isi template surat wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const placeholders = form.placeholdersText
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 15);
      await saveLetterTemplate(
        {
          title: form.title,
          category: form.category,
          summary: form.summary,
          body: form.body,
          placeholders,
          docUrl: form.docUrl,
        },
        editing?.id
      );
      setModalOpen(false);
      await onChanged();
      onToast('success', editing ? 'Template surat diperbarui.' : 'Template surat ditambahkan.');
    } catch {
      onToast('error', 'Gagal menyimpan template surat.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteLetterTemplate(deleteTarget.id);
      setDeleteTarget(null);
      await onChanged();
      onToast('success', 'Template surat dihapus.');
    } catch {
      onToast('error', 'Gagal menghapus template surat.');
    } finally {
      setBusy(false);
    }
  };

  const copyBody = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', 'Teks template disalin ke clipboard.');
    } catch {
      onToast('error', 'Gagal menyalin teks.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Template Surat"
        description="Kumpulan format surat siap pakai dengan tombol salin cepat dan tautan dokumen sumber Google Docs atau Word."
        actions={
          isEditUnlocked ? (
            <button type="button" onClick={openCreate} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              Tambah Template
            </button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-1.5 bg-[#F3EEF9] p-1.5 rounded-lg w-fit max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
            catFilter === 'all' ? 'bg-white text-[#231932] shadow-xs' : 'text-[#6E6084] hover:text-[#231932]'
          }`}
        >
          Semua
        </button>
        {(Object.keys(LABEL_MAP.templateCategory) as TemplateCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
              catFilter === cat ? 'bg-white text-[#231932] shadow-xs' : 'text-[#6E6084] hover:text-[#231932]'
            }`}
          >
            {LABEL_MAP.templateCategory[cat]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada template surat"
          description="Simpan draft surat baku agar seluruh pengurus dapat langsung menyalin tanpa mengetik ulang."
          action={
            isEditUnlocked ? (
              <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                Tambah Template Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((t) => (
            <article key={t.id} className="bg-white border border-[#E5DDF0] rounded-xl p-6 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#6E6084]">{LABEL_MAP.templateCategory[t.category]}</p>
                  <h2 className="mt-1 text-lg font-semibold text-[#231932]">{t.title}</h2>
                </div>
                {isEditUnlocked && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      aria-label={`Ubah ${t.title}`}
                      className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(t)}
                      aria-label={`Hapus ${t.title}`}
                      className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {t.summary && <p className="mt-2.5 text-sm text-[#4A3E5D] leading-relaxed">{t.summary}</p>}

              {t.placeholders.length > 0 && (
                <p className="mt-3 text-xs text-[#6E6084] leading-relaxed">
                  Variabel: <span className="font-mono text-[#4A3E5D]">{t.placeholders.join(' · ')}</span>
                </p>
              )}

              <div className="mt-5 pt-4 border-t border-[#E5DDF0] flex flex-wrap items-center gap-3 mt-auto">
                <button
                  type="button"
                  onClick={() => copyBody(t.body)}
                  className={btnPrimaryCls}
                >
                  <Copy className="w-3.5 h-3.5" />
                  Salin Teks
                </button>
                <button
                  type="button"
                  onClick={() => setPreview(t)}
                  className={btnSecondaryCls}
                >
                  Pratinjau
                </button>
                {t.docUrl && (
                  <a
                    href={t.docUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6] ml-auto"
                  >
                    Docs
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(preview)}
        title={preview?.title || 'Pratinjau Template'}
        subtitle={preview ? LABEL_MAP.templateCategory[preview.category] : ''}
        onClose={() => setPreview(null)}
        maxWidth="max-w-2xl"
      >
        {preview && (
          <div className="space-y-4">
            <pre className="whitespace-pre-wrap font-sans text-sm text-[#231932] bg-[#FAF8FC] border border-[#E5DDF0] rounded-lg p-5 leading-relaxed">
              {preview.body}
            </pre>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => copyBody(preview.body)} className={btnPrimaryCls}>
                <Copy className="w-4 h-4" />
                Salin Teks
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Template Surat' : 'Tambah Template Surat'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Judul Template" required>
              <input
                type="text"
                required
                maxLength={LIMITS.title}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Kategori">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as TemplateCategory })}
                className={inputCls}
              >
                {(Object.keys(LABEL_MAP.templateCategory) as TemplateCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {LABEL_MAP.templateCategory[cat]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Ringkasan Penggunaan">
            <input
              type="text"
              maxLength={LIMITS.templateSummary}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Isi Template Surat" required>
            <textarea
              rows={8}
              required
              maxLength={LIMITS.templateBody}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className={`${inputCls} font-mono text-xs leading-relaxed`}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Variabel Placeholder (pisahkan koma)">
              <input
                type="text"
                value={form.placeholdersText}
                onChange={(e) => setForm({ ...form, placeholdersText: e.target.value })}
                placeholder="[Nomor Surat], [Tanggal], [Tujuan]"
                className={inputCls}
              />
            </Field>
            <Field label="Tautan Google Docs / Word">
              <input
                type="url"
                maxLength={LIMITS.url}
                value={form.docUrl}
                onChange={(e) => setForm({ ...form, docUrl: e.target.value })}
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
        title="Hapus Template Surat"
        message={`Hapus template "${deleteTarget?.title || ''}"?`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
