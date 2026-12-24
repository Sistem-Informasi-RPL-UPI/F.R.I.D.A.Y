import type { OnboardingStep } from './tourSteps';

export interface PageTourConfig {
  pageLabel: string;
  steps: OnboardingStep[];
}

const PAGE_TOURS: Array<{ match: (path: string) => boolean; config: PageTourConfig }> = [
  {
    match: (p) => p.startsWith('/admin/jadwal/matriks'),
    config: {
      pageLabel: 'Matriks Mind Mapping',
      steps: [
        {
          id: 'mx-toolbar',
          badge: 'Matriks • Aksi Utama',
          title: 'Toolbar Undo, KBK Malam, Ekspor & Generate',
          description:
            'Gunakan "Undo (Ctrl+Z)" untuk membatalkan hingga 20 perubahan terakhir, tombol "KBK Malam" untuk melompat ke tabel kuliah malam online (19:00–21:30), "Ekspor" (Excel/CSV/PNG/HTML), serta "Generate Jadwal Otomatis".',
          tip: 'Generate berjalan di background (Web Worker) sehingga antarmuka tetap responsif.',
          targetSelector: '[data-tour="matrix-toolbar"]',
        },
        {
          id: 'mx-parking',
          badge: 'Matriks • Panel Parkir',
          title: 'Panel Parkir & Drag-and-Drop Kartu MK',
          description:
            'Kartu mata kuliah yang belum ditempatkan tampil di Panel Parkir. Seret (drag) kartu langsung ke slot kosong pada grid matriks, atau klik kartu untuk melihat saran slot bebas konflik.',
          tip: 'Anda juga bisa menyeret kartu dari grid kembali ke Panel Parkir untuk memarkirkannya.',
          targetSelector: '[data-tour="matrix-parking"]',
        },
        {
          id: 'mx-filters',
          badge: 'Matriks • Filter & Validasi',
          title: 'Filter Hari, 47 Ruangan & Opsi Validasi',
          description:
            'Saring tampilan berdasarkan hari (Senin–Jumat), kelompok gedung (Gedung B, E, Smart Class & Lab, Ruang Peminjaman 38–47), program studi, atau cari kode/nama mata kuliah & dosen secara instan.',
          targetSelector: '[data-tour="matrix-filters"]',
        },
        {
          id: 'mx-grid',
          badge: 'Matriks • Grid 47 Ruangan',
          title: 'Penempatan Slot, Istirahat & Alert Penolakan',
          description:
            'Saat menempatkan MK melintasi jam istirahat, sistem menawarkan opsi "Pecah" atau "Tabrak 1 SKS". Jika terjadi bentrok dosen/ruang, floating alert muncul dekat kursor dan tetap tampil hingga Anda menutupnya.',
          targetSelector: '[data-tour="matrix-grid"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/admin/integrator'),
    config: {
      pageLabel: 'Integrator & Generator',
      steps: [
        {
          id: 'int-upload',
          badge: 'Integrator • Impor Data',
          title: 'Unduh Template Kaprodi & Unggah Excel (.xlsx)',
          description:
            'Unduh template Excel resmi yang sudah dilengkapi dropdown Program Studi (kolom A) dan Kebutuhan Ruangan termasuk Online (kolom K), lalu unggah satu atau banyak file sekaligus ke antrean.',
          tip: 'Urutan upload beberapa file tidak memengaruhi hasil karena generator memakai pengurutan kanonik deterministik.',
          targetSelector: '[data-tour="integrator-upload"]',
        },
        {
          id: 'int-generate',
          badge: 'Integrator • Generate Otomatis',
          title: 'Jalankan Generate Jadwal Otomatis',
          description:
            'Klik "Generate Jadwal Otomatis" untuk memetakan seluruh mata kuliah di antrean ke 37 ruang kuliah/lab secara otomatis sambil menjaga ketersediaan dosen, routing lab khusus, dan keseimbangan pagi/siang.',
          targetSelector: '[data-tour="integrator-actions"]',
        },
        {
          id: 'int-queue',
          badge: 'Integrator • Antrean MK',
          title: 'Kelola Antrean & Kosongkan Antrean Aman',
          description:
            'Periksa status setiap mata kuliah pada tabel antrean. Sebelum menekan "Kosongkan Antrean", sistem mewajibkan centang konfirmasi bahwa data jadwal terakhir sudah diekspor.',
          targetSelector: '[data-tour="integrator-table"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/admin/pengaturan/waktu'),
    config: {
      pageLabel: 'Setting Waktu Perkuliahan',
      steps: [
        {
          id: 'sw-params',
          badge: 'Waktu • Durasi SKS',
          title: 'Atur Durasi per SKS (15–120 Menit)',
          description:
            'Pilih preset cepat (40m / 45m / 50m) atau ketik durasi khusus antara 15 hingga 120 menit. Nilai di luar rentang akan langsung menampilkan peringatan validasi saat berpindah kolom.',
          targetSelector: '[data-tour="waktu-params"]',
        },
        {
          id: 'sw-preview',
          badge: 'Waktu • Pratinjau Slot',
          title: 'Pratinjau Pos Reguler (1–12) vs Jumat (1–11)',
          description:
            'Pantau hasil kalkulasi jam belajar secara real-time untuk Senin–Kamis (maksimal Pos 12, selesai 18:00) dan hari Jumat (maksimal Pos 11 menyesuaikan jam istirahat Jumat, tanpa hari Sabtu).',
          targetSelector: '[data-tour="waktu-preview"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/admin/dosen/ketersediaan'),
    config: {
      pageLabel: 'Ketersediaan Dosen',
      steps: [
        {
          id: 'kd-filter',
          badge: 'Ketersediaan • Filter',
          title: 'Saring Dosen Berdasarkan Status Jadwal',
          description:
            'Gunakan filter "Semua Dosen", "Punya Jadwal Khusus", "Bebas Fleksibel", atau kolom pencarian untuk menemukan dosen tertentu dengan cepat.',
          targetSelector: '[data-tour="ketersediaan-filter"]',
        },
        {
          id: 'kd-list',
          badge: 'Ketersediaan • Jam Per Hari',
          title: 'Atur Hari & Rentang Jam Mengajar (07:00–18:00)',
          description:
            'Klik "Atur Hari & Jam" pada kartu dosen untuk menentukan hari aktif dan jam mulai–selesai per hari. Generator dan validasi drag-and-drop akan mematuhi batasan ini secara ketat.',
          targetSelector: '[data-tour="ketersediaan-list"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/admin/daftar-mata-kuliah'),
    config: {
      pageLabel: 'Daftar Mata Kuliah',
      steps: [
        {
          id: 'mk-actions',
          badge: 'Daftar MK • Ekspor & Hapus',
          title: 'Ekspor Excel/CSV & Hapus Semua Data Aman',
          description:
            'Unduh rekap mata kuliah ke Excel/CSV melalui Global Download Dialog (mendukung penamaan file & penomoran otomatis). Untuk "Hapus Semua Data", ketik tepat "Hapus data ini" sebagai pengaman.',
          targetSelector: '[data-tour="mk-actions"]',
        },
        {
          id: 'mk-filters',
          badge: 'Daftar MK • Filter & Paginasi',
          title: 'Filter Prodi, Semester & Navigasi 10 Baris',
          description:
            'Gunakan filter program studi, semester, ruangan, atau pencarian untuk menyaring data. Tabel dibatasi 10 baris per halaman dengan tombol navigasi halaman di bagian bawah.',
          targetSelector: '[data-tour="mk-filters"]',
        },
      ],
    },
  },
  {
    match: (p) => p === '/admin/dosen' || p === '/admin/dosen/',
    config: {
      pageLabel: 'Kelola Dosen',
      steps: [
        {
          id: 'ds-form',
          badge: 'Dosen • Input Baru',
          title: 'Tambah Dosen Baru dengan Kode Unik',
          description:
            'Isi Kode Dosen unik, Nama Lengkap & Gelar, serta Status Dosen lalu klik "+ Tambah Dosen". Notifikasi konfirmasi akan muncul di pojok kanan bawah.',
          targetSelector: '[data-tour="dosen-form"]',
        },
        {
          id: 'ds-table',
          badge: 'Dosen • Daftar & Hapus',
          title: 'Cari, Ubah, & Hapus Data Dosen (10 Baris/Hal)',
          description:
            'Filter berdasarkan status atau cari nama/kode dosen. Untuk menghapus dosen, sistem meminta konfirmasi mengetik "Hapus data ini" agar tidak terhapus tidak sengaja.',
          targetSelector: '[data-tour="dosen-table"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/admin/persetujuan-jadwal'),
    config: {
      pageLabel: 'Persetujuan Perubahan Jadwal',
      steps: [
        {
          id: 'acc-tabs',
          badge: 'Persetujuan • 2 Mode',
          title: 'Antrean ACC PJ vs Denah & Okupansi Ruangan',
          description:
            'Gunakan tab pertama untuk menyetujui atau menolak pengajuan pindah sementara/permanen dari PJ Mahasiswa, dan tab kedua untuk memantau peta okupansi ruangan kampus secara visual.',
          tip: 'Pengajuan gabung kelas (Merge) hanya bisa disetujui setelah PJ kelas tujuan menyetujuinya terlebih dahulu.',
          targetSelector: '[data-tour="approval-tabs"]',
        },
        {
          id: 'acc-content',
          badge: 'Persetujuan • Sinkronisasi',
          title: 'Sinkron Otomatis ke Peta Jadwal & Portal PJ',
          description:
            'Pindah Permanen akan memindahkan jadwal lama di Peta Jadwal, sedangkan Pindah Sementara otomatis hilang setelah tanggal pelaksanaannya lewat.',
          targetSelector: '[data-tour="main-content"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/admin/peminjaman-barang'),
    config: {
      pageLabel: 'Kelola Peminjaman Barang',
      steps: [
        {
          id: 'apb-header',
          badge: 'Barang • Laporan & Pencarian',
          title: 'Ekspor Laporan CSV Mingguan/Bulanan & Cari Data',
          description:
            'Gunakan tombol "Export Report" untuk mengunduh rekap peminjaman barang mingguan atau bulanan dalam format CSV, serta kolom pencarian untuk memfilter pengajuan ORMAWA.',
          targetSelector: '[data-tour="admin-items-toolbar"]',
        },
        {
          id: 'apb-catalog',
          badge: 'Barang • Katalog & Stok',
          title: 'Kelola Katalog Barang & Pemulihan Stok Otomatis',
          description:
            'Tambahkan item baru ke katalog agar langsung tersedia di portal ORMAWA. Saat Anda menandai pinjaman sebagai "Dikembalikan", stok barang otomatis bertambah kembali.',
          targetSelector: '[data-tour="admin-items-catalog"]',
        },
      ],
    },
  },
  {
    match: (p) =>
      p.startsWith('/admin/peminjaman-ruangan') ||
      p.startsWith('/arsip/peminjaman-ruangan'),
    config: {
      pageLabel: 'Kelola Peminjaman Ruangan',
      steps: [
        {
          id: 'arl-tabs',
          badge: 'Ruangan • Status Verifikasi',
          title: 'Verifikasi Dokumen, Pengembalian & Arsip Digital',
          description:
            'Pindah antar tab untuk memproses pengajuan yang butuh verifikasi dokumen, menunggu pengembalian barang, atau melihat riwayat Arsip Digital. Pengajuan "Ruangan Saja" langsung selesai saat disetujui.',
          tip: 'Jika berkas perlu diperbaiki, klik "Minta Revisi" dan wajib sertakan catatan revisi.',
          targetSelector: '[data-tour="room-loans-tabs"]',
        },
        {
          id: 'arl-export',
          badge: 'Ruangan • Laporan CSV',
          title: 'Unduh Rekap Peminjaman Ruangan',
          description:
            'Klik "Export Report" untuk mengunduh laporan CSV mingguan atau bulanan lengkap dengan nama kegiatan, organisasi, ruangan, dan status verifikasi.',
          targetSelector: '[data-tour="room-loans-export"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/admin/users'),
    config: {
      pageLabel: 'Manajemen Akun & Domain',
      steps: [
        {
          id: 'usr-controls',
          badge: 'Akun • Undang & Filter',
          title: 'Undang Akun Baru & Filter PJ Mata Kuliah',
          description:
            'Gunakan tombol "Undang Akun" untuk mendaftarkan akun baru. Saat memfilter jenis akun ke "PJ Mata Kuliah", kolom khusus mata kuliah yang diampu akan tampil.',
          tip: 'Kelola daftar domain email universitas yang diizinkan mendaftar melalui tab "Domain Universitas".',
          targetSelector: '[data-tour="main-content"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/pj/jadwal'),
    config: {
      pageLabel: 'Jadwal Kelas Saya (PJ)',
      steps: [
        {
          id: 'pjj-list',
          badge: 'PJ • Jadwal Kelas',
          title: 'Daftar Mata Kuliah & Klaim Token PJMK',
          description:
            'Halaman ini menampilkan seluruh mata kuliah yang Anda ampu beserta ruang dan jam kuliah. Jika Anda mengampu lebih dari 1 MK, klik "Tambah Mata Kuliah" dan masukkan Token PJMK 8 karakter.',
          tip: 'Klik "Ajukan Pemindahan Kelas" pada kartu MK untuk langsung memilih ruangan pengganti.',
          targetSelector: '[data-tour="pj-schedule-list"]',
        },
      ],
    },
  },
  {
    match: (p) => p === '/pj/ruangan' || p === '/pj/ruangan/',
    config: {
      pageLabel: 'Pemilihan Ruangan & Jadwal',
      steps: [
        {
          id: 'pjr-map',
          badge: 'PJ • Peta & Denah',
          title: 'Pilih Gedung → Lantai → Cek Timeline Ruangan',
          description:
            'Pilih gedung dari Peta Kampus (atau gunakan shortcut Gedung E Lt.2), klik ruangan pada denah lantai, lalu periksa marker ketersediaan (Permanen, Sementara, Sedang Dibooking, Kosong).',
          targetSelector: '[data-tour="pj-room-map"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/pj/ruangan/ajukan'),
    config: {
      pageLabel: 'Ajukan Perubahan Jadwal',
      steps: [
        {
          id: 'pja-form',
          badge: 'PJ • Formulir Pindah',
          title: 'Pilih Tipe Pindah & Blok Waktu SKS (07:00–18:00)',
          description:
            'Tentukan jenis pindah (Sementara untuk tanggal tertentu atau Permanen), isi alasan wajib, lalu pilih blok waktu tepat sesuai jumlah SKS (1 SKS = 50 menit).',
          tip: 'Jika melewati 12:00–13:00, Anda bisa memilih "Tetap Pakai Jam Istirahat" (terhitung 1 SKS) atau "Lewati Jam Istirahat".',
          targetSelector: '[data-tour="pj-change-form"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/pj/riwayat'),
    config: {
      pageLabel: 'Riwayat Perubahan Jadwal',
      steps: [
        {
          id: 'pjri-list',
          badge: 'PJ • Status & Pembatalan',
          title: 'Filter Status & Batalkan Pengajuan Pending',
          description:
            'Pantau status persetujuan Admin (Menunggu, Disetujui, Ditolak) dengan filter status dan tipe pindah. Pengajuan yang masih berstatus Menunggu (pending) dapat dibatalkan kapan saja.',
          targetSelector: '[data-tour="pj-history-list"]',
        },
      ],
    },
  },
  {
    match: (p) => p === '/organisasi' || p === '/organisasi/',
    config: {
      pageLabel: 'Pengajuan Peminjaman ORMAWA',
      steps: [
        {
          id: 'org-stepper',
          badge: 'ORMAWA • Alur 3 Tahap',
          title: 'Ikuti 3 Tahap Pengajuan Terpadu',
          description:
            'Mulai dari (1) Tanggal & Kebutuhan, lanjut (2) Pilih Fasilitas (ruangan dan/atau perlengkapan), hingga (3) Konfirmasi sebelum dikirim.',
          targetSelector: '[data-tour="org-stepper"]',
        },
        {
          id: 'org-calendar',
          badge: 'ORMAWA • Kalender',
          title: 'Pilih Tanggal Kegiatan (Maksimal 30 Tanggal)',
          description:
            'Klik tanggal pada kalender atau gunakan shortcut "Hari Ini". Tanggal lampau otomatis dinonaktifkan, sedangkan titik oranye menandakan tanggal yang sudah memiliki kegiatan.',
          targetSelector: '[data-tour="org-calendar"]',
        },
        {
          id: 'org-type',
          badge: 'ORMAWA • Jenis Fasilitas',
          title: 'Pilih Barang Saja, Ruangan Saja, atau Keduanya',
          description:
            'Atur jenis kebutuhan fasilitas di panel kanan. Peminjaman ruangan berlaku pada jam 06:00–18:00 WIB (mendukung seleksi multi-ruang), dan peminjaman barang dapat mengambil hingga seluruh stok tersedia.',
          targetSelector: '[data-tour="org-facility-type"]',
        },
      ],
    },
  },
  {
    match: (p) => p.startsWith('/organisasi/pengajuan'),
    config: {
      pageLabel: 'Status, Dokumen & Arsip ORMAWA',
      steps: [
        {
          id: 'orgl-kpi',
          badge: 'ORMAWA • Filter KPI',
          title: 'Klik Kartu KPI untuk Menyaring Status Pengajuan',
          description:
            'Setiap kartu ringkasan di atas dapat diklik untuk langsung memfilter pengajuan yang butuh unggah dokumen, menunggu verifikasi, pengembalian barang, atau sudah terarsip.',
          targetSelector: '[data-tour="org-kpi"]',
        },
        {
          id: 'orgl-list',
          badge: 'ORMAWA • Surat & Pengembalian',
          title: 'Unggah Surat Final/Revisi & Checklist Pengembalian',
          description:
            'Unggah surat permohonan resmi pada kartu pengajuan, perbaiki jika ada catatan revisi, cetak Bukti Arsip Digital setelah diverifikasi, dan centang barang yang sudah dikembalikan.',
          targetSelector: '[data-tour="org-loans-list"]',
        },
      ],
    },
  },
];

export function getPageTourConfig(pathname: string): PageTourConfig | null {
  const found = PAGE_TOURS.find((entry) => entry.match(pathname));
  return found ? found.config : null;
}
