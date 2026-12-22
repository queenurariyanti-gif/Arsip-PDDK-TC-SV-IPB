import {
  AlertCircle,
  BellRing,
  CalendarCheck2,
  CalendarPlus,
  Loader2,
  Lock,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  BirthdayReminderConfig,
  SyncedBirthdayEvent,
} from '../../lib/googleCalendar';

export function GoogleMarkIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-4 h-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function TcBirthdayCalendarPanel({
  hasBirthdayAccess,
  totalMembers,
  calendarToken,
  userEmail,
  connecting,
  loadingEvents,
  busy,
  errorText,
  syncedEvents,
  config,
  syncProgress,
  onConfigChange,
  onConnectCalendar,
  onRefreshEvents,
  onRequestBulkSync,
  onRequestBulkDelete,
}: {
  hasBirthdayAccess: boolean;
  totalMembers: number;
  calendarToken: string | null;
  userEmail: string;
  connecting: boolean;
  loadingEvents: boolean;
  busy: boolean;
  errorText: string | null;
  syncedEvents: Record<string, SyncedBirthdayEvent>;
  config: BirthdayReminderConfig;
  syncProgress: { done: number; total: number } | null;
  onConfigChange: (next: BirthdayReminderConfig) => void;
  onConnectCalendar: () => Promise<void>;
  onRefreshEvents: () => Promise<void>;
  onRequestBulkSync: () => void;
  onRequestBulkDelete: () => void;
}) {
  const syncedCount = Object.keys(syncedEvents).length;

  if (!hasBirthdayAccess) {
    return (
      <div className="glass-card p-4 flex items-center gap-3 text-xs">
        <div className="w-9 h-9 rounded-xl bg-black/[0.05] flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4 theme-muted" />
        </div>
        <div className="min-w-0">
          <p className="font-bold">Pengingat Google Calendar Khusus Akses Fams&apos;s Birthday</p>
          <p className="text-[11px] theme-muted">
            Fitur sinkronisasi reminder posting ulang tahun ke Google Calendar hanya aktif bagi pengurus yang diberi akses <strong>Pengurus &amp; Fams&apos;s Birthday</strong> oleh Admin Utama.
          </p>
        </div>
      </div>
    );
  }

  if (!calendarToken) {
    return (
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[var(--c-secondary)]/30">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl btn-secondary flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="font-extrabold text-sm">
              Reminder Posting Ulang Tahun ke Google Calendar
            </h3>
            <p className="text-xs theme-muted leading-relaxed">
              Hubungkan Google Calendar kamu untuk membuat pengingat tahunan otomatis setiap ada anggota yang berulang tahun—lengkap dengan handle Instagram, link foto, dan status ucapan.
            </p>
            {errorText && (
              <p className="text-[11px] text-[#BA0001] font-semibold flex items-center gap-1 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {errorText}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          disabled={connecting}
          onClick={() => void onConnectCalendar()}
          className="px-4 py-2.5 rounded-xl bg-white text-[#1f1f1f] border border-[#dadce0] hover:bg-[#f8f9fa] shadow-xs text-xs font-semibold flex items-center justify-center gap-2.5 shrink-0 cursor-pointer transition disabled:opacity-60"
        >
          {connecting ? (
            <Loader2 className="w-4 h-4 animate-spin text-[var(--c-secondary)]" />
          ) : (
            <GoogleMarkIcon />
          )}
          <span>{connecting ? 'Menghubungkan...' : 'Hubungkan Google Calendar'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="glass-card p-4 sm:p-5 space-y-4 border border-[var(--c-secondary)]/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center shrink-0">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-extrabold text-sm flex items-center gap-2 flex-wrap">
              <span>Google Calendar Terhubung</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 tabular-nums">
                {loadingEvents ? 'Memuat...' : `${syncedCount} / ${totalMembers} terpasang`}
              </span>
            </p>
            <p className="text-[11px] theme-muted truncate">
              {userEmail || 'Akun Google aktif'} · Pengingat tahunan otomatis di kalender pribadimu
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || loadingEvents}
            onClick={() => void onRefreshEvents()}
            className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingEvents ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
          {syncedCount > 0 && (
            <button
              type="button"
              disabled={busy || loadingEvents}
              onClick={onRequestBulkDelete}
              className="px-3 py-1.5 rounded-xl border border-[#BA0001]/30 text-[#BA0001] hover:bg-[#BA0001]/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Semua ({syncedCount})
            </button>
          )}
          <button
            type="button"
            disabled={busy || loadingEvents || totalMembers === 0}
            onClick={onRequestBulkSync}
            className="px-4 py-1.5 rounded-xl btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CalendarPlus className="w-3.5 h-3.5" />
            )}
            <span>Sinkronkan Semua ({totalMembers})</span>
          </button>
        </div>
      </div>

      {errorText && (
        <div className="p-3 rounded-xl border border-[#BA0001]/30 bg-[#BA0001]/8 text-xs text-[#BA0001] flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" /> {errorText}
          </span>
          <button
            type="button"
            onClick={() => void onConnectCalendar()}
            className="px-3 py-1 rounded-lg bg-white text-[#1f1f1f] border border-[#dadce0] text-[11px] font-bold cursor-pointer"
          >
            Hubungkan Ulang
          </button>
        </div>
      )}

      {/* Reminder Schedule Options */}
      <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t theme-border text-xs">
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold theme-muted block">Jadwal Reminder Posting</span>
          <select
            value={config.offsetDays}
            disabled={busy}
            onChange={(e) =>
              onConfigChange({ ...config, offsetDays: Number(e.target.value) })
            }
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent font-semibold cursor-pointer"
          >
            <option value={0}>Hari-H Ulang Tahun</option>
            <option value={1}>H-1 (Sehari sebelumnya)</option>
            <option value={2}>H-2 (2 hari sebelumnya)</option>
            <option value={3}>H-3 (3 hari sebelumnya)</option>
          </select>
        </label>
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold theme-muted block">Jam Pengingat (WIB)</span>
          <input
            type="time"
            value={config.time}
            disabled={busy}
            onChange={(e) =>
              onConfigChange({ ...config, time: e.target.value || '08:00' })
            }
            className="w-full px-3 py-2 rounded-xl border theme-border bg-transparent font-semibold"
          />
        </label>
        <label className="flex items-center gap-2.5 px-3 py-2 rounded-xl border theme-border cursor-pointer self-end h-[38px]">
          <input
            type="checkbox"
            checked={config.includePrepAlert}
            disabled={busy}
            onChange={(e) =>
              onConfigChange({ ...config, includePrepAlert: e.target.checked })
            }
            className="accent-[var(--c-secondary)] shrink-0"
          />
          <span className="text-[11px] font-semibold leading-tight">
            {config.offsetDays === 0 ? 'Notif ekstra H-1 (siapin desain)' : 'Notif ekstra 1 jam sebelum'}
          </span>
        </label>
      </div>

      {syncProgress && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span>Menyinkronkan pengingat ke Google Calendar...</span>
            <span className="tabular-nums">
              {syncProgress.done} / {syncProgress.total}
            </span>
          </div>
          <div className="h-2 rounded-full bg-black/8 overflow-hidden">
            <div
              className="h-full bg-[var(--c-secondary)] transition-all duration-200"
              style={{
                width: `${Math.round(
                  (syncProgress.done / Math.max(1, syncProgress.total)) * 100
                )}%`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
