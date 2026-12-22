import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { hashPinValue } from './dataService';

export async function seedInitialArchive(hasSettingsDoc: boolean, existingPinHash: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Login diperlukan untuk memuat data contoh.');

  try {
    const defaultPinHash = existingPinHash || (await hashPinValue('123456'));
    const settingsPayload = {
      departmentName: 'Departemen Pendidikan & Pengabdian',
      cabinetName: 'Kabinet Lentera Asa',
      activePeriodId: '2025-2026',
      periods: ['2025-2026', '2024-2025', '2023-2024'],
      editPinHash: defaultPinHash,
      seedInitialized: true,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (hasSettingsDoc) {
      await updateDoc(doc(db, 'settings', 'workspace'), settingsPayload);
    } else {
      await setDoc(doc(db, 'settings', 'workspace'), settingsPayload);
    }

    const members = [
      {
        id: 'seed_mbr_1',
        name: 'Alya Rahmadani',
        nim: '230101012',
        division: 'BPH Departemen',
        role: 'Kepala Departemen',
        periodId: '2025-2026',
        birthDate: '2004-12-28',
        status: 'aktif',
        notes: 'Koordinasi umum program pendidikan dan pengabdian.',
        contact: { email: 'alya.r@kampus.ac.id', phone: '0812-3456-7801', address: 'Bandung' },
      },
      {
        id: 'seed_mbr_2',
        name: 'Fikri Pratama',
        nim: '230101029',
        division: 'Sekretaris & Arsip',
        role: 'Sekretaris Departemen',
        periodId: '2025-2026',
        birthDate: '2005-01-09',
        status: 'aktif',
        notes: 'Pengelolaan surat masuk/keluar, notulensi, dan arsip digital.',
        contact: { email: 'fikri.p@kampus.ac.id', phone: '0813-2201-4490', address: 'Cimahi' },
      },
      {
        id: 'seed_mbr_3',
        name: 'Nadia Safitri',
        nim: '230101044',
        division: 'Divisi Pendidikan',
        role: 'Koordinator Pendidikan',
        periodId: '2025-2026',
        birthDate: '2004-04-15',
        status: 'aktif',
        notes: 'Penanggung jawab kelas mentoring dan bank soal.',
        contact: { email: 'nadia.s@kampus.ac.id', phone: '0857-9080-1122', address: 'Bandung' },
      },
      {
        id: 'seed_mbr_4',
        name: 'Rafi Mahendra',
        nim: '230101061',
        division: 'Divisi Pengabdian',
        role: 'Koordinator Pengabdian',
        periodId: '2025-2026',
        birthDate: '2004-08-22',
        status: 'aktif',
        notes: 'Mitra desa binaan dan kegiatan sosial.',
        contact: { email: 'rafi.m@kampus.ac.id', phone: '0821-7765-3321', address: 'Sumedang' },
      },
      {
        id: 'seed_mbr_5',
        name: 'Siti Wulandari',
        nim: '220101008',
        division: 'BPH Departemen',
        role: 'Kepala Departemen 2024/2025',
        periodId: '2024-2025',
        birthDate: '2003-06-11',
        status: 'demisioner',
        notes: 'Arsip kepengurusan periode sebelumnya.',
        contact: { email: 'siti.w@kampus.ac.id', phone: '0812-8899-0011', address: 'Garut' },
      },
    ];

    for (const m of members) {
      const { id, contact, ...data } = m;
      await setDoc(doc(db, 'members', id), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'members', id, 'private', 'contact'), {
        ...contact,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }

    const programs = [
      {
        id: 'seed_prg_1',
        title: 'Kelas Tutor Sebaya Pra-UAS',
        category: 'pendidikan',
        periodId: '2025-2026',
        pic: 'Nadia Safitri',
        schedule: 'Desember 2026',
        status: 'berjalan',
        target: '120 mahasiswa mengikuti minimal 2 sesi pendampingan mata kuliah inti.',
        realization: '96 peserta terdaftar pada sesi 1 dan 2 dengan kepuasan tinggi.',
        score: 86,
        evaluation: 'Materi mudah dipahami, namun ruang kelas terlalu padat di sesi sore.',
        followUp: 'Pecah menjadi dua ruangan paralel dan siapkan rekaman ringkas.',
        docLink: 'https://drive.google.com',
      },
      {
        id: 'seed_prg_2',
        title: 'Mengajar Desa Binaan',
        category: 'pengabdian',
        periodId: '2025-2026',
        pic: 'Rafi Mahendra',
        schedule: 'November 2026',
        status: 'selesai',
        target: '4 kali kunjungan literasi dan sains dasar di SD mitra.',
        realization: '4 kunjungan terlaksana penuh dengan 80 siswa dan 18 relawan aktif.',
        score: 94,
        evaluation: 'Antusiasme siswa dan guru sangat baik; logistik alat peraga perlu daftar cek lebih awal.',
        followUp: 'Susun buku panduan relawan sebelum serah terima ke periode baru.',
        docLink: 'https://drive.google.com',
      },
      {
        id: 'seed_prg_3',
        title: 'Seminar Beasiswa & Riset 2024',
        category: 'pendidikan',
        periodId: '2024-2025',
        pic: 'Siti Wulandari',
        schedule: 'Oktober 2024',
        status: 'selesai',
        target: '150 peserta lintas angkatan.',
        realization: '172 peserta hadir secara luring dan daring.',
        score: 91,
        evaluation: 'Narasumber relevan dan sesi tanya jawab aktif.',
        followUp: 'Pertahankan format hybrid untuk periode mendatang.',
        docLink: 'https://drive.google.com',
      },
    ];

    for (const p of programs) {
      const { id, ...data } = p;
      await setDoc(doc(db, 'programs', id), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const letters = [
      {
        id: 'seed_ltr_1',
        letterNumber: '012/A/PENDIKAB/XII/2026',
        type: 'keluar',
        subject: 'Permohonan Peminjaman Aula Gedung B',
        counterparty: 'Bagian Sarana Prasarana Fakultas',
        letterDate: '2026-12-10',
        dueDate: '2026-12-20',
        periodId: '2025-2026',
        trackerStatus: 'ttd',
        pic: 'Fikri Pratama',
        notes: 'Menunggu tanda tangan Wakil Dekan III.',
        fileUrl: 'https://drive.google.com',
      },
      {
        id: 'seed_ltr_2',
        letterNumber: '045/UND/BEM/XI/2026',
        type: 'masuk',
        subject: 'Undangan Rapat Koordinasi Ormawa',
        counterparty: 'BEM Fakultas',
        letterDate: '2026-11-24',
        dueDate: '2026-11-28',
        periodId: '2025-2026',
        trackerStatus: 'diarsipkan',
        pic: 'Alya Rahmadani',
        notes: 'Perwakilan departemen hadir tepat waktu.',
        fileUrl: 'https://drive.google.com',
      },
      {
        id: 'seed_ltr_3',
        letterNumber: '014/B/PENDIKAB/XII/2026',
        type: 'keluar',
        subject: 'Undangan Pemateri Workshop Karya Tulis',
        counterparty: 'Dr. Hendra Wijaya',
        letterDate: '2026-12-16',
        dueDate: '2026-12-23',
        periodId: '2025-2026',
        trackerStatus: 'review',
        pic: 'Nadia Safitri',
        notes: 'Periksa kembali jadwal dan lampiran rundown.',
        fileUrl: '',
      },
      {
        id: 'seed_ltr_4',
        letterNumber: '089/A/PENDIKAB/IX/2024',
        type: 'keluar',
        subject: 'Surat Kerja Sama SD Negeri Harapan',
        counterparty: 'SD Negeri Harapan',
        letterDate: '2024-09-12',
        dueDate: '',
        periodId: '2024-2025',
        trackerStatus: 'diarsipkan',
        pic: 'Siti Wulandari',
        notes: 'MoU arsip tahun lalu.',
        fileUrl: 'https://drive.google.com',
      },
    ];

    for (const l of letters) {
      const { id, ...data } = l;
      await setDoc(doc(db, 'letters', id), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const templates = [
      {
        id: 'seed_tpl_1',
        title: 'Surat Undangan Pemateri',
        category: 'undangan',
        summary: 'Format baku mengundang dosen atau praktisi sebagai narasumber kegiatan.',
        body: 'Nomor: [Nomor Surat]\nPerihal: Undangan Narasumber\n\nYth. [Nama Narasumber]\ndi tempat\n\nDengan hormat,\nSehubungan dengan akan dilaksanakannya kegiatan [Nama Kegiatan] oleh Departemen Pendidikan dan Pengabdian, kami bermaksud mengundang Bapak/Ibu sebagai narasumber pada:\n\nHari/Tanggal: [Hari, Tanggal]\nWaktu: [Waktu]\nTempat: [Lokasi]\n\nDemikian surat undangan ini kami sampaikan. Atas perhatian dan kesediaan Bapak/Ibu, kami ucapkan terima kasih.',
        placeholders: ['[Nomor Surat]', '[Nama Narasumber]', '[Nama Kegiatan]', '[Hari, Tanggal]', '[Waktu]', '[Lokasi]'],
        docUrl: 'https://docs.google.com',
      },
      {
        id: 'seed_tpl_2',
        title: 'Surat Peminjaman Ruangan',
        category: 'peminjaman',
        summary: 'Digunakan untuk mengajukan pemakaian ruang kelas, aula, atau sekretariat.',
        body: 'Nomor: [Nomor Surat]\nPerihal: Permohonan Peminjaman Ruangan\n\nYth. Kepala Bagian Sarana dan Prasarana\ndi tempat\n\nDengan hormat,\nMelalui surat ini kami mengajukan permohonan peminjaman [Nama Ruangan] untuk kegiatan [Nama Kegiatan] yang akan dilaksanakan pada [Tanggal] pukul [Waktu].\n\nAtas izin dan dukungan yang diberikan, kami ucapkan terima kasih.',
        placeholders: ['[Nomor Surat]', '[Nama Ruangan]', '[Nama Kegiatan]', '[Tanggal]', '[Waktu]'],
        docUrl: 'https://docs.google.com',
      },
    ];

    for (const t of templates) {
      const { id, ...data } = t;
      await setDoc(doc(db, 'letterTemplates', id), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const events = [
      {
        id: 'seed_evt_1',
        title: 'Rapat Departemen Evaluasi Bulan Desember',
        calendarType: 'departemen',
        category: 'rapat',
        startDate: '2026-12-21',
        endDate: '2026-12-21',
        location: 'Sekretariat Himpunan',
        description: 'Pembahasan progres Kelas Tutor Sebaya dan rencana semester genap.',
        periodId: '2025-2026',
      },
      {
        id: 'seed_evt_2',
        title: 'Batas Pengumpulan LPJ Pengabdian',
        calendarType: 'departemen',
        category: 'deadline',
        startDate: '2026-12-28',
        endDate: '',
        location: 'Google Drive Arsip',
        description: 'Unggah laporan pertanggungjawaban dan dokumentasi kegiatan.',
        periodId: '2025-2026',
      },
      {
        id: 'seed_evt_3',
        title: 'Ujian Akhir Semester Ganjil',
        calendarType: 'akademik',
        category: 'ujian',
        startDate: '2027-01-04',
        endDate: '2027-01-15',
        location: 'Gedung Kuliah Bersama',
        description: 'Seluruh rapat rutin ditunda sementara selama pekan UAS.',
        periodId: '2025-2026',
      },
      {
        id: 'seed_evt_4',
        title: 'Pengisian KRS Semester Genap',
        calendarType: 'akademik',
        category: 'krs',
        startDate: '2027-01-25',
        endDate: '2027-01-30',
        location: 'Portal Akademik Kampus',
        description: 'Koordinasikan jadwal rapat baru setelah KRS ditutup.',
        periodId: '2025-2026',
      },
    ];

    for (const e of events) {
      const { id, ...data } = e;
      await setDoc(doc(db, 'calendarEvents', id), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const jobdesks = [
      {
        id: 'seed_jbd_1',
        title: 'Kepala Departemen',
        division: 'BPH Departemen',
        summary: 'Memimpin arah strategis, koordinasi lintas divisi, dan penjaminan mutu seluruh proker.',
        responsibilities: [
          'Memimpin Rapat Departemen (Radept) bulanan',
          'Menyetujui konsep kegiatan dan rancangan anggaran',
          'Menjadi penghubung utama dengan BPH inti dan fakultas',
        ],
        cadence: 'Evaluasi bulanan & triwulanan',
        sopUrl: 'https://docs.google.com',
        order: 1,
      },
      {
        id: 'seed_jbd_2',
        title: 'Sekretaris Departemen',
        division: 'Sekretaris & Arsip',
        summary: 'Mengelola tata persuratan, penomoran, presensi rapat, dan keteraturan arsip digital.',
        responsibilities: [
          'Memperbarui List Surat dan Letter Tracker setiap minggu',
          'Mencatat notulensi dan presensi setiap Radept',
          'Menjaga kerapian Template Surat dan arsip tahun lalu',
        ],
        cadence: 'Pembaruan mingguan',
        sopUrl: 'https://docs.google.com',
        order: 2,
      },
      {
        id: 'seed_jbd_3',
        title: 'Koordinator Divisi Pendidikan',
        division: 'Divisi Pendidikan',
        summary: 'Merancang dan mengevaluasi program akademik, mentoring, dan pengembangan wawasan mahasiswa.',
        responsibilities: [
          'Menyusun silabus dan jadwal Kelas Tutor Sebaya',
          'Berkoordinasi dengan dosen dan narasumber akademik',
          'Mengisi evaluasi capaian peserta setelah kegiatan',
        ],
        cadence: 'Sesuai linimasa kalender akademik',
        sopUrl: 'https://docs.google.com',
        order: 3,
      },
    ];

    for (const j of jobdesks) {
      const { id, ...data } = j;
      await setDoc(doc(db, 'jobdesks', id), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const meetingId = 'seed_mtg_1';
    await setDoc(doc(db, 'meetings', meetingId), {
      title: 'Radept #4 — Persiapan Pra-UAS',
      meetingDate: '2026-12-08',
      location: 'Sekretariat Himpunan',
      summary: 'Finalisasi pembagian tutor, pengecekan surat peminjaman ruangan, dan evaluasi desa binaan.',
      minutesUrl: 'https://docs.google.com',
      periodId: '2025-2026',
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const attSeed = [
      { id: 'seed_mbr_1', memberName: 'Alya Rahmadani', division: 'BPH Departemen', status: 'hadir', note: '' },
      { id: 'seed_mbr_2', memberName: 'Fikri Pratama', division: 'Sekretaris & Arsip', status: 'hadir', note: 'Notulis' },
      { id: 'seed_mbr_3', memberName: 'Nadia Safitri', division: 'Divisi Pendidikan', status: 'hadir', note: '' },
      { id: 'seed_mbr_4', memberName: 'Rafi Mahendra', division: 'Divisi Pengabdian', status: 'izin', note: 'Praktikum sore' },
    ];

    for (const a of attSeed) {
      const { id, ...data } = a;
      await setDoc(doc(db, 'meetings', meetingId, 'attendance', id), {
        ...data,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedInitialArchive');
  }
}
