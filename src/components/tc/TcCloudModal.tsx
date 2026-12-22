import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  DownloadCloud,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  MailCheck,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserPlus,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../lib/firebase';
import {
  addAuthorizedEmail,
  listAuthorizedEmails,
  removeAuthorizedEmail,
  SECTION_PERMISSION_META,
  updateAuthorizedEmailAccess,
  type AuthorizedEmailEntry,
} from '../../lib/tcCloudSync';
import type { TcToast } from '../../tcTypes';
import { TcEmailAuthForm } from './TcEmailAuthForm';
import { TcModal } from './TcUi';

export type CloudSyncState =
  | 'signed-out'
  | 'connecting'
  | 'synced'
  | 'syncing'
  | 'empty-cloud'
  | 'unverified'
  | 'permission-denied'
  | 'error';

function SectionCheckGrid({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5 text-[10px]">
        <button
          type="button"
          onClick={() => onChange(['letters'])}
          className="px-2 py-1 rounded-lg border theme-border hover:bg-black/5 font-semibold cursor-pointer"
        >
          Hanya Surat
        </button>
        <button
          type="button"
          onClick={() => onChange(['attendance'])}
          className="px-2 py-1 rounded-lg border theme-border hover:bg-black/5 font-semibold cursor-pointer"
        >
          Hanya Absensi
        </button>
        <button
          type="button"
          onClick={() => onChange(['members'])}
          className="px-2 py-1 rounded-lg border theme-border hover:bg-black/5 font-semibold cursor-pointer"
        >
          Fams&apos;s Birthday
        </button>
        <button
          type="button"
          onClick={() => onChange(['letters', 'attendance'])}
          className="px-2 py-1 rounded-lg border theme-border hover:bg-black/5 font-semibold cursor-pointer"
        >
          Surat &amp; Absensi
        </button>
        <button
          type="button"
          onClick={() => onChange(SECTION_PERMISSION_META.map((m) => m.key))}
          className="px-2 py-1 rounded-lg border theme-border hover:bg-black/5 font-semibold cursor-pointer"
        >
          Pilih Semua
        </button>
        <button
          type="button"
          onClick={() => onChange([])}
          className="px-2 py-1 rounded-lg border theme-border hover:bg-black/5 font-semibold cursor-pointer"
        >
          Kosongkan
        </button>
      </div>
      <div className="grid sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
        {SECTION_PERMISSION_META.map((item) => {
          const checked = selected.includes('*') || selected.includes(item.key);
          return (
            <label
              key={item.key}
              className={`flex items-start gap-2 p-2 rounded-xl border text-[11px] cursor-pointer transition ${
                checked
                  ? 'border-[var(--c-secondary)] bg-[var(--c-secondary)]/10'
                  : 'theme-border hover:bg-black/[0.03]'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const base = selected.includes('*')
                    ? SECTION_PERMISSION_META.map((m) => m.key)
                    : selected;
                  if (base.includes(item.key)) {
                    onChange(base.filter((x) => x !== item.key));
                  } else {
                    onChange([...base, item.key]);
                  }
                }}
                className="accent-[var(--c-secondary)] mt-0.5 shrink-0"
              />
              <span className="min-w-0 leading-tight">
                <strong className="block">{item.label}</strong>
                <span className="text-[10px] theme-muted">{item.desc}</span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function formatAllowedSummary(entry: AuthorizedEmailEntry): string {
  if (entry.role === 'admin' || entry.allowedSections.includes('*')) {
    return 'Akses Penuh (Semua Menu)';
  }
  if (entry.allowedSections.length === 0) {
    return 'Hanya Lihat (Tidak bisa edit)';
  }
  const labels = entry.allowedSections.map(
    (k) => SECTION_PERMISSION_META.find((m) => m.key === k)?.label || k
  );
  return `Edit: ${labels.join(', ')}`;
}

export function TcCloudModal({
  open,
  user,
  syncState,
  lastSyncedLabel,
  cloudDocCount,
  isBootstrappedAdmin,
  myAllowedSections,
  onClose,
  onSignIn,
  onEmailAuthSuccess,
  onResendVerification,
  onRefreshVerification,
  onOpenAdminPin,
  onSignOut,
  onUploadAll,
  onPullNow,
  onToast,
}: {
  open: boolean;
  user: User | null;
  syncState: CloudSyncState;
  lastSyncedLabel: string;
  cloudDocCount: number;
  isBootstrappedAdmin: boolean;
  myAllowedSections: string[] | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onEmailAuthSuccess?: (user: User, mode: 'login' | 'register') => void;
  onResendVerification?: () => Promise<void>;
  onRefreshVerification?: () => Promise<void>;
  onOpenAdminPin?: () => void;
  onSignOut: () => Promise<void>;
  onUploadAll: () => Promise<void>;
  onPullNow: () => Promise<void>;
  onToast: (msg: string, type?: TcToast['type']) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [emails, setEmails] = useState<AuthorizedEmailEntry[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);

  // Add form state
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'pengurus' | 'admin'>('pengurus');
  const [newSections, setNewSections] = useState<string[]>(['letters']);

  // Edit existing access state
  const [editingEntry, setEditingEntry] = useState<AuthorizedEmailEntry | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<'pengurus' | 'admin'>('pengurus');
  const [editSections, setEditSections] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !user || !isBootstrappedAdmin) return;
    setLoadingEmails(true);
    listAuthorizedEmails()
      .then(setEmails)
      .catch(() => setEmails([]))
      .finally(() => setLoadingEmails(false));
  }, [open, user, isBootstrappedAdmin]);

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newEmail.trim()) return;
    setBusy(true);
    try {
      await addAuthorizedEmail(
        newEmail,
        newName,
        newRole,
        newRole === 'admin' ? ['*'] : newSections,
        user.uid
      );
      const updated = await listAuthorizedEmails();
      setEmails(updated);
      setNewEmail('');
      setNewName('');
      setNewRole('pengurus');
      setNewSections(['letters']);
      onToast('Akun pengurus & izin akses menu berhasil disimpan!', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambahkan email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleStartEdit = (entry: AuthorizedEmailEntry) => {
    setEditingEntry(entry);
    setEditName(entry.displayName);
    setEditRole(entry.role);
    setEditSections(
      entry.allowedSections.includes('*')
        ? SECTION_PERMISSION_META.map((m) => m.key)
        : [...entry.allowedSections]
    );
  };

  const handleSaveEdit = async () => {
    if (!editingEntry) return;
    setBusy(true);
    try {
      const nextSections = editRole === 'admin' ? ['*'] : editSections;
      await updateAuthorizedEmailAccess(editingEntry.id, editName, editRole, nextSections);
      setEmails((prev) =>
        prev.map((x) =>
          x.id === editingEntry.id
            ? { ...x, displayName: editName.trim() || x.displayName, role: editRole, allowedSections: nextSections }
            : x
        )
      );
      setEditingEntry(null);
      onToast('Izin akses menu berhasil diperbarui!', 'success');
    } catch {
      onToast('Gagal memperbarui izin akses.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveEmail = async (entry: AuthorizedEmailEntry) => {
    setBusy(true);
    try {
      await removeAuthorizedEmail(entry.id);
      setEmails((prev) => prev.filter((x) => x.id !== entry.id));
      if (editingEntry?.id === entry.id) setEditingEntry(null);
      onToast(`Akses untuk ${entry.email} dicabut.`, 'info');
    } catch {
      onToast('Gagal mencabut akses email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const statusMeta = () => {
    switch (syncState) {
      case 'synced':
        return {
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
          title: 'Sinkronisasi Otomatis Aktif',
          desc: `Setiap perubahan langsung tersimpan ke Firebase Firestore tanpa perlu klik manual (${cloudDocCount} bagian${
            lastSyncedLabel ? ` · Terakhir ${lastSyncedLabel}` : ''
          }).`,
        };
      case 'syncing':
      case 'connecting':
        return {
          icon: <Loader2 className="w-5 h-5 text-[var(--c-secondary)] animate-spin shrink-0" />,
          title: 'Menyinkronkan Otomatis...',
          desc: 'Perubahan sedang diunggah langsung ke database Firestore.',
        };
      case 'empty-cloud':
        return {
          icon: <Cloud className="w-5 h-5 text-amber-600 shrink-0" />,
          title: 'Menyiapkan Database Awal...',
          desc: isBootstrappedAdmin
            ? 'Sedang mengunggah data awal secara otomatis ke Firebase Firestore.'
            : 'Database masih kosong. Hubungi Admin Utama untuk membuka sinkronisasi awal.',
        };
      case 'unverified':
        return {
          icon: <MailCheck className="w-5 h-5 text-amber-600 shrink-0" />,
          title: 'Verifikasi Email Diperlukan',
          desc: `Kami sudah mengirim tautan verifikasi ke ${user?.email || 'emailmu'}. Klik tautan tersebut lalu tekan "Saya Sudah Verifikasi" agar sinkronisasi Firestore aktif.`,
        };
      case 'permission-denied':
        return {
          icon: <CloudOff className="w-5 h-5 text-[#BA0001] shrink-0" />,
          title: 'Email Belum Terdaftar',
          desc: `Akun ${user?.email || ''} belum diberi akses oleh Admin Utama (${BOOTSTRAPPED_ADMIN_EMAIL}).`,
        };
      case 'error':
        return {
          icon: <CloudOff className="w-5 h-5 text-[#BA0001] shrink-0" />,
          title: 'Sinkronisasi Mengalami Kendala',
          desc: 'Data tetap aman tersimpan di perangkat ini dan akan mencoba tersinkronisasi ulang saat koneksi stabil.',
        };
      default:
        return {
          icon: <CloudOff className="w-5 h-5 theme-muted shrink-0" />,
          title: 'Belum Terhubung ke Database',
          desc: 'Masuk dengan Email & Password atau akun Google agar perubahan langsung tersinkronisasi otomatis ke database Firestore yang sama.',
        };
    }
  };

  const info = statusMeta();
  const myAccessLabel = isBootstrappedAdmin
    ? 'Admin Utama (Akses Penuh)'
    : !myAllowedSections
    ? 'Belum ada izin edit'
    : myAllowedSections.includes('*')
    ? 'Admin Penuh (Semua Menu)'
    : myAllowedSections.length === 0
    ? 'Hanya Lihat'
    : myAllowedSections
        .map((k) => SECTION_PERMISSION_META.find((m) => m.key === k)?.label || k)
        .join(', ');

  return (
    <TcModal
      open={open}
      title="Akses Pengurus & Sinkronisasi Otomatis"
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2 rounded-xl btn-primary text-xs font-bold cursor-pointer"
        >
          Selesai
        </button>
      }
    >
      {/* Status Box */}
      <div className="p-4 rounded-2xl border theme-border bg-black/[0.025] flex items-start gap-3">
        {info.icon}
        <div className="space-y-0.5 text-xs">
          <p className="font-bold text-sm">{info.title}</p>
          <p className="theme-muted leading-relaxed">{info.desc}</p>
        </div>
      </div>

      {/* Auth Section */}
      {!user ? (
        <div className="space-y-4">
          <TcEmailAuthForm
            onBusyChange={setBusy}
            onSuccess={(u, mode) => {
              onEmailAuthSuccess?.(u, mode);
            }}
          />

          <div className="relative flex items-center gap-3 text-[11px] theme-muted">
            <div className="flex-1 h-px bg-[var(--c-border)]" />
            <span>atau</span>
            <div className="flex-1 h-px bg-[var(--c-border)]" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSignIn();
              } finally {
                setBusy(false);
              }
            }}
            className="w-full py-2.5 rounded-xl btn-secondary text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" /> Masuk dengan Google
          </button>

          {onOpenAdminPin && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdminPin();
              }}
              className="w-full py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" /> Masuk Menggunakan Kode Admin (PIN)
            </button>
          )}

          <p className="text-[11px] theme-muted text-center leading-relaxed">
            Baik login Email &amp; Password maupun Google terhubung ke database Firestore yang sama dan mengikuti izin menu akunmu.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Current User Card */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border theme-border">
            <div className="min-w-0 space-y-0.5">
              <p className="font-bold text-xs flex items-center gap-1.5 flex-wrap">
                {user.displayName || 'Akun Pengurus'}
                {isBootstrappedAdmin && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full btn-primary">
                    <ShieldCheck className="w-3 h-3" /> Admin Utama
                  </span>
                )}
              </p>
              <p className="text-[11px] theme-muted truncate">{user.email}</p>
              <p className="text-[11px] font-semibold text-[var(--c-secondary)]">
                {syncState === 'unverified'
                  ? 'Status: Menunggu verifikasi email'
                  : `Izin akun ini: ${myAccessLabel}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          </div>

          {syncState === 'unverified' && (
            <div className="p-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 space-y-3 text-xs">
              <p className="leading-relaxed">
                Demi keamanan database bersama, akun Email &amp; Password perlu memverifikasi alamat email terlebih dahulu sebelum membaca atau menyimpan data Firestore. Periksa kotak masuk atau folder <strong>Spam</strong> di <strong>{user.email}</strong>.
              </p>
              <div className="flex flex-wrap gap-2">
                {onRefreshVerification && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onRefreshVerification();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl btn-primary font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    Saya Sudah Verifikasi
                  </button>
                )}
                {onResendVerification && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onResendVerification();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl border theme-border bg-white/60 hover:bg-white/90 font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <MailCheck className="w-3.5 h-3.5" /> Kirim Ulang Email
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Admin Utama: Manage Per-Menu Access */}
          {isBootstrappedAdmin && (
            <div className="space-y-4 pt-2 border-t theme-border">
              <div>
                <h4 className="font-bold text-sm flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-[var(--c-secondary)]" /> Atur Akses Menu per Akun Pengurus
                </h4>
                <p className="text-[11px] theme-muted">
                  Pilih menu mana saja yang boleh diedit oleh setiap akun (misalnya hanya <strong>Upload &amp; Tracker Surat</strong> atau hanya <strong>Absensi RADEPT</strong>). Aturan ini juga dikunci langsung di keamanan Firestore.
                </p>
              </div>

              {/* Add Form */}
              <form onSubmit={handleAddEmail} className="p-4 rounded-2xl border theme-border bg-black/[0.02] space-y-3 text-xs">
                <div className="grid sm:grid-cols-3 gap-2">
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="email@gmail.com"
                    className="px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nama pengurus"
                    className="px-3 py-2 rounded-xl border theme-border bg-transparent"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as 'pengurus' | 'admin')}
                    className="px-3 py-2 rounded-xl border theme-border bg-transparent font-semibold"
                  >
                    <option value="pengurus">Akses Terbatas (Pilih Menu)</option>
                    <option value="admin">Admin Penuh (Semua Menu)</option>
                  </select>
                </div>

                {newRole === 'pengurus' && (
                  <SectionCheckGrid selected={newSections} onChange={setNewSections} />
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl btn-secondary font-bold cursor-pointer disabled:opacity-60"
                  >
                    + Simpan Akun &amp; Izin Akses
                  </button>
                </div>
              </form>

              {/* Edit Existing Inline Panel */}
              {editingEntry && (
                <div className="p-4 rounded-2xl border-2 border-[var(--c-secondary)] bg-[var(--c-secondary)]/8 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-bold">Edit Izin: {editingEntry.email}</p>
                    <button
                      type="button"
                      onClick={() => setEditingEntry(null)}
                      className="text-[11px] font-semibold theme-muted hover:underline cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nama pengurus"
                      className="px-3 py-2 rounded-xl border theme-border bg-transparent"
                    />
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as 'pengurus' | 'admin')}
                      className="px-3 py-2 rounded-xl border theme-border bg-transparent font-semibold"
                    >
                      <option value="pengurus">Akses Terbatas (Pilih Menu)</option>
                      <option value="admin">Admin Penuh (Semua Menu)</option>
                    </select>
                  </div>
                  {editRole === 'pengurus' && (
                    <SectionCheckGrid selected={editSections} onChange={setEditSections} />
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveEdit()}
                      className="px-4 py-2 rounded-xl btn-primary font-bold cursor-pointer disabled:opacity-60"
                    >
                      Simpan Perubahan Izin
                    </button>
                  </div>
                </div>
              )}

              {/* Registered Accounts List */}
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-black/[0.03] text-xs">
                  <div>
                    <p className="font-semibold">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
                    <p className="text-[10px] theme-muted">Admin Utama · Akses Penuh (Semua Menu)</p>
                  </div>
                </div>
                {loadingEmails ? (
                  <p className="text-[11px] theme-muted text-center py-2">Memuat daftar akun...</p>
                ) : emails.length === 0 ? (
                  <p className="text-[11px] theme-muted text-center py-2">
                    Belum ada akun pengurus tambahan yang didaftarkan.
                  </p>
                ) : (
                  emails.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border theme-border text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-bold truncate">
                          {entry.displayName}{' '}
                          <span className="font-normal theme-muted">· {entry.email}</span>
                        </p>
                        <p className="text-[10px] text-[var(--c-secondary)] font-semibold truncate mt-0.5">
                          {formatAllowedSummary(entry)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStartEdit(entry)}
                          className="px-2.5 py-1.5 rounded-lg border theme-border hover:bg-black/5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> Atur
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemoveEmail(entry)}
                          className="p-1.5 rounded-lg text-[#BA0001] hover:bg-[#BA0001]/10 cursor-pointer"
                          title="Cabut akses"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Subtle Optional Advanced Recovery */}
          {syncState !== 'permission-denied' && syncState !== 'unverified' && (
            <details className="pt-2 border-t theme-border text-xs">
              <summary className="cursor-pointer font-semibold theme-muted hover:opacity-100 select-none">
                Opsi Pemulihan Manual (tidak perlu dipakai saat sinkronisasi normal)
              </summary>
              <div className="grid sm:grid-cols-2 gap-2 mt-3">
                {isBootstrappedAdmin && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onUploadAll();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <UploadCloud className="w-3.5 h-3.5" /> Paksa Kirim Lokal ke Cloud
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onPullNow();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <DownloadCloud className="w-3.5 h-3.5" /> Segarkan dari Cloud
                </button>
              </div>
            </details>
          )}
        </div>
      )}
    </TcModal>
  );
}
