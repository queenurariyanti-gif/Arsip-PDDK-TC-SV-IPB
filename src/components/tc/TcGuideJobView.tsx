import { useMemo, useState } from 'react';
import {
  CheckSquare,
  ClipboardCopy,
  Clock,
  Download,
  ExternalLink,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Square,
  Target,
  Trash2,
} from 'lucide-react';
import { downloadCSV, safeUrl, uid } from '../../tcData';
import type { TcArchiveState, TcJobGuide, TcJobGuideLevel, TcToast } from '../../tcTypes';
import { copyToClipboard, TcConfirmDialog, TcModal } from './TcUi';

type ToastFn = (msg: string, type?: TcToast['type']) => void;

const LEVEL_OPTIONS: ('Semua' | TcJobGuideLevel)[] = ['Semua', 'BPH Proker', 'Kadiv', 'Staff Divisi'];

export function GuideJobView({
  state,
  isAdmin,
  onSaveJobGuide,
  onDeleteJobGuide,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  onSaveJobGuide: (item: TcJobGuide, isNew: boolean) => void;
  onDeleteJobGuide: (id: string) => void;
  onToast: ToastFn;
}) {
  const [levelFilter, setLevelFilter] = useState<'Semua' | TcJobGuideLevel>('Semua');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<TcJobGuide | null>(null);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TcJobGuide | null>(null);
  const [deleting, setDeleting] = useState<TcJobGuide | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formLevel, setFormLevel] = useState<TcJobGuideLevel>('Staff Divisi');
  const [formDivision, setFormDivision] = useState('');
  const [formTimeline, setFormTimeline] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formResp, setFormResp] = useState('');
  const [formDeliv, setFormDeliv] = useState('');
  const [formCheck, setFormCheck] = useState('');
  const [formUrl, setFormUrl] = useState('');

  const guides = useMemo(() => state.jobGuides || [], [state.jobGuides]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guides.filter((g) => {
      if (levelFilter !== 'Semua' && g.level !== levelFilter) return false;
      if (!q) return true;
      const haystack = [
        g.title,
        g.level,
        g.division,
        g.summary,
        g.timelineTips,
        ...g.responsibilities,
        ...g.deliverables,
        ...g.checklist,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [guides, levelFilter, query]);

  const levelBadgeClass = (level: TcJobGuideLevel) => {
    if (level === 'BPH Proker') return 'btn-primary';
    if (level === 'Kadiv') return 'btn-secondary';
    return 'bg-black/8';
  };

  const openAdd = () => {
    setEditing(null);
    setFormTitle('');
    setFormLevel('Staff Divisi');
    setFormDivision('');
    setFormTimeline('H-30 s.d. H+7');
    setFormSummary('');
    setFormResp('');
    setFormDeliv('');
    setFormCheck('');
    setFormUrl('');
    setModalOpen(true);
  };

  const openEdit = (g: TcJobGuide) => {
    setEditing(g);
    setFormTitle(g.title);
    setFormLevel(g.level);
    setFormDivision(g.division);
    setFormTimeline(g.timelineTips);
    setFormSummary(g.summary);
    setFormResp(g.responsibilities.join('\n'));
    setFormDeliv(g.deliverables.join('\n'));
    setFormCheck(g.checklist.join('\n'));
    setFormUrl(g.sopUrl);
    setModalOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const splitLines = (s: string) =>
      s
        .split('\n')
        .map((line) => line.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean);

    const item: TcJobGuide = {
      id: editing ? editing.id : uid('jg'),
      title: formTitle.trim(),
      level: formLevel,
      division: formDivision.trim() || 'Umum',
      timelineTips: formTimeline.trim(),
      summary: formSummary.trim(),
      responsibilities: splitLines(formResp),
      deliverables: splitLines(formDeliv),
      checklist: splitLines(formCheck),
      sopUrl: formUrl.trim(),
    };
    onSaveJobGuide(item, !editing);
    if (selected?.id === item.id) setSelected(item);
    setModalOpen(false);
  };

  const copyJobGuideText = async (g: TcJobGuide) => {
    const lines = [
      `GUIDE JOB — ${g.title.toUpperCase()}`,
      `Kategori: ${g.level} | Divisi: ${g.division}`,
      g.timelineTips ? `Timeline: ${g.timelineTips}` : '',
      '',
      g.summary,
      '',
      'TUGAS UTAMA:',
      ...g.responsibilities.map((r, i) => `${i + 1}. ${r}`),
      '',
      'OUTPUT WAJIB:',
      ...g.deliverables.map((d) => `- ${d}`),
      '',
      'CHECKLIST OPERASIONAL:',
      ...g.checklist.map((c) => `[ ] ${c}`),
    ];
    if (g.sopUrl) lines.push('', `SOP/Panduan: ${g.sopUrl}`);
    const ok = await copyToClipboard(lines.filter((l, idx) => l !== '' || lines[idx - 1] !== '').join('\n'));
    onToast(ok ? `Jobdesk "${g.title}" disalin! Siap tempel ke WA/Docs.` : 'Gagal menyalin jobdesk.', ok ? 'success' : 'error');
  };

  const exportCsv = () => {
    downloadCSV(
      'guide-job-panitia-pddk-tc-sv-ipb.csv',
      ['Peran', 'Level', 'Divisi', 'Timeline', 'Ringkasan', 'Tugas Utama', 'Output Wajib', 'Checklist', 'Link SOP'],
      filtered.map((g) => [
        g.title,
        g.level,
        g.division,
        g.timelineTips,
        g.summary,
        g.responsibilities.join(' | '),
        g.deliverables.join(' | '),
        g.checklist.join(' | '),
        g.sopUrl,
      ])
    );
    onToast('CSV Guide Job berhasil diunduh.', 'success');
  };

  const toggleCheck = (guideId: string, idx: number) => {
    const key = `${guideId}_${idx}`;
    setCheckedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-4 animate-in">
      {/* Intro Banner */}
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/50">
              <Sparkles className="w-3 h-3" /> Buku Pegangan Kepanitiaan
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
            Panduan Jobdesk BPH Proker, Kadiv &amp; Staff Divisi
          </h2>
          <p className="text-xs theme-muted max-w-2xl">
            Klik kartu peran untuk melihat rincian tugas, output wajib, dan checklist operasional hari-H (bisa langsung disalin ke grup WhatsApp atau Google Docs).
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-xs">
          <div className="px-3 py-2 rounded-2xl bg-black/[0.03] border theme-border text-center">
            <p className="text-lg font-extrabold tabular-nums leading-none">{guides.length}</p>
            <p className="text-[10px] theme-muted mt-0.5">Peran</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {LEVEL_OPTIONS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                levelFilter === lvl ? 'btn-primary' : 'border theme-border hover:bg-black/5'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari acara, logsum, materi, BPH..."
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
              onClick={openAdd}
              className="px-3.5 py-1.5 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Jobdesk
            </button>
          )}
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="glass-card p-10 text-center text-sm theme-muted">
          Tidak ada panduan jobdesk yang cocok dengan pencarianmu.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((g) => (
            <article
              key={g.id}
              className="glass-card glass-card-hover p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${levelBadgeClass(g.level)}`}>
                      {g.level}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border theme-border theme-muted">
                      {g.division}
                    </span>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                        title="Edit jobdesk"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(g)}
                        className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                        title="Hapus jobdesk"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="font-extrabold text-sm sm:text-base leading-snug">{g.title}</h3>
                  {g.timelineTips && (
                    <p className="text-[11px] theme-muted flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3 shrink-0" /> {g.timelineTips}
                    </p>
                  )}
                </div>

                <p className="text-xs leading-relaxed opacity-90 line-clamp-3">{g.summary}</p>

                <div className="flex flex-wrap gap-2 text-[11px] theme-muted pt-1">
                  <span className="px-2 py-0.5 rounded-lg bg-black/[0.04] font-semibold">
                    {g.responsibilities.length} Tugas
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-black/[0.04] font-semibold">
                    {g.deliverables.length} Output
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-black/[0.04] font-semibold">
                    {g.checklist.length} Checklist
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t theme-border">
                <button
                  type="button"
                  onClick={() => setSelected(g)}
                  className="flex-1 px-3 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
                >
                  Lihat Panduan Lengkap
                </button>
                <button
                  type="button"
                  onClick={() => void copyJobGuideText(g)}
                  className="p-2 rounded-xl border theme-border hover:bg-black/5 cursor-pointer"
                  title="Salin jobdesk untuk WA/Docs"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <TcModal
        open={!!selected}
        title={selected ? selected.title : ''}
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
        footer={
          selected ? (
            <>
              {selected.sopUrl && (
                <a
                  href={safeUrl(selected.sopUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 mr-auto"
                >
                  Buka SOP Resmi <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => void copyJobGuideText(selected)}
                className="px-4 py-2 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" /> Salin Jobdesk
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-5 text-xs sm:text-sm">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${levelBadgeClass(selected.level)}`}>
                  {selected.level}
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border theme-border">
                  Divisi: {selected.division}
                </span>
                {selected.timelineTips && (
                  <span className="text-[11px] theme-muted flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {selected.timelineTips}
                  </span>
                )}
              </div>
              <p className="leading-relaxed theme-muted text-xs sm:text-sm">{selected.summary}</p>
            </div>

            <div className="space-y-2">
              <h4 className="font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 text-[var(--c-secondary)]">
                <Target className="w-4 h-4" /> Tugas Utama (Jobdesk)
              </h4>
              <ol className="space-y-2 list-decimal list-inside">
                {selected.responsibilities.map((r, i) => (
                  <li key={i} className="leading-relaxed text-xs sm:text-sm p-2.5 rounded-xl bg-black/[0.025] border theme-border">
                    {r}
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-2">
              <h4 className="font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5">
                <ListChecks className="w-4 h-4" /> Output / Dokumen Wajib
              </h4>
              <ul className="space-y-1.5">
                {selected.deliverables.map((d, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs sm:text-sm px-3 py-2 rounded-xl bg-[var(--c-primary)]/18">
                    <span className="font-bold">•</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4" /> Checklist Operasional
                </h4>
                <span className="text-[11px] theme-muted">
                  {selected.checklist.filter((_, idx) => checkedMap[`${selected.id}_${idx}`]).length}/{selected.checklist.length} selesai
                </span>
              </div>
              <div className="space-y-1.5">
                {selected.checklist.map((c, idx) => {
                  const isDone = !!checkedMap[`${selected.id}_${idx}`];
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleCheck(selected.id, idx)}
                      className={`w-full flex items-start gap-2.5 text-left px-3 py-2.5 rounded-xl border theme-border transition cursor-pointer ${
                        isDone ? 'bg-emerald-500/10 opacity-75' : 'bg-black/[0.02] hover:bg-black/[0.04]'
                      }`}
                    >
                      {isDone ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 theme-muted shrink-0 mt-0.5" />
                      )}
                      <span className={`text-xs sm:text-sm ${isDone ? 'line-through' : ''}`}>{c}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </TcModal>

      {/* Add/Edit Form Modal */}
      <TcModal
        open={modalOpen}
        title={editing ? 'Edit Guide Job' : 'Tambah Guide Job Baru'}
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
              form="guidejob-form"
              className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              Simpan Jobdesk
            </button>
          </>
        }
      >
        <form id="guidejob-form" onSubmit={handleSaveForm} className="space-y-3 text-xs">
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold">Nama Peran / Posisi</span>
              <input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Contoh: Staff Acara"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Tingkat / Kategori</span>
              <select
                value={formLevel}
                onChange={(e) => setFormLevel(e.target.value as TcJobGuideLevel)}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                <option value="BPH Proker">BPH Proker</option>
                <option value="Kadiv">Kadiv</option>
                <option value="Staff Divisi">Staff Divisi</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Divisi</span>
              <input
                value={formDivision}
                onChange={(e) => setFormDivision(e.target.value)}
                placeholder="Acara / Logsum / Materi / PDD..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Timeline Kerja</span>
              <input
                value={formTimeline}
                onChange={(e) => setFormTimeline(e.target.value)}
                placeholder="H-30 s.d. H+7"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Ringkasan Peran</span>
            <textarea
              rows={2}
              value={formSummary}
              onChange={(e) => setFormSummary(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Tugas Utama (1 poin per baris)</span>
            <textarea
              rows={4}
              value={formResp}
              onChange={(e) => setFormResp(e.target.value)}
              placeholder="Susun rundown menit-ke-menit&#10;Koordinasi MC dan moderator"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Output Wajib (1 poin per baris)</span>
            <textarea
              rows={3}
              value={formDeliv}
              onChange={(e) => setFormDeliv(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Checklist Operasional (1 poin per baris)</span>
            <textarea
              rows={3}
              value={formCheck}
              onChange={(e) => setFormCheck(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Tautan SOP / Template (opsional)</span>
            <input
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </form>
      </TcModal>

      <TcConfirmDialog
        open={!!deleting}
        title="Hapus Guide Job"
        message={`Hapus panduan jobdesk "${deleting?.title}"?`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) onDeleteJobGuide(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
