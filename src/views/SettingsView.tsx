import { useEffect, useState } from 'react';
import { Lock, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { AuthorizedEmail, WorkspaceSettings } from '../types';
import {
  addAuthorizedEmail,
  fetchAuthorizedEmails,
  hashPinValue,
  removeAuthorizedEmail,
  saveWorkspaceSettings,
} from '../lib/dataService';
import { formatPeriodLabel, LIMITS, PERIOD_REGEX } from '../lib/validation';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  EmptyState,
  Field,
  inputCls,
  SectionHeader,
} from '../components/UiPrimitives';

export function SettingsView({
  settings,
  hasSettingsDoc,
  isAdmin,
  seeding,
  onSettingsChanged,
  onSeedSample,
  onToast,
}: {
  settings: WorkspaceSettings;
  hasSettingsDoc: boolean;
  isAdmin: boolean;
  seeding: boolean;
  onSettingsChanged: () => Promise<void>;
  onSeedSample: () => void;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const [departmentName, setDepartmentName] = useState(settings.departmentName);
  const [cabinetName, setCabinetName] = useState(settings.cabinetName);
  const [activePeriodId, setActivePeriodId] = useState(settings.activePeriodId);
  const [periods, setPeriods] = useState<string[]>(settings.periods);
  const [newPeriod, setNewPeriod] = useState('');

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const [emails, setEmails] = useState<AuthorizedEmail[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'pengurus' | 'admin'>('pengurus');

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDepartmentName(settings.departmentName);
    setCabinetName(settings.cabinetName);
    setActivePeriodId(settings.activePeriodId);
    setPeriods(settings.periods);
  }, [settings]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchAuthorizedEmails()
      .then(setEmails)
      .catch(() => onToast('error', 'Gagal memuat daftar akses email pengurus.'));
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Pengaturan"
          description="Konfigurasi workspace, periode kepengurusan, PIN Mode Edit, dan akses email pengurus."
        />
        <EmptyState
          title="Khusus Admin Departemen"
          description="Hanya admin yang dapat mengubah identitas departemen, PIN Mode Edit, periode aktif, serta daftar akses pengurus."
        />
      </div>
    );
  }

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!departmentName.trim() || !cabinetName.trim()) {
      onToast('error', 'Nama departemen dan nama kabinet wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      await saveWorkspaceSettings(
        {
          departmentName,
          cabinetName,
          activePeriodId,
          periods,
          editPinHash: settings.editPinHash,
          seedInitialized: settings.seedInitialized,
        },
        !hasSettingsDoc
      );
      await onSettingsChanged();
      onToast('success', 'Identitas dan periode workspace disimpan.');
    } catch {
      onToast('error', 'Gagal menyimpan pengaturan workspace.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPeriod = () => {
    const clean = newPeriod.trim().replace('/', '-');
    if (!PERIOD_REGEX.test(clean)) {
      onToast('error', 'Gunakan format tahun seperti 2026-2027.');
      return;
    }
    if (periods.includes(clean)) {
      onToast('error', 'Periode tersebut sudah ada.');
      return;
    }
    setPeriods([clean, ...periods].slice(0, 20));
    setNewPeriod('');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      onToast('error', 'PIN minimal 4 digit/karakter.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      onToast('error', 'Konfirmasi PIN tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      const hash = await hashPinValue(newPin.trim());
      await saveWorkspaceSettings(
        {
          departmentName: settings.departmentName,
          cabinetName: settings.cabinetName,
          activePeriodId: settings.activePeriodId,
          periods: settings.periods,
          editPinHash: hash,
          seedInitialized: settings.seedInitialized,
        },
        !hasSettingsDoc
      );
      setNewPin('');
      setConfirmPin('');
      await onSettingsChanged();
      onToast('success', 'PIN Mode Edit berhasil diperbarui.');
    } catch {
      onToast('error', 'Gagal memperbarui PIN Mode Edit.');
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) {
      onToast('error', 'Email Google dan nama pengurus wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      await addAuthorizedEmail(inviteEmail, inviteName, inviteRole);
      setInviteEmail('');
      setInviteName('');
      const refreshed = await fetchAuthorizedEmails();
      setEmails(refreshed);
      onToast('success', 'Akses email pengurus ditambahkan.');
    } catch {
      onToast('error', 'Gagal menambahkan akses pengurus.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveEmail = async (emailKey: string) => {
    setBusy(true);
    try {
      await removeAuthorizedEmail(emailKey);
      setEmails((prev) => prev.filter((item) => item.id !== emailKey));
      onToast('success', 'Akses email dicabut.');
    } catch {
      onToast('error', 'Gagal mencabut akses email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Pengaturan Workspace"
        description="Kelola nama departemen, periode kepengurusan aktif, kunci PIN Mode Edit, dan daftar email pengurus yang diizinkan masuk."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Identity & Periods */}
        <form onSubmit={handleSaveIdentity} className="bg-white border border-[#E5DDF0] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#231932]">Identitas &amp; Periode</h2>
          <Field label="Nama Departemen" required>
            <input
              type="text"
              required
              maxLength={LIMITS.departmentName}
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Nama Kabinet" required>
            <input
              type="text"
              required
              maxLength={LIMITS.cabinetName}
              value={cabinetName}
              onChange={(e) => setCabinetName(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Periode Aktif">
            <select
              value={activePeriodId}
              onChange={(e) => setActivePeriodId(e.target.value)}
              className={inputCls}
            >
              {periods.map((p) => (
                <option key={p} value={p}>
                  {formatPeriodLabel(p)}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <p className="text-xs font-medium text-[#4A3E5D] mb-1.5">Tambah Periode Baru</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={newPeriod}
                onChange={(e) => setNewPeriod(e.target.value)}
                placeholder="2026-2027"
                className={inputCls}
              />
              <button type="button" onClick={handleAddPeriod} className={btnSecondaryCls}>
                <Plus className="w-4 h-4" />
                Tambah
              </button>
            </div>
            <p className="mt-2 text-xs text-[#6E6084] font-mono">
              Daftar: {periods.map(formatPeriodLabel).join(' · ')}
            </p>
          </div>
          <div className="pt-2">
            <button type="submit" disabled={busy} className={btnPrimaryCls}>
              Simpan Identitas &amp; Periode
            </button>
          </div>
        </form>

        {/* PIN Mode Edit */}
        <div className="space-y-6">
          <form onSubmit={handleSavePin} className="bg-white border border-[#E5DDF0] rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#231932] inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#6D28D9]" />
                  PIN Mode Edit
                </h2>
                <p className="mt-1 text-xs text-[#6E6084]">
                  {settings.editPinHash
                    ? 'PIN sudah aktif. Isi di bawah jika ingin mengganti PIN baru.'
                    : 'Belum ada PIN. Buat PIN agar pengurus dapat membuka Mode Edit.'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="PIN Baru">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={12}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Min. 4 digit"
                  className={inputCls}
                />
              </Field>
              <Field label="Konfirmasi PIN">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={12}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Ulangi PIN"
                  className={inputCls}
                />
              </Field>
            </div>
            <button type="submit" disabled={busy} className={btnPrimaryCls}>
              {settings.editPinHash ? 'Perbarui PIN' : 'Simpan PIN Pertama'}
            </button>
          </form>

          {!settings.seedInitialized && (
            <div className="bg-[#F3EEF9] border border-[#DDD6FE] rounded-xl p-6">
              <h2 className="text-base font-semibold text-[#231932]">Isi Data Contoh Awal</h2>
              <p className="mt-1 text-xs text-[#6E6084] leading-relaxed">
                Menambahkan contoh member, proker, surat, template, kalender, guide jobdesk, dan satu sesi radept (PIN default <span className="font-mono text-[#231932]">123456</span>). Hanya dijalankan sekali.
              </p>
              <button type="button" disabled={seeding} onClick={onSeedSample} className={`${btnPrimaryCls} mt-4`}>
                <Sparkles className="w-4 h-4" />
                {seeding ? 'Memuat...' : 'Muat Data Contoh'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Authorized Pengurus Emails */}
      <section className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
        <div className="p-6 border-b border-[#E5DDF0]">
          <h2 className="text-base font-semibold text-[#231932]">Daftar Akses Email Pengurus</h2>
          <p className="mt-1 text-xs text-[#6E6084]">
            Tambahkan akun Google pengurus yang diizinkan membuka arsip departemen. Email admin utama selalu aktif.
          </p>
          <form onSubmit={handleInvite} className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3">
            <input
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Nama pengurus"
              className={`${inputCls} md:col-span-3`}
            />
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="nama@gmail.com"
              className={`${inputCls} md:col-span-5`}
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'pengurus' | 'admin')}
              className={`${inputCls} md:col-span-2`}
            >
              <option value="pengurus">Pengurus</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" disabled={busy} className={`${btnPrimaryCls} md:col-span-2`}>
              Tambah
            </button>
          </form>
        </div>

        {emails.length === 0 ? (
          <p className="p-6 text-sm text-[#6E6084]">
            Belum ada email tambahan. Saat ini hanya akun admin utama yang terdaftar.
          </p>
        ) : (
          <div className="divide-y divide-[#E5DDF0]">
            {emails.map((item) => (
              <div key={item.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#231932] truncate">{item.displayName}</p>
                  <p className="text-xs font-mono text-[#6E6084] truncate">
                    {item.email} · {item.role === 'admin' ? 'Admin' : 'Pengurus'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveEmail(item.id)}
                  aria-label={`Cabut akses ${item.email}`}
                  className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
