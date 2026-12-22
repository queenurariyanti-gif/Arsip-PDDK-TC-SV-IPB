import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import type { CalendarCategory, CalendarEvent, CalendarType } from '../types';
import { deleteCalendarEvent, saveCalendarEvent } from '../lib/dataService';
import { formatDateId, formatPeriodLabel, LABEL_MAP, LIMITS, todayIso } from '../lib/validation';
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

const MONTH_NAMES = [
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
const DAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function CalendarView({
  calendarType,
  events,
  activePeriodId,
  periods,
  isEditUnlocked,
  onChanged,
  onToast,
}: {
  calendarType: CalendarType;
  events: CalendarEvent[];
  activePeriodId: string;
  periods: string[];
  isEditUnlocked: boolean;
  onChanged: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const now = new Date();
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    calendarType,
    category: (calendarType === 'akademik' ? 'ujian' : 'rapat') as CalendarCategory,
    startDate: todayIso(),
    endDate: '',
    location: '',
    description: '',
    periodId: activePeriodId,
  });

  const scopedEvents = events
    .filter((e) => e.calendarType === calendarType)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDayOfMonth }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const eventsOnDay = (day: number) => {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return scopedEvents.filter((e) => {
      const end = e.endDate || e.startDate;
      return iso >= e.startDate && iso <= end;
    });
  };

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthEvents = scopedEvents.filter(
    (e) => e.startDate.startsWith(monthPrefix) || (e.endDate && e.endDate.startsWith(monthPrefix))
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const openCreate = (presetDate?: string) => {
    setEditing(null);
    setForm({
      title: '',
      calendarType,
      category: calendarType === 'akademik' ? 'ujian' : 'rapat',
      startDate: presetDate || todayIso(),
      endDate: '',
      location: '',
      description: '',
      periodId: activePeriodId,
    });
    setModalOpen(true);
  };

  const openEdit = (e: CalendarEvent) => {
    setEditing(e);
    setForm({
      title: e.title,
      calendarType: e.calendarType,
      category: e.category,
      startDate: e.startDate,
      endDate: e.endDate,
      location: e.location,
      description: e.description,
      periodId: e.periodId,
    });
    setModalOpen(true);
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!form.title.trim() || !form.startDate) {
      onToast('error', 'Judul dan tanggal mulai wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      await saveCalendarEvent({ ...form, calendarType }, editing?.id);
      setModalOpen(false);
      await onChanged();
      onToast('success', editing ? 'Agenda diperbarui.' : 'Agenda baru ditambahkan.');
    } catch {
      onToast('error', 'Gagal menyimpan agenda.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteCalendarEvent(deleteTarget.id);
      setDeleteTarget(null);
      await onChanged();
      onToast('success', 'Agenda dihapus.');
    } catch {
      onToast('error', 'Gagal menghapus agenda.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={calendarType === 'akademik' ? 'Kalender Akademik' : 'Kalender Departemen'}
        description={
          calendarType === 'akademik'
            ? 'Jadwal UTS, UAS, pengisian KRS, libur semester, dan penanda akademik kampus.'
            : 'Jadwal rapat departemen, pelaksanaan proker, pengabdian, dan tenggat LPJ.'
        }
        actions={
          <>
            <div className="inline-flex items-center p-1 bg-[#F3EEF9] rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  viewMode === 'calendar' ? 'bg-white text-[#231932] shadow-xs' : 'text-[#6E6084]'
                }`}
              >
                Kalender
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  viewMode === 'list' ? 'bg-white text-[#231932] shadow-xs' : 'text-[#6E6084]'
                }`}
              >
                Daftar
              </button>
            </div>
            {isEditUnlocked && (
              <button type="button" onClick={() => openCreate()} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                Tambah Agenda
              </button>
            )}
          </>
        }
      />

      {viewMode === 'calendar' ? (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5DDF0] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#231932]">
                {MONTH_NAMES[month]} {year}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="p-2 rounded-lg text-[#6E6084] hover:text-[#231932] hover:bg-[#F3EEF9] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const n = new Date();
                    setYear(n.getFullYear());
                    setMonth(n.getMonth());
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#4A3E5D] hover:bg-[#F3EEF9] cursor-pointer"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="p-2 rounded-lg text-[#6E6084] hover:text-[#231932] hover:bg-[#F3EEF9] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 border-b border-[#E5DDF0] bg-[#FAF8FC]">
              {DAY_HEADERS.map((d) => (
                <div key={d} className="py-2.5 px-2 text-center text-xs font-medium text-[#6E6084]">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-[#E5DDF0]">
              {cells.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} className="min-h-[92px] bg-[#FAF8FC]/60" />;
                }
                const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayEvents = eventsOnDay(day);
                const isToday = iso === todayIso();
                return (
                  <div
                    key={iso}
                    onClick={() => {
                      if (isEditUnlocked) openCreate(iso);
                    }}
                    className={`min-h-[92px] p-2 flex flex-col ${
                      isEditUnlocked ? 'hover:bg-[#FAF8FC] cursor-pointer' : ''
                    }`}
                  >
                    <span
                      className={`text-xs font-mono tabular-nums w-6 h-6 inline-flex items-center justify-center rounded-md ${
                        isToday ? 'bg-[#6D28D9] text-white font-semibold' : 'text-[#4A3E5D]'
                      }`}
                    >
                      {day}
                    </span>
                    <div className="mt-1 space-y-1">
                      {dayEvents.slice(0, 2).map((evt) => (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isEditUnlocked) openEdit(evt);
                          }}
                          className="block w-full text-left text-[11px] leading-tight truncate px-1.5 py-1 rounded bg-[#F3EEF9] text-[#4C1D95] hover:bg-[#EAE2F4] cursor-pointer"
                        >
                          {evt.title}
                        </button>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="block text-[10px] text-[#6E6084] px-1">
                          +{dayEvents.length - 2} lainnya
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5DDF0]">
              <h3 className="text-sm font-semibold text-[#231932]">
                Agenda {MONTH_NAMES[month]} {year}
              </h3>
            </div>
            {monthEvents.length === 0 ? (
              <p className="px-6 py-8 text-sm text-[#6E6084]">Tidak ada agenda di bulan ini.</p>
            ) : (
              <div className="divide-y divide-[#E5DDF0]">
                {monthEvents.map((evt) => (
                  <div key={evt.id} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#6E6084]">
                        {LABEL_MAP.calendarCategory[evt.category]}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDateId(evt.startDate, true)}
                          {evt.endDate && evt.endDate !== evt.startDate && ` – ${formatDateId(evt.endDate, true)}`}
                        </span>
                        {evt.location && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            {evt.location}
                          </>
                        )}
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-[#231932]">{evt.title}</p>
                      {evt.description && (
                        <p className="mt-1 text-xs text-[#6E6084] leading-relaxed">{evt.description}</p>
                      )}
                    </div>
                    {isEditUnlocked && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(evt)}
                          aria-label={`Ubah ${evt.title}`}
                          className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(evt)}
                          aria-label={`Hapus ${evt.title}`}
                          className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : scopedEvents.length === 0 ? (
        <EmptyState
          title="Belum ada agenda terdaftar"
          description="Tambahkan jadwal penting agar seluruh pengurus dapat melihat linimasa dengan jelas."
          action={
            isEditUnlocked ? (
              <button type="button" onClick={() => openCreate()} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                Tambah Agenda
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden divide-y divide-[#E5DDF0]">
          {scopedEvents.map((evt) => (
            <div key={evt.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#231932]">{evt.title}</p>
                <p className="text-xs text-[#6E6084] mt-0.5">
                  {LABEL_MAP.calendarCategory[evt.category]}
                  {evt.location && ` · ${evt.location}`}
                </p>
                {evt.description && <p className="text-xs text-[#6E6084] mt-1">{evt.description}</p>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-mono tabular-nums text-[#6D28D9]">
                  {formatDateId(evt.startDate, true)}
                  {evt.endDate && evt.endDate !== evt.startDate && ` – ${formatDateId(evt.endDate, true)}`}
                </span>
                {isEditUnlocked && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(evt)}
                      className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(evt)}
                      className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#BE123C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Agenda' : 'Tambah Agenda Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Judul Agenda" required>
            <input
              type="text"
              required
              maxLength={LIMITS.title}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kategori">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as CalendarCategory })}
                className={inputCls}
              >
                {(Object.keys(LABEL_MAP.calendarCategory) as CalendarCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {LABEL_MAP.calendarCategory[cat]}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Tanggal Mulai" required>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Tanggal Selesai (opsional)">
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="Lokasi / Platform">
            <input
              type="text"
              maxLength={LIMITS.location}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Keterangan Singkat">
            <textarea
              rows={3}
              maxLength={LIMITS.description}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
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
        title="Hapus Agenda"
        message={`Hapus agenda "${deleteTarget?.title || ''}" dari kalender?`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
