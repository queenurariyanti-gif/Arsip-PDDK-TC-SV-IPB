import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Instagram,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { downloadCSV, MONTH_NAMES, safeUrl, uid } from '../../tcData';
import type { TcArchiveState, TcStnkWinner, TcToast } from '../../tcTypes';
import { MemberAvatar, MemberPhotoPicker } from './TcMemberPhoto';
import { ProkerImageLightbox } from './TcProkerExtras';
import { copyToClipboard, TcConfirmDialog, TcModal } from './TcUi';

type ToastFn = (msg: string, type?: TcToast['type']) => void;

export function normalizeIgUrl(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (val.startsWith('@')) {
    const handle = val.slice(1).replace(/[^a-zA-Z0-9._]/g, '');
    return handle ? `https://www.instagram.com/${handle}/` : '';
  }
  if (/^(www\.)?instagram\.com\//i.test(val)) {
    return safeUrl(`https://${val}`);
  }
  return safeUrl(val);
}

export function getIgEmbedUrl(raw?: string): string {
  const normalized = normalizeIgUrl(raw);
  if (!normalized) return '';
  const match = normalized.match(
    /instagram\.com\/(?:[a-zA-Z0-9._]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i
  );
  if (!match) return '';
  const kind = match[1].toLowerCase() === 'reels' ? 'reel' : match[1].toLowerCase();
  const code = match[2];
  return `https://www.instagram.com/${kind}/${code}/embed/`;
}

export function buildStnkShareUrl(winner?: Pick<TcStnkWinner, 'id' | 'year'> | null): string {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'stnk');
    if (winner) {
      url.searchParams.set('year', String(winner.year));
      url.searchParams.set('winner', winner.id);
    } else {
      url.searchParams.delete('year');
      url.searchParams.delete('winner');
    }
    url.hash = '';
    return url.toString();
  } catch {
    return '';
  }
}

export function buildStnkWaShareText(
  winner?: TcStnkWinner | null,
  transparencyUrl?: string
): string {
  const shareUrl = buildStnkShareUrl(winner);
  if (!winner) {
    const lines = [
      '🏆 *Pemenang STNK — PDDK TC SV IPB*',
      'Lihat daftar pemenang STNK bulanan, postingan Instagram, dan transparansi penilaiannya di sini:',
    ];
    if (transparencyUrl?.trim()) {
      lines.push(`📊 Transparansi Nilai: ${transparencyUrl.trim()}`);
    }
    if (shareUrl) {
      lines.push(`🔗 ${shareUrl}`);
    }
    return lines.join('\n');
  }

  const monthName = MONTH_NAMES[(winner.month || 1) - 1] || '';
  const lines = [
    `🏆 *Pemenang STNK Bulan ${monthName} ${winner.year}*`,
    `Selamat kepada *${winner.winnerName}*${winner.role ? ` (${winner.role})` : ''}! 🎉`,
  ];
  if (winner.score?.trim()) {
    lines.push(`⭐ Skor: ${winner.score.trim()}`);
  }
  if (winner.reason?.trim()) {
    lines.push(`"${winner.reason.trim()}"`);
  }
  const igLink = normalizeIgUrl(winner.igUrl);
  if (igLink) {
    lines.push('');
    lines.push(`📸 Postingan IG: ${igLink}`);
  }
  const docLink = (winner.docUrl || '').trim() || (transparencyUrl || '').trim();
  if (docLink) {
    lines.push(`📊 Transparansi Nilai: ${docLink}`);
  }
  if (shareUrl) {
    lines.push(`🔗 Lihat detail: ${shareUrl}`);
  }
  return lines.join('\n');
}

export function buildStnkWaUrl(
  winner?: TcStnkWinner | null,
  transparencyUrl?: string
): string {
  const text = buildStnkWaShareText(winner, transparencyUrl);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function getInitialSharedParams(): { year: number | null; winnerId: string | null } {
  try {
    const params = new URLSearchParams(window.location.search);
    const yrRaw = Number(params.get('year'));
    const winnerId = params.get('winner')?.trim() || null;
    return {
      year: Number.isFinite(yrRaw) && yrRaw >= 2020 && yrRaw <= 2100 ? yrRaw : null,
      winnerId,
    };
  } catch {
    return { year: null, winnerId: null };
  }
}

export function StnkView({
  state,
  isAdmin,
  driveToken,
  onConnectDrive,
  onDriveTokenExpired,
  onSaveWinner,
  onDeleteWinner,
  onSaveTransparency,
  onToast,
}: {
  state: TcArchiveState;
  isAdmin: boolean;
  driveToken?: string | null;
  onConnectDrive?: () => Promise<string | null>;
  onDriveTokenExpired?: () => void;
  onSaveWinner: (winner: TcStnkWinner, isNew: boolean) => void;
  onDeleteWinner: (id: string) => void;
  onSaveTransparency: (url: string, note: string) => void;
  onToast: ToastFn;
}) {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const winners = state.stnkWinners || [];

  const initialShared = useMemo(() => getInitialSharedParams(), []);

  const availableYears = useMemo(() => {
    const set = new Set<number>([currentYear, 2026, 2027]);
    if (initialShared.year) set.add(initialShared.year);
    winners.forEach((w) => {
      if (w.year) set.add(w.year);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [winners, currentYear, initialShared.year]);

  const [selectedYear, setSelectedYear] = useState<number>(
    () => initialShared.year || currentYear
  );
  const [highlightedWinnerId, setHighlightedWinnerId] = useState<string | null>(
    initialShared.winnerId
  );
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TcStnkWinner | null>(null);
  const [deleting, setDeleting] = useState<TcStnkWinner | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; caption: string } | null>(null);
  const [previewIgIds, setPreviewIgIds] = useState<Record<string, boolean>>({});
  const [heroIgPreviewOpen, setHeroIgPreviewOpen] = useState(false);
  const [modalIgPreviewOpen, setModalIgPreviewOpen] = useState(false);
  const [focusIgOnOpen, setFocusIgOnOpen] = useState(false);
  const igInputRef = useRef<HTMLInputElement | null>(null);

  // Transparency document link inline editor
  const [editingDoc, setEditingDoc] = useState(false);
  const [docUrlDraft, setDocUrlDraft] = useState(state.stnkTransparencyUrl || '');
  const [docNoteDraft, setDocNoteDraft] = useState(state.stnkTransparencyNote || '');

  useEffect(() => {
    if (!editingDoc) {
      setDocUrlDraft(state.stnkTransparencyUrl || '');
      setDocNoteDraft(state.stnkTransparencyNote || '');
    }
  }, [state.stnkTransparencyUrl, state.stnkTransparencyNote, editingDoc]);

  useEffect(() => {
    if (modalOpen && focusIgOnOpen) {
      const timer = window.setTimeout(() => {
        igInputRef.current?.focus();
        igInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      setFocusIgOnOpen(false);
      return () => window.clearTimeout(timer);
    }
  }, [modalOpen, focusIgOnOpen]);

  useEffect(() => {
    if (!highlightedWinnerId) return;
    const found = winners.find((w) => w.id === highlightedWinnerId);
    if (found && found.year !== selectedYear) {
      setSelectedYear(found.year);
    }
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`stnk-card-${highlightedWinnerId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [highlightedWinnerId, winners, selectedYear]);

  const emptyWinner = (month = currentMonth, year = selectedYear): TcStnkWinner => ({
    id: uid('stnk'),
    month,
    year,
    winnerName: '',
    memberId: '',
    role: '',
    score: '',
    reason: '',
    photoUrl: '',
    igUrl: '',
    docUrl: '',
    notes: '',
  });

  const [form, setForm] = useState<TcStnkWinner>(() => emptyWinner());

  const yearWinners = useMemo(
    () =>
      winners
        .filter((w) => w.year === selectedYear)
        .sort((a, b) => b.month - a.month),
    [winners, selectedYear]
  );

  const filteredWinners = useMemo(() => {
    const q = query.trim().toLowerCase();
    return yearWinners.filter((w) => {
      if (!q) return true;
      const monthName = MONTH_NAMES[(w.month || 1) - 1] || '';
      return `${w.winnerName} ${w.role || ''} ${w.reason || ''} ${w.score || ''} ${monthName} ${w.year}`
        .toLowerCase()
        .includes(q);
    });
  }, [yearWinners, query]);

  const latestWinner = useMemo(() => {
    if (yearWinners.length > 0) return yearWinners[0];
    if (winners.length === 0) return null;
    return [...winners].sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month))[0];
  }, [yearWinners, winners]);

  const monthStatusMap = useMemo(() => {
    const map: Record<number, TcStnkWinner> = {};
    yearWinners.forEach((w) => {
      if (!map[w.month]) map[w.month] = w;
    });
    return map;
  }, [yearWinners]);

  const openAdd = (month = currentMonth, year = selectedYear) => {
    setEditing(null);
    setModalIgPreviewOpen(false);
    setFocusIgOnOpen(false);
    setForm(emptyWinner(month, year));
    setModalOpen(true);
  };

  const openEdit = (w: TcStnkWinner, focusIg = false) => {
    setEditing(w);
    setModalIgPreviewOpen(false);
    setFocusIgOnOpen(focusIg);
    setForm({ ...w });
    setModalOpen(true);
  };

  const toggleCardIgPreview = (id: string) => {
    setPreviewIgIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyShareLink = async (winner?: TcStnkWinner | null) => {
    const url = buildStnkShareUrl(winner);
    const ok = await copyToClipboard(url);
    onToast(
      ok
        ? winner
          ? `Link pemenang ${winner.winnerName} disalin! Siap ditempel ke grup WA.`
          : 'Link halaman Pemenang STNK disalin! Siap ditempel ke grup WA.'
        : 'Gagal menyalin link.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportCsv = () => {
    if (winners.length === 0) {
      onToast('Belum ada data pemenang STNK untuk diekspor.', 'info');
      return;
    }
    const sorted = [...winners].sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month));
    downloadCSV(
      'pemenang-stnk-pddk-tc-sv-ipb.csv',
      [
        'Tahun',
        'Bulan',
        'Nama Pemenang',
        'Jabatan',
        'Skor',
        'Apresiasi / Alasan',
        'Link Instagram',
        'Link Transparansi Bulan',
        'Catatan',
      ],
      sorted.map((w) => [
        String(w.year),
        MONTH_NAMES[(w.month || 1) - 1] || String(w.month),
        w.winnerName,
        w.role || '',
        w.score || '',
        w.reason || '',
        normalizeIgUrl(w.igUrl),
        w.docUrl || '',
        w.notes || '',
      ])
    );
    onToast('Rekap pemenang STNK berhasil diekspor ke CSV.', 'success');
  };

  const hasSavedDoc = Boolean((state.stnkTransparencyUrl || '').trim());
  const latestIgUrl = latestWinner ? normalizeIgUrl(latestWinner.igUrl) : '';
  const latestIgEmbed = latestWinner ? getIgEmbedUrl(latestWinner.igUrl) : '';
  const formIgUrl = normalizeIgUrl(form.igUrl);
  const formIgEmbed = getIgEmbedUrl(form.igUrl);

  return (
    <div className="space-y-5 animate-in">
      {/* Spotlight Hero */}
      <div className="glass-card p-5 sm:p-6 relative overflow-hidden space-y-4">
        {latestWinner ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <MemberAvatar
                  name={latestWinner.winnerName}
                  photoUrl={latestWinner.photoUrl}
                  sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                  textClass="text-2xl"
                  onPreview={(url, caption) => setLightbox({ url, caption })}
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full btn-primary">
                      <Trophy className="w-3 h-3" /> Pemenang Terbaru ·{' '}
                      {MONTH_NAMES[(latestWinner.month || 1) - 1]} {latestWinner.year}
                    </span>
                    {latestWinner.score && (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/50">
                        Skor: {latestWinner.score}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight truncate">
                    {latestWinner.winnerName}
                  </h2>
                  <p className="text-xs theme-muted truncate">
                    {latestWinner.role || 'Pengurus PDDK TC SV IPB'}
                    {latestWinner.reason ? ` · ${latestWinner.reason}` : ''}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1.5">
                    <a
                      href={buildStnkWaUrl(latestWinner, state.stnkTransparencyUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-600/35 bg-emerald-600/12 hover:bg-emerald-600/20 text-[11px] font-bold text-emerald-900 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Share ke Grup WA
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(latestWinner)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-semibold cursor-pointer transition"
                    >
                      <Copy className="w-3.5 h-3.5" /> Salin Link
                    </button>

                    {latestIgUrl ? (
                      <>
                        <a
                          href={latestIgUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--c-secondary)]/50 bg-[var(--c-secondary)]/16 hover:bg-[var(--c-secondary)]/26 text-[11px] font-bold text-[var(--c-text)] transition"
                        >
                          <Instagram className="w-3.5 h-3.5" /> Lihat Postingan IG
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {latestIgEmbed && (
                          <button
                            type="button"
                            onClick={() => setHeroIgPreviewOpen((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-semibold cursor-pointer transition"
                          >
                            {heroIgPreviewOpen ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" /> Tutup Preview
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" /> Preview IG
                              </>
                            )}
                          </button>
                        )}
                      </>
                    ) : isAdmin ? (
                      <button
                        type="button"
                        onClick={() => openEdit(latestWinner, true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-[var(--c-secondary)]/70 hover:bg-[var(--c-secondary)]/12 text-[11px] font-bold text-[var(--c-text)] cursor-pointer transition"
                      >
                        <Instagram className="w-3.5 h-3.5" /> + Tautkan Postingan IG
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(latestWinner)}
                    className="px-3 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => openAdd(currentMonth, selectedYear)}
                    className="px-3.5 py-2 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah
                  </button>
                </div>
              )}
            </div>

            {heroIgPreviewOpen && latestIgEmbed && (
              <div className="pt-3 border-t theme-border flex justify-center">
                <div className="w-full max-w-[400px] rounded-2xl overflow-hidden border theme-border bg-white">
                  <iframe
                    src={latestIgEmbed}
                    title={`Postingan Instagram ${latestWinner.winnerName}`}
                    className="w-full h-[460px] border-0"
                    loading="lazy"
                    allow="encrypted-media"
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl btn-primary flex items-center justify-center shrink-0">
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold tracking-tight">Pemenang STNK Bulanan</h2>
                <p className="text-xs theme-muted mt-0.5 max-w-xl">
                  Catat penerima apresiasi STNK setiap bulan lengkap dengan tautan postingan Instagram, share link ke grup WA, dan dokumen transparansi penilaian.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={buildStnkWaUrl(null, state.stnkTransparencyUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl border border-emerald-600/35 bg-emerald-600/12 hover:bg-emerald-600/20 text-xs font-bold text-emerald-900 flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Share WA
              </a>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openAdd(currentMonth, selectedYear)}
                  className="px-4 py-2.5 rounded-xl btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Tambah Pemenang Bulan Ini
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Toolbar & Year Filter */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedYear === yr ? 'btn-primary' : 'border theme-border hover:bg-black/5'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari pemenang / bulan..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border theme-border bg-transparent text-xs"
              />
            </div>
            <a
              href={buildStnkWaUrl(null, state.stnkTransparencyUrl)}
              target="_blank"
              rel="noopener noreferrer"
              title="Bagikan halaman Pemenang STNK ke grup WhatsApp"
              className="px-3 py-1.5 rounded-xl border border-emerald-600/35 bg-emerald-600/12 hover:bg-emerald-600/20 text-xs font-bold text-emerald-900 flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" /> Share WA
            </a>
            <button
              type="button"
              onClick={() => handleCopyShareLink(null)}
              title="Salin link halaman Pemenang STNK"
              className="p-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdd(currentMonth, selectedYear)}
                className="px-3.5 py-1.5 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Pemenang
              </button>
            )}
          </div>
        </div>

        {/* 12-Month Status Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-1.5 pt-2 border-t theme-border">
          {MONTH_NAMES.map((mn, idx) => {
            const mNum = idx + 1;
            const win = monthStatusMap[mNum];
            const isFilled = Boolean(win);
            return (
              <button
                key={mn}
                type="button"
                disabled={!isAdmin && !isFilled}
                onClick={() => {
                  if (win) {
                    if (isAdmin) {
                      openEdit(win);
                    } else {
                      setHighlightedWinnerId(win.id);
                    }
                  } else if (isAdmin) {
                    openAdd(mNum, selectedYear);
                  }
                }}
                title={
                  win
                    ? `${mn} ${selectedYear}: ${win.winnerName}`
                    : isAdmin
                    ? `Klik untuk menambah pemenang ${mn} ${selectedYear}`
                    : `${mn} ${selectedYear}: Belum ada pemenang`
                }
                className={`px-2 py-2 rounded-xl border text-center transition text-[11px] ${
                  isFilled
                    ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 font-bold cursor-pointer hover:bg-emerald-500/20'
                    : isAdmin
                    ? 'theme-border border-dashed theme-muted hover:bg-black/5 cursor-pointer'
                    : 'theme-border opacity-50'
                }`}
              >
                <div className="flex items-center justify-center gap-0.5">
                  <span>{mn.slice(0, 3)}</span>
                  {isFilled && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                </div>
                {win && (
                  <p className="text-[9px] truncate opacity-85 mt-0.5">
                    {win.winnerName.split(' ')[0]}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Monthly Winners Grid */}
      {filteredWinners.length === 0 ? (
        <div className="glass-card p-10 text-center space-y-2">
          <Award className="w-8 h-8 theme-muted mx-auto opacity-60" />
          <p className="text-sm font-bold">
            {query.trim()
              ? 'Tidak ada pemenang yang cocok dengan pencarian.'
              : `Belum ada pemenang STNK untuk tahun ${selectedYear}.`}
          </p>
          <p className="text-xs theme-muted">
            {isAdmin
              ? 'Klik salah satu kotak bulan di atas atau tombol Tambah Pemenang untuk mulai mencatat.'
              : 'Data pemenang STNK akan tampil di sini setelah ditambahkan pengurus.'}
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredWinners.map((w) => {
            const igUrl = normalizeIgUrl(w.igUrl);
            const igEmbed = getIgEmbedUrl(w.igUrl);
            const isPreviewOpen = Boolean(previewIgIds[w.id]);
            const isHighlighted = highlightedWinnerId === w.id;

            return (
              <article
                key={w.id}
                id={`stnk-card-${w.id}`}
                className={`glass-card glass-card-hover p-5 flex flex-col justify-between gap-3.5 transition ${
                  isHighlighted ? 'ring-2 ring-[var(--c-secondary)]' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[var(--c-primary)]/50">
                      <Sparkles className="w-3 h-3" /> {MONTH_NAMES[(w.month || 1) - 1]} {w.year}
                    </span>
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(w)}
                          className="p-1.5 rounded-lg border theme-border hover:bg-black/5 cursor-pointer"
                          title="Edit pemenang"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(w)}
                          className="p-1.5 rounded-lg border theme-border text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                          title="Hapus pemenang"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <MemberAvatar
                      name={w.winnerName}
                      photoUrl={w.photoUrl}
                      sizeClass="w-14 h-14"
                      textClass="text-base"
                      onPreview={(url, caption) => setLightbox({ url, caption })}
                    />
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-sm truncate">{w.winnerName}</h3>
                      <p className="text-[11px] theme-muted truncate">
                        {w.role || 'Pengurus PDDK'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {w.score && (
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/50">
                            Skor: {w.score}
                          </span>
                        )}
                        {isAdmin && !w.photoUrl && (
                          <button
                            type="button"
                            onClick={() => openEdit(w)}
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border border-dashed theme-border hover:bg-black/5 cursor-pointer"
                          >
                            <Camera className="w-2.5 h-2.5" /> + Foto
                          </button>
                        )}
                        {isAdmin && !igUrl && (
                          <button
                            type="button"
                            onClick={() => openEdit(w, true)}
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border border-dashed border-[var(--c-secondary)]/70 hover:bg-[var(--c-secondary)]/12 text-[var(--c-text)] cursor-pointer"
                          >
                            <Instagram className="w-2.5 h-2.5" /> + Tautkan IG
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {w.reason && (
                    <p className="text-xs leading-relaxed opacity-90">{w.reason}</p>
                  )}
                  {w.notes && (
                    <p className="text-[11px] italic theme-muted">{w.notes}</p>
                  )}

                  {isPreviewOpen && igEmbed && (
                    <div className="rounded-xl overflow-hidden border theme-border bg-white">
                      <iframe
                        src={igEmbed}
                        title={`Postingan Instagram ${w.winnerName}`}
                        className="w-full h-[380px] border-0"
                        loading="lazy"
                        allow="encrypted-media"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 pt-2.5 border-t theme-border">
                  {(igUrl || w.docUrl) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {igUrl && (
                        <>
                          <a
                            href={igUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 min-w-[115px] px-3 py-1.5 rounded-xl border border-[var(--c-secondary)]/50 bg-[var(--c-secondary)]/16 hover:bg-[var(--c-secondary)]/26 text-xs font-bold flex items-center justify-center gap-1.5 text-[var(--c-text)] transition"
                          >
                            <Instagram className="w-3.5 h-3.5" /> Postingan IG
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {igEmbed && (
                            <button
                              type="button"
                              onClick={() => toggleCardIgPreview(w.id)}
                              title={isPreviewOpen ? 'Tutup preview postingan IG' : 'Lihat preview postingan IG'}
                              className="p-1.5 rounded-xl border theme-border hover:bg-black/5 cursor-pointer"
                            >
                              {isPreviewOpen ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </>
                      )}
                      {w.docUrl && (
                        <a
                          href={safeUrl(w.docUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 min-w-[125px] px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-bold flex items-center justify-center gap-1.5 text-[var(--c-text)]"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" /> Penilaian{' '}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <a
                      href={buildStnkWaUrl(w, state.stnkTransparencyUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 px-3 py-1.5 rounded-xl border border-emerald-600/35 bg-emerald-600/10 hover:bg-emerald-600/18 text-xs font-bold text-emerald-900 flex items-center justify-center gap-1.5 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Share ke Grup WA
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(w)}
                      className="p-1.5 rounded-xl border theme-border hover:bg-black/5 cursor-pointer"
                      title="Salin link pemenang ini"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Bottom Section: Transparency Scoring Document Link */}
      <section className="glass-card p-5 sm:p-6 border-l-4 border-l-[var(--c-secondary)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[var(--c-secondary)]/20 text-[var(--c-text)] border border-[var(--c-secondary)]/45 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base">
                Dokumen Transparansi Penilaian STNK
              </h3>
              <p className="text-xs theme-muted mt-0.5">
                {state.stnkTransparencyNote?.trim() ||
                  'Tautan resmi rekap skor, indikator penilaian, dan transparansi pemilihan pemenang STNK setiap bulan.'}
              </p>
            </div>
          </div>
          {isAdmin && !editingDoc && (
            <button
              type="button"
              onClick={() => {
                setDocUrlDraft(state.stnkTransparencyUrl || '');
                setDocNoteDraft(state.stnkTransparencyNote || '');
                setEditingDoc(true);
              }}
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" /> {hasSavedDoc ? 'Ubah Link' : 'Input Link'}
            </button>
          )}
        </div>

        {editingDoc || (isAdmin && !hasSavedDoc) ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveTransparency(docUrlDraft.trim(), docNoteDraft.trim());
              setEditingDoc(false);
            }}
            className="space-y-3 p-4 rounded-2xl border theme-border bg-black/[0.02] text-xs"
          >
            <label className="block space-y-1">
              <span className="font-semibold flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[var(--c-secondary)]" /> Link Dokumen Transparansi Penilaian (Google Sheets / Docs / Drive)
              </span>
              <input
                value={docUrlDraft}
                onChange={(e) => setDocUrlDraft(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/... atau https://drive.google.com/..."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Keterangan Singkat (opsional)</span>
              <input
                value={docNoteDraft}
                onChange={(e) => setDocNoteDraft(e.target.value)}
                placeholder="Contoh: Berisi bobot kehadiran, keaktifan, ketepatan deadline & rekap nilai per bulan."
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {editingDoc && (
                <button
                  type="button"
                  onClick={() => setEditingDoc(false)}
                  className="px-3.5 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold cursor-pointer"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl btn-primary font-bold cursor-pointer"
              >
                Simpan Link Transparansi
              </button>
            </div>
          </form>
        ) : hasSavedDoc ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border theme-border bg-black/[0.02]">
            <p className="text-xs font-mono truncate flex-1 min-w-[200px] theme-muted">
              {state.stnkTransparencyUrl}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(state.stnkTransparencyUrl || '');
                  onToast(
                    ok ? 'Link transparansi penilaian disalin!' : 'Gagal menyalin link.',
                    ok ? 'success' : 'error'
                  );
                }}
                className="px-3 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Salin Link
              </button>
              <a
                href={safeUrl(state.stnkTransparencyUrl || '')}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl btn-primary text-xs font-bold flex items-center gap-1.5"
              >
                Buka Dokumen <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <p className="text-xs theme-muted italic">
            Tautan dokumen transparansi penilaian belum ditambahkan.
          </p>
        )}
      </section>

      {/* Add / Edit Winner Modal */}
      <TcModal
        open={modalOpen}
        title={editing ? 'Edit Pemenang STNK' : 'Tambah Pemenang STNK'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-lg"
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
              form="stnk-form"
              className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Pemenang'}
            </button>
          </>
        }
      >
        <form
          id="stnk-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.winnerName.trim()) return;
            onSaveWinner(
              {
                ...form,
                winnerName: form.winnerName.trim(),
                role: (form.role || '').trim(),
                score: (form.score || '').trim(),
                reason: (form.reason || '').trim(),
                igUrl: normalizeIgUrl(form.igUrl),
                docUrl: (form.docUrl || '').trim(),
                notes: (form.notes || '').trim(),
              },
              !editing
            );
            setSelectedYear(form.year);
            setModalOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold">Bulan</span>
              <select
                value={form.month}
                onChange={(e) => setForm({ ...form, month: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                {MONTH_NAMES.map((mn, i) => (
                  <option key={mn} value={i + 1}>
                    {mn}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Tahun</span>
              <input
                type="number"
                min={2024}
                max={2035}
                value={form.year}
                onChange={(e) => setForm({ ...form, year: Number(e.target.value) || currentYear })}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>

          {state.members.length > 0 && (
            <label className="block space-y-1">
              <span className="font-semibold">Pilih dari Database Pengurus (opsional)</span>
              <select
                value={form.memberId || ''}
                onChange={(e) => {
                  const id = e.target.value;
                  const mem = state.members.find((m) => m.id === id);
                  if (!mem) {
                    setForm((prev) => ({ ...prev, memberId: '' }));
                    return;
                  }
                  setForm((prev) => ({
                    ...prev,
                    memberId: mem.id,
                    winnerName: mem.name,
                    role: `${mem.role} · ${mem.major} ${mem.batch}`,
                    photoUrl: prev.photoUrl || mem.photoLink || '',
                    igUrl: prev.igUrl || (mem.ig ? normalizeIgUrl(mem.ig) : ''),
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              >
                <option value="">— Pilih anggota atau isi manual di bawah —</option>
                {state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold">Nama Pemenang *</span>
              <input
                required
                value={form.winnerName}
                onChange={(e) => setForm({ ...form, winnerName: e.target.value })}
                placeholder="Nama lengkap pemenang"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">Skor / Nilai (opsional)</span>
              <input
                value={form.score || ''}
                onChange={(e) => setForm({ ...form, score: e.target.value })}
                placeholder="Contoh: 94.5 / 100"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold">Jabatan / Divisi (opsional)</span>
            <input
              value={form.role || ''}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              placeholder="Contoh: Staf · AKN 63"
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold">Apresiasi / Alasan Terpilih (opsional)</span>
            <textarea
              rows={2}
              value={form.reason || ''}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Contoh: Kehadiran penuh, sangat aktif membantu eksekusi proker & tepat waktu."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>

          <MemberPhotoPicker
            label="Foto Pemenang / Poster STNK (opsional)"
            value={form.photoUrl || ''}
            onChange={(photoUrl) => setForm((prev) => ({ ...prev, photoUrl }))}
            state={state}
            driveToken={driveToken}
            onConnectDrive={onConnectDrive}
            onDriveTokenExpired={onDriveTokenExpired}
            onToast={onToast}
            maxDim={420}
            maxBytes={28000}
          />

          <div className="p-3.5 rounded-2xl border theme-border bg-black/[0.02] space-y-2">
            <label className="block space-y-1">
              <span className="font-semibold flex items-center gap-1.5">
                <Instagram className="w-3.5 h-3.5" /> Tautkan Postingan / Reel Instagram (opsional)
              </span>
              <input
                ref={igInputRef}
                value={form.igUrl || ''}
                onChange={(e) => {
                  setForm({ ...form, igUrl: e.target.value });
                  setModalIgPreviewOpen(false);
                }}
                placeholder="https://www.instagram.com/p/... atau /reel/... atau @username"
                className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
              />
            </label>
            <p className="text-[11px] theme-muted">
              Tempel link postingan atau reel pengumuman pemenang STNK di Instagram. Pengunjung bisa langsung membukanya atau melihat preview postingannya.
            </p>
            {formIgUrl && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href={formIgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 text-[11px] font-semibold"
                >
                  <ExternalLink className="w-3 h-3" /> Cek Link IG
                </a>
                {formIgEmbed && (
                  <button
                    type="button"
                    onClick={() => setModalIgPreviewOpen((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 text-[11px] font-semibold cursor-pointer"
                  >
                    {modalIgPreviewOpen ? (
                      <>
                        <EyeOff className="w-3 h-3" /> Tutup Preview
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" /> Lihat Preview
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
            {modalIgPreviewOpen && formIgEmbed && (
              <div className="rounded-xl overflow-hidden border theme-border bg-white mt-2">
                <iframe
                  src={formIgEmbed}
                  title="Preview postingan Instagram"
                  className="w-full h-[360px] border-0"
                  loading="lazy"
                  allow="encrypted-media"
                />
              </div>
            )}
          </div>

          <label className="block space-y-1">
            <span className="font-semibold">Link Transparansi Bulan Ini (opsional)</span>
            <input
              value={form.docUrl || ''}
              onChange={(e) => setForm({ ...form, docUrl: e.target.value })}
              placeholder="https://docs.google.com/spreadsheets/..."
              className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent"
            />
          </label>
        </form>
      </TcModal>

      <ProkerImageLightbox image={lightbox} onClose={() => setLightbox(null)} />

      <TcConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Pemenang STNK?"
        message={`Hapus catatan pemenang "${deleting?.winnerName || ''}" (${
          deleting ? `${MONTH_NAMES[(deleting.month || 1) - 1]} ${deleting.year}` : ''
        })?`}
        confirmLabel="Hapus"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) onDeleteWinner(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
