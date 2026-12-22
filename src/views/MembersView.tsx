import { useState } from 'react';
import { Download, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Member, MemberStatus } from '../types';
import { deleteMember, fetchMemberContact, saveMember } from '../lib/dataService';
import {
  DIVISIONS,
  exportToCsv,
  formatBirthDayMonth,
  formatPeriodLabel,
  LABEL_MAP,
  LIMITS,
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

interface MemberFormState {
  name: string;
  nim: string;
  division: string;
  role: string;
  periodId: string;
  birthDate: string;
  status: MemberStatus;
  notes: string;
  email: string;
  phone: string;
  address: string;
}

export function MembersView({
  members,
  activePeriodId,
  periods,
  isEditUnlocked,
  readOnlyArchive = false,
  onChanged,
  onToast,
}: {
  members: Member[];
  activePeriodId: string;
  periods: string[];
  isEditUnlocked: boolean;
  readOnlyArchive?: boolean;
  onChanged: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}) {
  const canEdit = isEditUnlocked && !readOnlyArchive;
  const [search, setSearch] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [loadingContact, setLoadingContact] = useState(false);
  const [detailMember, setDetailMember] = useState<Member | null>(null);
  const [detailContact, setDetailContact] = useState<{ email: string; phone: string; address: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState<MemberFormState>({
    name: '',
    nim: '',
    division: DIVISIONS[0],
    role: '',
    periodId: activePeriodId,
    birthDate: '',
    status: 'aktif',
    notes: '',
    email: '',
    phone: '',
    address: '',
  });

  const periodMembers = members.filter((m) => m.periodId === activePeriodId);
  const divisions = Array.from(new Set([...DIVISIONS, ...periodMembers.map((m) => m.division)]));

  const filtered = periodMembers.filter((m) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.nim.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q) ||
      m.division.toLowerCase().includes(q);
    const matchDiv = divisionFilter === 'all' || m.division === divisionFilter;
    const matchStatus = statusFilter === 'all' || m.status === statusFilter;
    return matchSearch && matchDiv && matchStatus;
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      nim: '',
      division: DIVISIONS[0],
      role: '',
      periodId: activePeriodId,
      birthDate: '',
      status: 'aktif',
      notes: '',
      email: '',
      phone: '',
      address: '',
    });
    setModalOpen(true);
  };

  const openEdit = async (m: Member) => {
    setEditing(m);
    setForm({
      name: m.name,
      nim: m.nim,
      division: m.division,
      role: m.role,
      periodId: m.periodId,
      birthDate: m.birthDate,
      status: m.status,
      notes: m.notes,
      email: '',
      phone: '',
      address: '',
    });
    setModalOpen(true);
    setLoadingContact(true);
    try {
      const contact = await fetchMemberContact(m.id);
      if (contact) {
        setForm((prev) => ({
          ...prev,
          email: contact.email,
          phone: contact.phone,
          address: contact.address,
        }));
      }
    } catch {
      onToast('error', 'Gagal memuat kontak pribadi anggota.');
    } finally {
      setLoadingContact(false);
    }
  };

  const openDetail = async (m: Member) => {
    setDetailMember(m);
    setDetailContact(null);
    setLoadingContact(true);
    try {
      const contact = await fetchMemberContact(m.id);
      setDetailContact(contact || { email: '', phone: '', address: '' });
    } catch {
      setDetailContact({ email: '', phone: '', address: '' });
    } finally {
      setLoadingContact(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.role.trim()) {
      onToast('error', 'Nama dan jabatan wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      await saveMember(
        {
          name: form.name,
          nim: form.nim,
          division: form.division,
          role: form.role,
          periodId: form.periodId,
          birthDate: form.birthDate,
          status: form.status,
          notes: form.notes,
        },
        { email: form.email, phone: form.phone, address: form.address },
        editing?.id
      );
      setModalOpen(false);
      await onChanged();
      onToast('success', editing ? 'Data anggota diperbarui.' : 'Anggota baru ditambahkan.');
    } catch {
      onToast('error', 'Gagal menyimpan data anggota.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteMember(deleteTarget.id);
      setDeleteTarget(null);
      await onChanged();
      onToast('success', 'Data anggota dihapus.');
    } catch {
      onToast('error', 'Gagal menghapus data anggota.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      `member-pendikab-${activePeriodId}.csv`,
      ['Nama', 'NIM', 'Divisi', 'Jabatan', 'Tanggal Lahir', 'Status', 'Catatan'],
      filtered.map((m) => [
        m.name,
        m.nim,
        m.division,
        m.role,
        m.birthDate,
        LABEL_MAP.memberStatus[m.status],
        m.notes,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {!readOnlyArchive && (
        <SectionHeader
          title="Direktori Member"
          description={`Daftar pengurus aktif periode ${formatPeriodLabel(activePeriodId)}. Kontak pribadi disimpan terpisah dan hanya bisa diakses pengurus terdaftar.`}
          actions={
            <>
              <button type="button" onClick={handleExport} className={btnOutlineCls}>
                <Download className="w-4 h-4" />
                Ekspor CSV
              </button>
              {canEdit && (
                <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                  <Plus className="w-4 h-4" />
                  Tambah Member
                </button>
              )}
            </>
          }
        />
      )}

      {/* Filter toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6E6084] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIM, jabatan, atau divisi..."
            className={`${inputCls} pl-9`}
          />
        </div>
        <select
          value={divisionFilter}
          onChange={(e) => setDivisionFilter(e.target.value)}
          aria-label="Filter divisi"
          className={`${inputCls} md:w-52`}
        >
          <option value="all">Semua Divisi</option>
          {divisions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter status"
          className={`${inputCls} md:w-40`}
        >
          <option value="all">Semua Status</option>
          <option value="aktif">Aktif</option>
          <option value="cuti">Cuti</option>
          <option value="demisioner">Demisioner</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data member"
          description={
            canEdit
              ? 'Tambahkan pengurus departemen periode ini agar direktori, presensi, dan birthday tracker terisi otomatis.'
              : 'Tidak ada data member yang sesuai pencarian pada periode ini.'
          }
          action={
            canEdit ? (
              <button type="button" onClick={openCreate} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" />
                Tambah Member Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white border border-[#E5DDF0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5DDF0] bg-[#FAF8FC] text-xs font-medium text-[#6E6084]">
                  <th className="py-3 px-5">Nama &amp; NIM</th>
                  <th className="py-3 px-4">Divisi</th>
                  <th className="py-3 px-4">Jabatan</th>
                  <th className="py-3 px-4">Ulang Tahun</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DDF0] text-sm">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FAF8FC] transition-colors">
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#231932]">{m.name}</p>
                      <p className="text-xs font-mono tabular-nums text-[#6E6084] mt-0.5">{m.nim || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-[#4A3E5D]">{m.division}</td>
                    <td className="py-3 px-4 text-[#4A3E5D]">{m.role}</td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#6E6084]">
                      {formatBirthDayMonth(m.birthDate)}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs ${statusColorText(m.status)}`}>
                        {LABEL_MAP.memberStatus[m.status]}
                      </span>
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(m)}
                          aria-label={`Lihat detail ${m.name}`}
                          className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(m)}
                              aria-label={`Ubah ${m.name}`}
                              className="p-1.5 rounded-lg text-[#6E6084] hover:text-[#6D28D9] hover:bg-[#F3EEF9] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(m)}
                              aria-label={`Hapus ${m.name}`}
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

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailMember)}
        title={detailMember?.name || 'Detail Member'}
        subtitle={detailMember ? `${detailMember.role} · ${detailMember.division}` : ''}
        onClose={() => setDetailMember(null)}
        maxWidth="max-w-lg"
      >
        {detailMember && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#E5DDF0]">
              <div>
                <p className="text-xs text-[#6E6084]">NIM / ID</p>
                <p className="mt-0.5 font-mono tabular-nums text-[#231932]">{detailMember.nim || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6084]">Periode</p>
                <p className="mt-0.5 font-mono tabular-nums text-[#231932]">{formatPeriodLabel(detailMember.periodId)}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6084]">Tanggal Lahir</p>
                <p className="mt-0.5 font-mono tabular-nums text-[#231932]">{detailMember.birthDate || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-[#6E6084]">Status</p>
                <p className={`mt-0.5 text-xs ${statusColorText(detailMember.status)}`}>
                  {LABEL_MAP.memberStatus[detailMember.status]}
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs text-[#6E6084] mb-1">Kontak Pribadi</p>
              {loadingContact ? (
                <p className="text-xs text-[#6E6084]">Memuat kontak...</p>
              ) : (
                <div className="space-y-1.5 text-[#4A3E5D]">
                  <p>Email: {detailContact?.email || '—'}</p>
                  <p>HP / WhatsApp: <span className="font-mono tabular-nums">{detailContact?.phone || '—'}</span></p>
                  <p>Domisili: {detailContact?.address || '—'}</p>
                </div>
              )}
            </div>
            {detailMember.notes && (
              <div className="pt-3 border-t border-[#E5DDF0]">
                <p className="text-xs text-[#6E6084] mb-1">Catatan</p>
                <p className="text-[#4A3E5D] leading-relaxed">{detailMember.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Form Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Data Member' : 'Tambah Member Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama Lengkap" required>
              <input
                type="text"
                required
                maxLength={LIMITS.memberName}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="NIM / ID Anggota">
              <input
                type="text"
                maxLength={LIMITS.nim}
                value={form.nim}
                onChange={(e) => setForm({ ...form, nim: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <Field label="Jabatan" required>
              <input
                type="text"
                required
                maxLength={LIMITS.role}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="Misal: Staf Pendidikan"
                className={inputCls}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
            <Field label="Tanggal Lahir">
              <input
                type="date"
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as MemberStatus })}
                className={inputCls}
              >
                <option value="aktif">Aktif</option>
                <option value="cuti">Cuti</option>
                <option value="demisioner">Demisioner</option>
              </select>
            </Field>
          </div>

          <div className="pt-3 border-t border-[#E5DDF0]">
            <p className="text-xs font-medium text-[#6D28D9] mb-3">
              Kontak Pribadi {loadingContact ? '(memuat...)' : '(terisolasi khusus pengurus)'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Email">
                <input
                  type="email"
                  maxLength={LIMITS.email}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="No. HP / WhatsApp">
                <input
                  type="text"
                  maxLength={LIMITS.phone}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="mt-4">
              <Field label="Domisili / Alamat Singkat">
                <input
                  type="text"
                  maxLength={LIMITS.address}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>
          </div>

          <Field label="Catatan">
            <textarea
              rows={2}
              maxLength={LIMITS.notes}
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
        title="Hapus Data Member"
        message={`Hapus ${deleteTarget?.name || 'anggota ini'} beserta kontak pribadinya dari arsip?`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
