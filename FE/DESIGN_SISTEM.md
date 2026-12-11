# FRIDAY UI Design System & Component Library v2.0

**Standar desain visual, design tokens, component library, accessibility, dan panduan implementasi UI/UX resmi untuk repositori F.R.I.D.A.Y.**

**F.R.I.D.A.Y.** — Sistem Informasi Akademik, Peminjaman Fasilitas & Mind Mapping Jadwal UPI Kampus Cibiru.

| Metadata          | Keterangan                                  |
| ----------------- | ------------------------------------------- |
| Dokumen           | FRIDAY UI Design System & Component Library |
| Versi             | 2.0.0                                       |
| Status            | Proposed Standard                           |
| Platform          | Web Application                             |
| Frontend          | React 19 + TypeScript + Vite                |
| Component System  | shadcn/ui                                   |
| Primitive Library | Base UI                                     |
| Styling           | Tailwind CSS                                |
| Icon System       | Lucide React                                |
| Design Tokens     | CSS Custom Properties                       |

Dokumen ini merupakan sumber acuan utama (_Single Source of Truth_) untuk seluruh implementasi antarmuka FRIDAY. Dokumen digunakan bersama `tokens.css`, `styles.css`, dan panduan implementasi UI/UX.

---

# DAFTAR ISI

1. Identitas Brand & Design Principles
2. Color System & Design Tokens
3. Typography
4. Layout & Grid System
5. Spacing System
6. Component Architecture
7. Component Library
8. Application Layout & Navigation
9. Visual Elements & Motion
10. Accessibility Standards
11. Responsive Design
12. UI States & Feedback
13. Official Technology Stack
14. Project Structure
15. Dependency & Compatibility Rules
16. Component Implementation Guidelines
17. Performance & Offline Requirements
18. Testing & Quality Assurance
19. Documentation & Design System Showcase
20. Migration Strategy
21. Development Standards & Checklist

---

# 01. Identitas Brand & Design Principles

## 1.1 Brand Identity

FRIDAY menggunakan identitas visual modern, profesional, bersih, dan mudah digunakan untuk mendukung aktivitas akademik serta administrasi kampus.

### Wordmark

- Font: Lexend.
- Weight: Bold (700).
- Letter spacing: `-0.02em`.
- Clear space minimal: `16px` pada seluruh sisi logo.

### Kombinasi Warna

| Konteks                | Warna                 |
| ---------------------- | --------------------- |
| Latar terang           | `#FFFFFF` / `#F2F7FF` |
| Teks pada latar terang | `#0B2239`             |
| Brand utama            | `#0101B7`             |
| Header gelap           | `#0101B7`             |
| Teks pada latar gelap  | `#FFFFFF`             |

## 1.2 Design Principles

Seluruh antarmuka FRIDAY wajib mengikuti prinsip berikut:

1. **Consistency** — Komponen dan pola interaksi harus konsisten di seluruh fitur.
2. **Clarity** — Informasi akademik harus mudah dibaca dan dipahami.
3. **Accessibility** — Antarmuka dapat digunakan dengan keyboard dan assistive technology.
4. **Responsiveness** — Layout beradaptasi terhadap desktop, tablet, dan mobile.
5. **Efficiency** — Mengurangi langkah interaksi yang tidak diperlukan.
6. **Maintainability** — Komponen reusable dan design token dikelola secara terpusat.
7. **Visual Hierarchy** — Informasi penting harus memiliki prioritas visual yang jelas.

## 1.3 Visual Direction

Arah desain FRIDAY:

- Clean dan minimal.
- Professional academic dashboard.
- White surface dengan soft blue background.
- Border halus sebagai pemisah.
- Shadow digunakan secara terbatas.
- Rounded corner konsisten.
- Animasi singkat dan tidak mengganggu.
- Menghindari penggunaan gradient dan dekorasi berlebihan.

---

# 02. Color System & Design Tokens

Seluruh warna dikelola melalui CSS Custom Properties pada `tokens.css`.

Dilarang menuliskan nilai HEX secara langsung pada komponen fitur. Gunakan token yang sudah tersedia.

## 2.1 Brand Palette

| Token                    | Nama           | HEX       | Penggunaan                 |
| ------------------------ | -------------- | --------- | -------------------------- |
| `--color-primary`        | Vibrant Blue   | `#0101B7` | CTA, navigasi aktif, brand |
| `--color-primary-hover`  | Primary Hover  | `#000094` | Hover primary              |
| `--color-primary-active` | Primary Active | `#000073` | Active primary             |
| `--color-primary-soft`   | Primary Soft   | `#E6E8FF` | Selected background        |
| `--color-primary-tint`   | Primary Tint   | `#F4F6FF` | Highlight ringan           |
| `--color-secondary`      | Dreamy         | `#8DCCF1` | Aksen sekunder             |
| `--color-secondary-soft` | Secondary Soft | `#E5F5FD` | Badge informasi            |
| `--color-accent`         | WarmY          | `#FFD166` | Pending dan highlight      |
| `--color-accent-soft`    | Accent Soft    | `#FFF6DB` | Warning background         |
| `--color-neutral`        | Alice          | `#F2F7FF` | Background halaman         |
| `--color-surface`        | Pure White     | `#FFFFFF` | Card dan modal             |
| `--color-surface-muted`  | Surface Muted  | `#F8FAFF` | Area sekunder              |

## 2.2 Ink & Border Palette

| Token                   | HEX       | Penggunaan                 |
| ----------------------- | --------- | -------------------------- |
| `--color-ink-primary`   | `#0B2239` | Heading dan teks utama     |
| `--color-ink-secondary` | `#475569` | Paragraf sekunder          |
| `--color-ink-muted`     | `#64748B` | Label dan metadata         |
| `--color-ink-inverse`   | `#FFFFFF` | Teks pada background gelap |
| `--color-border`        | `#DCE6F5` | Border dan divider         |
| `--color-border-strong` | `#B8CAE6` | Input dan outline          |

## 2.3 Semantic Colors

| Status  | Token             | HEX       | Soft      |
| ------- | ----------------- | --------- | --------- |
| Success | `--color-success` | `#15803D` | `#DCFCE7` |
| Warning | `--color-warning` | `#B45309` | `#FEF3C7` |
| Danger  | `--color-danger`  | `#B91C1C` | `#FEE2E2` |
| Info    | `--color-info`    | `#0369A1` | `#E0F2FE` |

Semantic colors digunakan berdasarkan makna, bukan sekadar dekorasi.

Contoh:

- Success: data berhasil disimpan.
- Warning: membutuhkan perhatian.
- Danger: tindakan berisiko atau gagal.
- Info: informasi tambahan.

## 2.4 Program Studi Semantic Palette

Warna program studi digunakan pada jadwal dan matriks akademik.

| Program Studi   | Token Utama            | Token Soft                  | Token Border                  |
| --------------- | ---------------------- | --------------------------- | ----------------------------- |
| PGSD            | `--color-prodi-pgsd`   | `--color-prodi-pgsd-soft`   | `--color-prodi-pgsd-border`   |
| PGPAUD          | `--color-prodi-pgpaud` | `--color-prodi-pgpaud-soft` | `--color-prodi-pgpaud-border` |
| RPL             | `--color-prodi-rpl`    | `--color-prodi-rpl-soft`    | `--color-prodi-rpl-border`    |
| PMM             | `--color-prodi-pmm`    | `--color-prodi-pmm-soft`    | `--color-prodi-pmm-border`    |
| Teknik Komputer | `--color-prodi-tekkom` | `--color-prodi-tekkom-soft` | `--color-prodi-tekkom-border` |
| MKDU            | `--color-prodi-mkdu`   | `--color-prodi-mkdu-soft`   | `--color-prodi-mkdu-border`   |
| Online / Daring | `--color-online-teal`  | `--color-online-teal-soft`  | `--color-online-teal-border`  |

Nilai HEX program studi mengikuti konfigurasi token yang sudah ada. Jangan mengubah warna tanpa evaluasi konsistensi visual.

## 2.5 Campus Map Palette

Token khusus denah kampus:

- Canvas: `--map-bg`.
- Grid: `--map-grid`.
- Road: `--map-road`.
- Road stroke: `--map-road-stroke`.
- Park fill/stroke.
- Court fill/stroke.
- Water fill/stroke.
- Inactive facility fill/stroke/ink.
- Active facility fill/stroke/ink.

Seluruh visualisasi denah wajib menggunakan token map tersendiri agar tidak tercampur dengan warna komponen UI biasa.

## 2.6 shadcn Theme Mapping

shadcn menggunakan semantic CSS variables. Token FRIDAY menjadi sumber nilai visualnya.

Pemetaan konsep:

| shadcn Variable          | Sumber FRIDAY           |
| ------------------------ | ----------------------- |
| `--background`           | `--color-neutral`       |
| `--foreground`           | `--color-ink-primary`   |
| `--card`                 | `--color-surface`       |
| `--card-foreground`      | `--color-ink-primary`   |
| `--popover`              | `--color-surface`       |
| `--popover-foreground`   | `--color-ink-primary`   |
| `--primary`              | `--color-primary`       |
| `--primary-foreground`   | `--color-ink-inverse`   |
| `--secondary`            | `--color-secondary`     |
| `--secondary-foreground` | `--color-ink-primary`   |
| `--muted`                | `--color-surface-muted` |
| `--muted-foreground`     | `--color-ink-muted`     |
| `--accent`               | `--color-accent`        |
| `--accent-foreground`    | `--color-ink-primary`   |
| `--destructive`          | `--color-danger`        |
| `--border`               | `--color-border`        |
| `--input`                | `--color-border-strong` |
| `--ring`                 | `--color-primary`       |

Pemetaan ini merupakan konsep semantic. Implementasi warna harus tetap diperiksa menggunakan contrast checker, terutama untuk teks pada tombol, badge, dan status.

## 2.7 Dark Mode

Dark mode bersifat opsional dan tidak wajib diimplementasikan pada tahap awal.

Apabila diaktifkan:

- Gunakan semantic token yang sama.
- Override nilai token pada `.dark`.
- Jangan membuat warna gelap secara langsung pada komponen fitur.
- Pertahankan semantic status success, warning, danger, dan info.
- Pastikan kontras teks tetap memenuhi standar aksesibilitas.

---

# 03. Typography

## 3.1 Font Family

FRIDAY menggunakan dua font utama yang dibundel secara lokal melalui `@fontsource`.

| Font              | Penggunaan                             |
| ----------------- | -------------------------------------- |
| Lexend            | Heading dan display                    |
| Plus Jakarta Sans | Body text dan UI                       |
| Monospace         | Kode ruangan, NIM/NIP, nomor referensi |

## 3.2 Heading Scale

| Tingkat | Ukuran | Line Height | Token            |
| ------- | ------ | ----------- | ---------------- |
| H1      | 56px   | 61.6px      | `--text-h1-size` |
| H2      | 48px   | 52.8px      | `--text-h2-size` |
| H3      | 40px   | 44px        | `--text-h3-size` |
| H4      | 32px   | 35.2px      | `--text-h4-size` |
| H5      | 24px   | 26.4px      | `--text-h5-size` |
| H6      | 20px   | 22px        | `--text-h6-size` |

Heading menggunakan Lexend.

## 3.3 Body Text Scale

| Variant | Ukuran | Weight        |
| ------- | ------ | ------------- |
| Large   | 24px   | 400, 500, 600 |
| Normal  | 16px   | 400, 500, 600 |
| Small   | 13px   | 400, 500, 600 |

Body text menggunakan Plus Jakarta Sans.

## 3.4 Typography Rules

- Heading harus memiliki hierarchy yang jelas.
- Hindari penggunaan terlalu banyak variasi font weight.
- Teks utama menggunakan ink-primary.
- Metadata menggunakan ink-muted.
- Gunakan monospace untuk identitas atau kode yang perlu dibaca secara presisi.
- Jangan menggunakan ukuran kecil untuk informasi penting.
- Pada mobile, heading besar dapat menggunakan ukuran responsif.

---

# 04. Layout & Grid System

## 4.1 Container

Container utama menggunakan:

- Max width: `1200px`.
- Horizontal alignment: center.
- Padding responsif.
- Token: `--container-max`.

## 4.2 Grid

Sistem grid menggunakan CSS Grid 12 kolom.

| Properti          | Nilai           |
| ----------------- | --------------- |
| Columns           | 12              |
| Gutter            | 24px            |
| Token             | `--grid-gutter` |
| Breakpoint mobile | 768px           |

Class layout:

- `.ds-container`
- `.ds-grid`
- `.ds-col-12`
- `.ds-col-6`
- `.ds-col-4`
- `.ds-col-3`

Pada layar mobile, kolom yang lebih kecil dari 12 akan menumpuk menjadi full width, kecuali komponen yang memang dirancang memiliki layout khusus.

## 4.3 Page Layout

Halaman aplikasi menggunakan pola:

1. Global application shell.
2. Sidebar navigation.
3. Header atau page toolbar.
4. Main content.
5. Optional contextual panel.

Setiap halaman harus memiliki struktur heading dan konten yang jelas.

---

# 05. Spacing System

Skala spacing berbasis kelipatan 4px.

| Token        | Ukuran |
| ------------ | ------ |
| `--space-1`  | 4px    |
| `--space-2`  | 8px    |
| `--space-3`  | 12px   |
| `--space-4`  | 16px   |
| `--space-6`  | 24px   |
| `--space-8`  | 32px   |
| `--space-12` | 48px   |
| `--space-16` | 64px   |
| `--space-20` | 80px   |
| `--space-24` | 96px   |

Aturan:

- Gunakan spacing token untuk margin dan padding.
- Jangan membuat nilai spacing acak tanpa alasan.
- Jarak antar elemen dalam satu kelompok lebih kecil daripada jarak antar kelompok.
- Gunakan spacing yang konsisten pada seluruh halaman.

---

# 06. Component Architecture

## 6.1 Prinsip Arsitektur

FRIDAY menggunakan kombinasi:

- shadcn/ui sebagai component distribution dan source code foundation.
- Base UI sebagai interactive component primitives.
- Tailwind CSS sebagai utility styling.
- FRIDAY design tokens sebagai visual source of truth.
- Custom shared components sebagai pola UI khusus aplikasi.

Komponen shadcn disalin ke dalam source code project dan dapat dikustomisasi sesuai kebutuhan.

Komponen bukan dependency UI black-box yang harus diterima tampilannya secara default.

## 6.2 Component Layers

### Layer 1 — Primitive UI

Komponen dasar yang berasal dari shadcn/ui dan Base UI.

Contoh:

- Button
- Input
- Select
- Dialog
- Popover
- Tabs
- Dropdown Menu
- Tooltip
- Checkbox
- Switch

### Layer 2 — Shared Components

Komponen gabungan yang reusable di berbagai fitur.

Contoh:

- PageHeader
- DataTable
- EmptyState
- LoadingState
- ErrorState
- SearchToolbar
- FilterToolbar
- ConfirmDialog
- StatusBadge
- FormSection

### Layer 3 — Feature Components

Komponen yang hanya digunakan pada fitur tertentu.

Contoh:

- ScheduleMatrix
- RoomBookingCalendar
- FacilityMap
- StudentAcademicSummary
- MindMapCanvas
- AdminVerificationPanel

## 6.3 Dependency Flow

Aturan dependency:

`app → features → shared`

Ketentuan:

- `shared` tidak boleh mengimpor `features`.
- `shared` tidak boleh mengimpor `app`.
- `features` dapat menggunakan komponen dari `shared`.
- `app` bertugas menyusun routing, provider, dan application shell.
- Komponen UI generik tidak boleh berisi business logic fitur tertentu.

---

# 07. Component Library

Seluruh komponen generik dikelola melalui `src/shared/ui/`.

Komponen shadcn menggunakan Base UI sebagai primitive library.

## 7.1 Core Components

| Komponen   | Kegunaan            |
| ---------- | ------------------- |
| Button     | Aksi pengguna       |
| Card       | Container informasi |
| Badge      | Status dan kategori |
| Separator  | Pemisah konten      |
| Skeleton   | Placeholder loading |
| Avatar     | Identitas pengguna  |
| Tooltip    | Informasi tambahan  |
| Typography | Konsistensi teks    |

Button variants:

- Primary
- Secondary
- Outline
- Ghost
- Destructive
- Link

Button sizes:

- Small
- Default
- Large
- Icon

Setiap tombol harus memiliki `type` yang eksplisit ketika digunakan di dalam form.

## 7.2 Form Components

| Komponen    | Kegunaan                        |
| ----------- | ------------------------------- |
| Input       | Input teks                      |
| Textarea    | Input multiline                 |
| Label       | Label field                     |
| Select      | Pilihan data                    |
| Combobox    | Pencarian dan pemilihan         |
| Checkbox    | Pilihan multiple                |
| Radio Group | Pilihan single                  |
| Switch      | Toggle                          |
| Form        | Integrasi validasi              |
| Input OTP   | Kode verifikasi jika diperlukan |

Aturan:

- Semua field memiliki label.
- Error message harus terhubung dengan field.
- Required field ditandai dengan jelas.
- Placeholder bukan pengganti label.
- Validasi menggunakan Zod.
- Integrasi form menggunakan React Hook Form.

## 7.3 Overlay Components

| Komponen      | Kegunaan                    |
| ------------- | --------------------------- |
| Dialog        | Modal umum                  |
| Alert Dialog  | Konfirmasi tindakan penting |
| Sheet         | Drawer samping              |
| Popover       | Konten floating             |
| Dropdown Menu | Menu aksi                   |
| Context Menu  | Menu kontekstual            |
| Tooltip       | Bantuan singkat             |

Gunakan Alert Dialog untuk tindakan destruktif atau tindakan yang memerlukan konfirmasi eksplisit.

Gunakan Sheet untuk panel mobile atau detail tambahan yang tidak membutuhkan navigasi halaman baru.

## 7.4 Navigation Components

- Tabs
- Breadcrumb
- Navigation Menu
- Menubar
- Pagination
- Sidebar
- Collapsible
- Command Menu

Navigasi harus memiliki active state yang jelas.

## 7.5 Data Display Components

| Komponen    | Kegunaan               |
| ----------- | ---------------------- |
| Table       | Data tabular sederhana |
| DataTable   | Tabel kompleks         |
| Badge       | Status                 |
| Calendar    | Kalender               |
| Chart       | Visualisasi statistik  |
| Accordion   | Informasi expandable   |
| Progress    | Progres proses         |
| Empty State | Kondisi tanpa data     |

DataTable menggunakan TanStack Table untuk kebutuhan:

- Sorting
- Filtering
- Pagination
- Row selection
- Column visibility
- Column ordering jika diperlukan

## 7.6 Date & Scheduling Components

Komponen yang disediakan:

- Calendar
- Date Picker
- Date Range Picker
- Time Input
- Date-Time Picker
- Schedule Grid
- Weekly Timetable

Komponen kalender standar menggunakan primitive shadcn/Base UI yang sesuai.

Schedule Grid merupakan custom component FRIDAY karena memiliki kebutuhan visualisasi jadwal akademik.

## 7.7 Feedback Components

- Sonner Toast
- Alert
- Progress
- Skeleton
- Empty State
- Loading State
- Error State
- Success State

Gunakan toast untuk feedback singkat, bukan sebagai satu-satunya cara menampilkan error penting.

## 7.8 Specialized Components

Komponen khusus FRIDAY:

| Komponen           | Keterangan                   |
| ------------------ | ---------------------------- |
| Facility Map       | Denah fasilitas kampus       |
| Schedule Matrix    | Matriks jadwal kuliah        |
| MindMap Canvas     | Visualisasi mind mapping     |
| Booking Calendar   | Kalender peminjaman          |
| Academic Dashboard | Ringkasan informasi akademik |
| Verification Panel | Panel verifikasi admin       |

Komponen khusus ini dikembangkan sendiri dan tidak perlu dipaksakan menggunakan komponen shadcn jika kebutuhan interaksinya berbeda.

---

# 08. Application Layout & Navigation

## 8.1 Navbar

Navbar digunakan untuk halaman publik atau halaman yang memerlukan navigasi horizontal.

Karakteristik:

- Brand slot.
- Navigation links.
- Action slot.
- Responsive mobile navigation.
- Sticky hanya jika diperlukan.

## 8.2 MahasiswaLayout

Portal mahasiswa menggunakan:

- Sidebar kiri.
- Header dinamis berdasarkan route.
- Main content.
- Responsive drawer untuk mobile.
- Active navigation state.

## 8.3 AdminLayout

Workspace admin menggunakan:

- Collapsible sidebar.
- Header.
- Main content.
- Mobile drawer.
- User menu.
- Breadcrumb atau page title.

## 8.4 Page Header

Setiap halaman internal sebaiknya memiliki:

- Judul halaman.
- Deskripsi singkat jika diperlukan.
- Breadcrumb jika struktur navigasi bertingkat.
- Action buttons jika tersedia.

## 8.5 Responsive Navigation

Pada desktop:

- Sidebar dapat tampil permanen.
- Konten memiliki ruang yang cukup.

Pada mobile:

- Sidebar berubah menjadi Sheet/Drawer.
- Navigasi tidak mengganggu konten utama.
- Touch target harus memadai.

---

# 09. Visual Elements & Motion

## 9.1 Border Radius

| Token           | Ukuran | Penggunaan       |
| --------------- | ------ | ---------------- |
| `--radius-sm`   | 8px    | Input            |
| `--radius-md`   | 12px   | Button dan Alert |
| `--radius-lg`   | 16px   | Card dan Dialog  |
| `--radius-xl`   | 24px   | Panel besar      |
| `--radius-pill` | 9999px | Badge dan filter |

Nilai radius harus konsisten antara komponen custom dan shadcn.

## 9.2 Elevation

| Token         | Shadow                          | Penggunaan         |
| ------------- | ------------------------------- | ------------------ |
| `--shadow-xs` | `0 1px 2px rgba(11,34,57,.05)`  | Card datar         |
| `--shadow-sm` | `0 2px 8px rgba(11,34,57,.06)`  | Elemen ringan      |
| `--shadow-md` | `0 8px 24px rgba(11,34,57,.08)` | Card dan dropdown  |
| `--shadow-lg` | `0 16px 40px rgba(1,1,183,.12)` | Dialog dan popover |

Shadow digunakan secara selektif. Border tetap menjadi pemisah utama.

## 9.3 Motion

Library animasi: `motion` (`motion/react`).

| Token               | Durasi | Penggunaan                     |
| ------------------- | ------ | ------------------------------ |
| `--transition-fast` | 150ms  | Hover dan focus                |
| `--transition-base` | 220ms  | Transisi komponen              |
| `--transition-slow` | 300ms  | Panel dan perpindahan kompleks |

Aturan:

- Gunakan animasi untuk membantu memahami perubahan state.
- Hindari animasi yang terlalu panjang.
- Hindari animasi dekoratif berlebihan.
- Hormati `prefers-reduced-motion`.
- Jangan menganimasikan seluruh komponen tanpa kebutuhan.

---

# 10. Accessibility Standards

Accessibility merupakan bagian wajib dari component development.

## 10.1 Semantic HTML

- Gunakan elemen HTML sesuai fungsinya.
- Button untuk aksi.
- Anchor untuk navigasi.
- Form untuk pengiriman data.
- Heading harus memiliki urutan yang logis.

## 10.2 Keyboard Navigation

Komponen interaktif wajib mendukung keyboard sesuai pola interaksi masing-masing.

Standar minimum:

- Tab untuk navigasi.
- Shift + Tab untuk navigasi mundur.
- Enter/Space untuk aktivasi sesuai jenis kontrol.
- Escape untuk menutup overlay yang mendukungnya.
- Arrow keys untuk navigasi komponen composite yang relevan.

## 10.3 Focus Management

- Focus indicator harus terlihat.
- Dialog mengelola focus saat dibuka.
- Focus dikembalikan ke trigger saat dialog ditutup jika sesuai.
- Hindari menghilangkan outline tanpa pengganti.

## 10.4 ARIA

Gunakan ARIA hanya ketika semantic HTML tidak cukup.

Contoh:

- `aria-label`
- `aria-labelledby`
- `aria-describedby`
- `aria-invalid`
- `aria-live`

Jangan menambahkan role yang bertentangan dengan semantic element.

## 10.5 Color Contrast

Target standar WCAG 2.2 AA:

- Teks normal minimal 4.5:1.
- Teks besar minimal 3:1.
- Komponen visual dan indikator penting minimal 3:1 terhadap warna sekitarnya sesuai kriteria yang berlaku.

## 10.6 Touch Target

Target ukuran interaksi mobile minimal 44 × 44 CSS pixels jika memungkinkan.

---

# 11. Responsive Design

## 11.1 Breakpoint

Breakpoint menggunakan standar Tailwind sebagai baseline.

| Breakpoint  | Ukuran |
| ----------- | ------ |
| Small       | 640px  |
| Medium      | 768px  |
| Large       | 1024px |
| Extra Large | 1280px |
| 2XL         | 1536px |

## 11.2 Responsive Rules

Desktop:

- Layout sidebar dan konten berdampingan.
- Tabel dapat menampilkan kolom lengkap.
- Panel statistik menggunakan grid.

Tablet:

- Grid menyesuaikan lebar.
- Sidebar dapat dilipat.
- Spacing disesuaikan.

Mobile:

- Sidebar menjadi drawer.
- Grid menjadi satu kolom jika diperlukan.
- Tabel memiliki horizontal overflow terkontrol atau tampilan alternatif.
- Form field menggunakan full width.
- Tombol utama mudah dijangkau.

## 11.3 Mobile-First

Setiap komponen baru harus dirancang dengan mempertimbangkan ukuran mobile sejak awal.

Jangan hanya mengecilkan ukuran desktop tanpa meninjau ulang struktur konten.

---

# 12. UI States & Feedback

Setiap fitur yang mengambil atau memproses data wajib mendefinisikan state berikut.

## 12.1 Loading State

Gunakan Skeleton untuk placeholder konten yang sedang dimuat.

Gunakan spinner untuk operasi singkat yang membutuhkan indikator aktivitas.

## 12.2 Empty State

Menampilkan:

- Ilustrasi atau icon jika relevan.
- Judul kondisi.
- Penjelasan singkat.
- CTA jika tersedia.

Contoh: belum ada data peminjaman fasilitas.

## 12.3 Error State

Menampilkan:

- Informasi kegagalan yang dapat dipahami.
- Pesan tindakan berikutnya.
- Retry jika operasi dapat diulang.

Jangan menampilkan stack trace atau pesan internal server kepada pengguna.

## 12.4 Success State

Menampilkan konfirmasi yang jelas ketika operasi berhasil.

Gunakan toast untuk feedback singkat dan halaman/detail untuk hasil yang perlu dilihat kembali.

## 12.5 Pending State

Untuk proses yang membutuhkan persetujuan admin, tampilkan status menunggu verifikasi secara eksplisit.

Jangan memberikan kesan bahwa transaksi atau permohonan telah selesai jika masih menunggu proses administrasi.

---

# 13. Official Technology Stack

Stack frontend resmi FRIDAY.

| Kategori          | Library                    | Peran                       |
| ----------------- | -------------------------- | --------------------------- |
| Core              | React 19                   | UI framework                |
| Language          | TypeScript                 | Type safety                 |
| Build             | Vite                       | Development dan bundling    |
| Component System  | shadcn/ui                  | Reusable component source   |
| UI Primitives     | Base UI (`@base-ui/react`) | Interaksi dan accessibility |
| Styling           | Tailwind CSS               | Utility styling             |
| Design Tokens     | CSS Variables              | Visual source of truth      |
| Fonts             | @fontsource                | Font lokal                  |
| Icons             | lucide-react               | Icon system                 |
| Animation         | motion                     | UI transitions              |
| Routing           | react-router               | Client-side routing         |
| API               | axios                      | HTTP client                 |
| Server State      | @tanstack/react-query      | Caching dan server state    |
| Forms             | react-hook-form            | Form management             |
| Validation        | zod                        | Schema validation           |
| Form Resolver     | @hookform/resolvers        | Integrasi RHF dan Zod       |
| Data Tables       | @tanstack/react-table      | Advanced tables             |
| Charts            | recharts                   | Data visualization          |
| Notifications     | sonner                     | Toast                       |
| Date Utilities    | date-fns                   | Date formatting             |
| Class Utilities   | cn / clsx                  | Class composition           |
| Testing           | vitest                     | Unit testing                |
| Component Testing | @testing-library/react     | UI behavior testing         |
| E2E               | @playwright/test           | End-to-end testing          |

## 13.1 Component Primitive Policy

**Base UI menjadi satu-satunya primitive library untuk komponen baru.**

Gunakan package:

`@base-ui/react`

Aturan:

- Jangan menggunakan Radix UI untuk komponen baru.
- Jangan mencampurkan Base UI dan Radix dalam satu komponen.
- Jangan menginstal primitive tambahan tanpa kebutuhan yang jelas.
- Komponen Radix yang sudah ada boleh tetap digunakan sementara selama proses migrasi.
- Migrasi dilakukan bertahap, bukan penghapusan dependency secara langsung.

## 13.2 shadcn/ui Policy

shadcn/ui digunakan sebagai sumber implementasi komponen.

Aturan:

- Komponen disimpan di dalam repository.
- Source code boleh dikustomisasi.
- Jangan mengubah komponen generik menjadi komponen khusus fitur.
- Gunakan komponen resmi sebagai baseline, kemudian sesuaikan dengan token FRIDAY.
- Jangan menambahkan semua komponen jika tidak diperlukan.

## 13.3 Tailwind CSS Policy

Tailwind digunakan untuk:

- Layout.
- Flexbox dan Grid.
- Responsive utilities.
- Spacing.
- Typography.
- State styling.
- Component composition.

CSS Custom Properties tetap menjadi sumber nilai warna dan identitas brand.

Jangan menggunakan arbitrary HEX berulang di komponen.

---

# 14. Project Structure

Struktur frontend yang direkomendasikan:

```text
FE/
├── public/
│
├── src/
│   ├── app/
│   │   ├── providers/
│   │   ├── router/
│   │   └── layouts/
│   │
│   ├── features/
│   │
│   │
│   │
│   │
│   │
│   │
│   ├── shared/
│   │   ├── ui/
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── input.tsx
│   │   │   ├── select.tsx
│   │   │   └── ...
│   │   │
│   │   ├── components/
│   │   │   ├── data-table/
│   │   │   ├── page-header/
│   │   │   ├── empty-state/
│   │   │   ├── loading-state/
│   │   │   ├── error-state/
│   │   │   └── confirm-dialog/
│   │   │
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── types/
│   │   └── utils/
│   │
│   ├── assets/
│   ├── styles/
│   │   ├── tokens.css
│   │   ├── styles.css
│   │   └── theme.css
│   │
│   └── main.tsx
│
├── components.json
├── package.json
└── tsconfig.json
```

Struktur aktual boleh menyesuaikan kondisi repository, tetapi batas tanggung jawab setiap layer harus dipertahankan.

## 14.1 UI Exports

Komponen shared UI dapat diekspor melalui:

`src/shared/ui/index.ts`

Namun, komponen shadcn yang memiliki banyak dependency internal boleh diimpor langsung dari file masing-masing apabila lebih aman dan jelas.

Hindari barrel export yang menimbulkan circular dependency.

---

# 15. Dependency & Compatibility Rules

## 15.1 Single Source of Truth

Setiap kategori memiliki satu sumber utama:

| Kategori               | Sumber         |
| ---------------------- | -------------- |
| Colors                 | tokens.css     |
| Typography             | tokens.css     |
| Spacing                | tokens.css     |
| Radius                 | tokens.css     |
| Shadow                 | tokens.css     |
| Primitive behavior     | Base UI        |
| UI source              | shadcn/ui      |
| Feature business logic | features       |
| API state              | TanStack Query |
| Form validation        | Zod            |

## 15.2 Dependency Flow

`app → features → shared`

Tidak boleh ada:

- `shared → features`
- `shared → app`
- Circular imports antar fitur.
- Business logic fitur dalam komponen primitive.

## 15.3 Styling Rules

- Gunakan design token.
- Gunakan Tailwind untuk layout dan utility.
- Gunakan CSS khusus untuk visualisasi kompleks.
- Hindari duplikasi CSS.
- Jangan membuat global selector yang merusak komponen lain.
- Jangan melakukan override internal komponen secara tidak terkontrol.

## 15.4 Component Ownership

Komponen shadcn yang sudah ditambahkan menjadi source code milik repository.

Sebelum memperbarui komponen:

1. Periksa perubahan upstream.
2. Periksa modifikasi lokal.
3. Periksa perubahan API.
4. Jalankan regression tests.
5. Pastikan token FRIDAY tetap digunakan.

Jangan menimpa modifikasi lokal tanpa review.

---

# 16. Component Implementation Guidelines

## 16.1 Button

Gunakan Button untuk aksi.

Ketentuan:

- Variant harus sesuai konteks.
- Ukuran konsisten.
- Disabled state jelas.
- Loading state tersedia untuk aksi asynchronous.
- Icon-only button harus memiliki accessible name.
- Button dalam form memiliki type yang eksplisit.

## 16.2 Input

Ketentuan:

- Label selalu tersedia.
- Error message ditampilkan secara jelas.
- Focus state konsisten.
- Disabled dan read-only dibedakan.
- Input harus mendukung keyboard.

## 16.3 Dialog

Ketentuan:

- Memiliki title.
- Memiliki deskripsi jika diperlukan.
- Focus dikelola dengan benar.
- Dapat ditutup dengan mekanisme yang sesuai.
- Tidak menampilkan konten terlalu padat.
- Mobile layout harus diperiksa.

## 16.4 DataTable

Ketentuan:

- Header kolom jelas.
- Sorting memiliki indikator.
- Pagination konsisten.
- Empty state tersedia.
- Loading state tersedia.
- Error state tersedia.
- Mobile overflow terkontrol.
- Row action tidak boleh mengganggu navigasi utama.

## 16.5 StatusBadge

Gunakan semantic status.

Contoh:

- Disetujui: Success.
- Ditolak: Danger.
- Menunggu: Warning.
- Informasi: Info.

Jangan menggunakan warna status secara acak.

## 16.6 Form Composition

Gunakan:

`React Hook Form + Zod + @hookform/resolvers`

Pola umum:

1. Definisikan schema.
2. Hubungkan schema dengan form.
3. Definisikan field.
4. Tampilkan error.
5. Handle submission.
6. Berikan feedback.

---

# 17. Performance & Offline Requirements

## 17.1 Offline Assets

Font dan icon tidak boleh dimuat melalui CDN eksternal.

Gunakan:

- `@fontsource/lexend`
- `@fontsource/plus-jakarta-sans`
- `lucide-react`

Font diimpor melalui stylesheet lokal.

## 17.2 Asset Optimization

- Gunakan SVG untuk icon dan logo.
- Gunakan format gambar modern bila memungkinkan.
- Hindari gambar berukuran terlalu besar.
- Lazy-load media yang tidak langsung terlihat.
- Hindari dependency yang tidak diperlukan.

## 17.3 Code Splitting

Gunakan lazy loading untuk halaman atau fitur besar apabila memberikan manfaat nyata.

Prioritaskan:

- Admin workspace.
- Mind map.
- Visualisasi denah.
- Halaman yang memiliki chart kompleks.

## 17.4 External Requests

Untuk pengujian E2E offline:

`externalRequests === []`

Tidak boleh ada request eksternal yang tidak diizinkan selama skenario pengujian tersebut.

Semua font dan ikon harus tersedia secara lokal.

---

# 18. Testing & Quality Assurance

## 18.1 Unit Testing

Gunakan Vitest untuk:

- Utility functions.
- Formatters.
- Validation schemas.
- Business logic ringan.
- State transformation.

## 18.2 Component Testing

Gunakan React Testing Library untuk:

- Rendering.
- User interactions.
- Form validation.
- Accessibility behavior.
- Loading dan error states.

## 18.3 E2E Testing

Gunakan Playwright untuk:

- Login flow.
- Navigation.
- Form submission.
- Booking flow.
- Admin verification.
- Schedule interaction.

## 18.4 Quality Checklist

Sebelum komponen digunakan:

- [ ] Tidak ada TypeScript error.
- [ ] Tidak ada console error.
- [ ] Responsive.
- [ ] Keyboard accessible.
- [ ] Focus visible.
- [ ] Loading state tersedia jika diperlukan.
- [ ] Error state tersedia jika diperlukan.
- [ ] Empty state tersedia jika diperlukan.
- [ ] Menggunakan design token.
- [ ] Tidak memiliki dependency yang tidak perlu.

---

# 19. Documentation & Design System Showcase

Seluruh komponen dan token harus memiliki halaman showcase.

Route:

`/design-system`

## 19.1 Showcase Sections

1. Brand Identity
2. Color Palette
3. Typography
4. Spacing
5. Radius & Shadows
6. Buttons
7. Form Controls
8. Navigation
9. Overlays
10. Data Display
11. Feedback
12. Specialized Components

## 19.2 Component Documentation

Setiap komponen yang digunakan secara luas sebaiknya memiliki:

- Nama komponen.
- Deskripsi.
- Variants.
- Sizes.
- Usage example.
- Accessibility notes.
- Do and Don't.
- Responsive behavior.

## 19.3 Design System Versioning

Gunakan semantic versioning:

- Major: perubahan arsitektur atau kontrak komponen.
- Minor: penambahan komponen atau token.
- Patch: perbaikan bug dan dokumentasi.

---

# 20. Migration Strategy

Migrasi dari UI system sebelumnya dilakukan bertahap.

## Phase 1 — Foundation

- Audit package.json.
- Periksa versi React, Vite, TypeScript, dan Tailwind.
- Siapkan konfigurasi shadcn.
- Tetapkan Base UI sebagai primitive untuk komponen baru.
- Petakan token FRIDAY.
- Siapkan utility `cn`.

## Phase 2 — Core Components

Prioritas migrasi:

1. Button.
2. Input.
3. Textarea.
4. Select.
5. Checkbox.
6. Radio Group.
7. Switch.
8. Card.
9. Badge.
10. Separator.

## Phase 3 — Interactive Components

- Dialog.
- Alert Dialog.
- Dropdown Menu.
- Popover.
- Tooltip.
- Tabs.
- Sheet.
- Accordion.
- Command.

## Phase 4 — Application Components

- Navbar.
- MahasiswaLayout.
- AdminLayout.
- PageHeader.
- DataTable.
- FormSection.
- EmptyState.
- LoadingState.
- ErrorState.

---

# 21. Development Standards & Checklist

## 21.1 Before Creating a Component

1. Periksa apakah komponen sudah tersedia.
2. Periksa apakah kebutuhan dapat dipenuhi dengan komposisi komponen existing.
3. Tentukan apakah komponen bersifat generic atau feature-specific.
4. Gunakan primitive Base UI jika membutuhkan behavior interaktif.
5. Gunakan design token FRIDAY.
6. Dokumentasikan API jika komponen digunakan secara luas.

## 21.2 Before Merging UI Changes

- [ ] Tidak ada duplikasi komponen.
- [ ] Tidak ada warna HEX hardcoded pada fitur.
- [ ] Tidak ada Radix baru.
- [ ] Tidak ada dependency yang tidak dibutuhkan.
- [ ] Tidak ada accessibility regression.
- [ ] Responsive layout sudah diuji.
- [ ] Loading, empty, error, dan success state sudah dipertimbangkan.
- [ ] Tidak merusak fitur yang sudah berjalan.
- [ ] Unit/component/E2E tests yang relevan berhasil.

## 21.3 Official References

- shadcn/ui: [https://ui.shadcn.com/](https://ui.shadcn.com/)
- shadcn/ui Base UI: [https://ui.shadcn.com/docs/components](https://ui.shadcn.com/docs/components)
- Base UI: [https://base-ui.com/](https://base-ui.com/)
- Tailwind CSS: [https://tailwindcss.com/](https://tailwindcss.com/)
- Lucide: [https://lucide.dev/](https://lucide.dev/)
- Motion: [https://motion.dev/](https://motion.dev/)
- React: [https://react.dev/](https://react.dev/)
- React Router: [https://reactrouter.com/](https://reactrouter.com/)
- TanStack Query: [https://tanstack.com/query/](https://tanstack.com/query/)
- TanStack Table: [https://tanstack.com/table/](https://tanstack.com/table/)
- React Hook Form: [https://react-hook-form.com/](https://react-hook-form.com/)
- Zod: [https://zod.dev/](https://zod.dev/)
- Recharts: [https://recharts.org/](https://recharts.org/)
- Vitest: [https://vitest.dev/](https://vitest.dev/)
- Playwright: [https://playwright.dev/](https://playwright.dev/)

---

# FINAL DESIGN SYSTEM POLICY

FRIDAY UI Design System v2.0 menetapkan:

1. **shadcn/ui** sebagai sumber komponen UI yang dapat dikustomisasi.
2. **Base UI** sebagai primitive library utama untuk seluruh komponen interaktif baru.
3. **Tailwind CSS** sebagai sistem utility styling.
4. **CSS Custom Properties** sebagai sumber utama design token FRIDAY.
5. **Lucide React** sebagai standar icon.
6. **Motion** sebagai library animasi.
7. **Shared UI Components** sebagai lapisan reusable khusus FRIDAY.
8. **Feature Components** sebagai implementasi kebutuhan spesifik aplikasi.

Radix UI tidak digunakan untuk pengembangan komponen baru. Komponen lama tetap dapat dipertahankan sementara sampai proses migrasi selesai.

**Prinsip utama:**

> Build with shadcn. Power with Base UI. Style with FRIDAY Design Tokens.

Dokumen ini menjadi acuan utama untuk pengembangan dan pemeliharaan seluruh antarmuka FRIDAY.
