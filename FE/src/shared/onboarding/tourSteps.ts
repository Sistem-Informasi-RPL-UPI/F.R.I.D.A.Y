export interface OnboardingStep {
  id: string;
  badge: string;
  title: string;
  description: string;
  tip?: string;
  targetSelector?: string;
  mobileTargetSelector?: string;
}

export interface OnboardingUser {
  id: number | string;
  role?: string | null;
  profile_completed_at?: string | null;
}

export type OnboardingRoleGroup =
  | 'pj'
  | 'organisasi'
  | 'admin'
  | 'sarpras_arsip';

export function resolveOnboardingRoleGroup(
  role: string | null | undefined,
): OnboardingRoleGroup {
  if (role === 'organization' || role === 'organisasi') {
    return 'organisasi';
  }
  if (role === 'super_admin' || role === 'admin' || role === 'akademik') {
    return 'admin';
  }
  if (role === 'sarpras' || role === 'arsip') {
    return 'sarpras_arsip';
  }
  return 'pj';
}

const STEPS_BY_ROLE: Record<OnboardingRoleGroup, OnboardingStep[]> = {
  pj: [
    {
      id: 'pj-welcome',
      badge: 'Portal PJ Mahasiswa',
      title: 'Selamat Datang di SIPPP!',
      description:
        'Gunakan menu di sidebar kiri untuk melihat jadwal kelas Anda, mengecek ketersediaan ruangan, mengajukan pemindahan jadwal, serta memantau riwayat pengajuan.',
      tip: 'Menu navigasi selalu tersedia di sisi kiri layar (atau lewat tombol menu di perangkat mobile).',
      targetSelector: '[data-tour="sidebar"]',
      mobileTargetSelector: '[data-tour="mobile-menu-btn"]',
    },
    {
      id: 'pj-jadwal',
      badge: 'Langkah Utama • Jadwal',
      title: 'Lihat & Klaim Mata Kuliah (Token PJMK)',
      description:
        'Buka menu "Jadwal Kelas Saya" untuk melihat seluruh mata kuliah yang Anda ampu sebagai PJ. Jika Anda mengampu lebih dari satu mata kuliah, klik tombol "Tambah Mata Kuliah" dan masukkan Token PJMK 8 karakter.',
      tip: 'Perubahan jadwal yang disetujui Admin otomatis tersinkron ke halaman jadwal Anda.',
      targetSelector: '[data-tour="main-content"]',
    },
    {
      id: 'pj-ruangan',
      badge: 'Pindah Jadwal',
      title: 'Cek Ketersediaan & Ajukan Pindah Ruangan',
      description:
        'Pada menu "Pilih Ruangan & Ajukan", pilih gedung dan lantai pada denah kampus untuk melihat slot kosong, lalu ajukan pindah Sementara (tanggal tertentu) atau Permanen sesuai beban SKS (1 SKS = 50 menit).',
      tip: 'Pantau status persetujuan Admin maupun ajakan gabung kelas (Merge) di menu "Riwayat Perubahan Jadwal".',
      targetSelector: '[data-tour="sidebar"]',
      mobileTargetSelector: '[data-tour="mobile-menu-btn"]',
    },
    {
      id: 'pj-hint',
      badge: 'Bantuan Kapan Saja',
      title: 'Lupa Cara Pakai? Klik "Panduan"',
      description:
        'Kapan pun Anda lupa alur penggunaan aplikasi, cukup klik tombol "Panduan" di pojok kanan atas header atau pilih "Tampilkan Panduan" di menu profil untuk membuka tutorial ini lagi.',
      targetSelector: '[data-tour="header-hint"]',
    },
  ],
  organisasi: [
    {
      id: 'org-welcome',
      badge: 'Portal Organisasi / ORMAWA',
      title: 'Selamat Datang di Portal ORMAWA SIPPP!',
      description:
        'Portal ini memudahkan himpunan dan organisasi mahasiswa mengajukan peminjaman ruangan, peminjaman barang/perlengkapan, maupun gabungan keduanya dalam satu alur terpadu.',
      tip: 'Gunakan sidebar kiri untuk berpindah antara form pengajuan baru dan pelacakan status dokumen.',
      targetSelector: '[data-tour="sidebar"]',
      mobileTargetSelector: '[data-tour="mobile-menu-btn"]',
    },
    {
      id: 'org-booking',
      badge: 'Langkah 1 & 2 • Fasilitas',
      title: 'Pilih Tanggal, Jenis Peminjaman & Ruangan',
      description:
        'Pilih tanggal kegiatan di kalender (hari ini atau mendatang), tentukan jenis kebutuhan (Barang Saja, Ruangan Saja, atau Ruangan & Barang), lalu pilih ruangan (mendukung multi-ruang) pada jam 06:00–18:00 WIB dan/atau perlengkapan dari katalog stok real-time.',
      tip: 'ORMAWA dapat meminjam barang hingga seluruh stok tersedia sesuai kebutuhan kegiatan.',
      targetSelector: '[data-tour="main-content"]',
    },
    {
      id: 'org-tracking',
      badge: 'Langkah 3 • Dokumen & Arsip',
      title: 'Unggah Surat Final, Revisi & Pengembalian Barang',
      description:
        'Buka "Status, Dokumen & Arsip" untuk mengunggah surat peminjaman bertanda tangan/cap, memperbaiki berkas jika diminta revisi oleh Admin/Arsip, mengunduh Bukti Arsip Digital, serta mencentang pengembalian barang setelah kegiatan selesai.',
      targetSelector: '[data-tour="sidebar"]',
      mobileTargetSelector: '[data-tour="mobile-menu-btn"]',
    },
    {
      id: 'org-hint',
      badge: 'Bantuan Kapan Saja',
      title: 'Buka Lagi Panduan Lewat Tombol "Panduan"',
      description:
        'Jika sewaktu-waktu lupa langkah pengajuan atau unggah dokumen, klik tombol "Panduan" di header kanan atas atau menu "Tampilkan Panduan" di dropdown profil.',
      targetSelector: '[data-tour="header-hint"]',
    },
  ],
  admin: [
    {
      id: 'admin-welcome',
      badge: 'Portal Admin Utama',
      title: 'Selamat Datang di Panel Admin SIPPP!',
      description:
        'Seluruh modul penjadwalan perkuliahan, persetujuan pindah jadwal PJ, peminjaman ruangan & barang ORMAWA, serta manajemen akun tersedia terpusat pada sidebar kiri.',
      tip: 'Sidebar otomatis meramping saat Anda membuka halaman Matriks Mind Mapping agar ruang kerja lebih luas.',
      targetSelector: '[data-tour="sidebar"]',
      mobileTargetSelector: '[data-tour="mobile-menu-btn"]',
    },
    {
      id: 'admin-scheduling',
      badge: 'Model 1 • Penjadwalan',
      title: 'Alur 4 Tahap Pemetaan Jadwal Perkuliahan',
      description:
        'Susun jadwal secara berurutan: (1) Impor Excel di Integrator & Generator → (2) Atur Ketersediaan Dosen → (3) Sesuaikan Setting Waktu SKS → (4) Kelola Drag & Drop pada Matriks Mind Mapping (47 Ruangan) dan KBK Malam Online.',
      tip: 'Gunakan tombol "Undo (Ctrl+Z)" untuk membatalkan perpindahan slot hingga 20 langkah terakhir.',
      targetSelector: '[data-tour="main-content"]',
    },
    {
      id: 'admin-loans',
      badge: 'Model 2 • Peminjaman & Laporan',
      title: 'ACC Perubahan Jadwal, Peminjaman & Ekspor Laporan',
      description:
        'Setujui atau tolak pengajuan pindah ruang PJ di "Persetujuan Perubahan Jadwal", kelola katalog & pengembalian barang di "Kelola Peminjaman Barang", serta unduh rekap CSV mingguan/bulanan kapan saja.',
      targetSelector: '[data-tour="sidebar"]',
      mobileTargetSelector: '[data-tour="mobile-menu-btn"]',
    },
    {
      id: 'admin-hint',
      badge: 'Bantuan Kapan Saja',
      title: 'Tampilkan Kembali Panduan dari Header',
      description:
        'Klik tombol "Panduan" di pojok kanan atas atau menu "Tampilkan Panduan" di dropdown profil kapan pun Anda ingin meninjau ulang alur kerja aplikasi.',
      targetSelector: '[data-tour="header-hint"]',
    },
  ],
  sarpras_arsip: [
    {
      id: 'sa-welcome',
      badge: 'Portal Sarpras & Arsip',
      title: 'Selamat Datang di Portal Layanan & Arsip SIPPP!',
      description:
        'Gunakan menu navigasi di sidebar kiri untuk memantau jadwal kegiatan ORMAWA, memverifikasi kelengkapan dokumen peminjaman, serta mengelola arsip digital kampus.',
      targetSelector: '[data-tour="sidebar"]',
      mobileTargetSelector: '[data-tour="mobile-menu-btn"]',
    },
    {
      id: 'sa-verify',
      badge: 'Verifikasi Dokumen',
      title: 'Verifikasi Surat Final & Minta Revisi',
      description:
        'Periksa surat peminjaman yang diunggah ORMAWA. Pengajuan "Ruangan Saja" yang disetujui langsung masuk Arsip Digital (Selesai), sedangkan "Ruangan & Barang" berlanjut ke status Menunggu Pengembalian Barang.',
      tip: 'Jika berkas belum sesuai, gunakan aksi Minta Revisi dengan catatan perbaikan yang jelas.',
      targetSelector: '[data-tour="main-content"]',
    },
    {
      id: 'sa-export',
      badge: 'Rekap & Monitoring',
      title: 'Ekspor Laporan CSV Mingguan & Bulanan',
      description:
        'Gunakan menu "Export Report" pada halaman peminjaman ruangan maupun barang untuk mengunduh laporan CSV mingguan atau bulanan sebagai bahan pelaporan operasional.',
      targetSelector: '[data-tour="sidebar"]',
      mobileTargetSelector: '[data-tour="mobile-menu-btn"]',
    },
    {
      id: 'sa-hint',
      badge: 'Bantuan Kapan Saja',
      title: 'Tombol "Panduan" Selalu Tersedia',
      description:
        'Jika lupa alur verifikasi atau ekspor laporan, klik tombol "Panduan" di pojok kanan atas header atau melalui menu profil untuk menampilkan kembali tutorial ini.',
      targetSelector: '[data-tour="header-hint"]',
    },
  ],
};

export function getOnboardingStepsForRole(
  role: string | null | undefined,
): OnboardingStep[] {
  return STEPS_BY_ROLE[resolveOnboardingRoleGroup(role)];
}
