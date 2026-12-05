# Laporan Pengujian Otomatis Aplikasi F.R.I.D.A.Y

**Sistem Informasi Akademik, Peminjaman Fasilitas, dan Mind Mapping Jadwal — UPI Kampus Cibiru**

---

## 1. Identitas Proyek & Link Repository

| Atribut | Keterangan |
| :--- | :--- |
| **Nama Proyek** | **F.R.I.D.A.Y** — Sistem Informasi Terintegrasi UPI Kampus Cibiru |
| **Link Repository** | https://github.com/Sistem-Informasi-RPL-UPI/F.R.I.D.A.Y |
| **Branch Aktif saat Pengujian** | `auth` |
| **Arsitektur** | Monorepo *decoupled*: Frontend React 19 SPA (`FE/`) + Backend Laravel 13 REST API (`BE/`) |
| **Tech Stack Frontend** | React 19, TypeScript, Vite, React Router, TanStack React Query, React Hook Form, Zod, `@xyflow/react` |
| **Tech Stack Backend** | PHP 8.5, Laravel 13, Laravel Sanctum (SPA Cookie Auth), Laravel Fortify, MySQL 8.4 |
| **Alat Pengujian Otomatis** | **Vitest + Testing Library** (Unit & Component FE), **Playwright** (UI/E2E Browser), **Pest PHP** (Unit & API Feature BE), **Postman** (API Contract & Runner), **GitHub Actions** (CI Pipeline) |

---

## 2. Daftar Test Case (Level & Objective)

Tabel berikut merangkum skenario uji lintas modul (**Autentikasi & RBAC**, **Peminjaman Ruangan & Fasilitas**, **Mind Mapping Jadwal & Akademik**, dan **REST API Backend**), lengkap dengan penandaan **Test Level** dan **Test Objective**.

| ID | Modul | Test Level | Test Objective | Alat Uji | Skenario Uji | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Mind Mapping Jadwal (`FE`) | Unit Test | Functional & Data Normalization | Vitest (`jadwal.test.tsx`) | Normalisasi SKS (`""`, `"[Data Belum Tersedia]"`, `"0.0"`, `"3"`), angka desimal (`"7.0"`), dan pemecahan kelas gabungan (`"3A & B"`, `"1A + 1B"`). | SKS invalid bernilai `0` (bukan default 2), `"7.0"` menjadi `"7"`, dan kelas gabungan terpecah menjadi array kelas terpisah. | **PASS** |
| **TC-02** | Mind Mapping Jadwal (`FE`) | Unit Test | Functional & Matching Accuracy | Vitest (`jadwal.test.tsx`) | Pencocokan dosen melalui `matchDosenByCodeOrName` dengan variasi huruf besar/kecil dan spasi berlebih. | Mencocokkan kode dosen terlebih dahulu, lalu nama tanpa sensitivitas huruf kapital/spasi. | **PASS** |
| **TC-03** | Mind Mapping Jadwal (`FE`) | Unit Test | Integration & File Export | Vitest (`jadwal.test.tsx`) | Pembuatan template Excel `.xlsx` (`buildKaprodiTemplateXlsx`) dan parsing ulang (`parseXlsxRowsByCoordinate`). | File `.xlsx` terbentuk (>200 bytes) dan berhasil di-parse kembali tanpa error. | **PASS** |
| **TC-04** | Autentikasi & RBAC (`FE`) | Component / Integration | Validation & Security (RBAC) | Vitest (`auth.test.tsx`) | Pengujian rute terproteksi (`ProtectedRoute`), tampilan `LoginPage`, `RegisterPage`, `ResetPasswordPage`, dan halaman `UnauthorizedPage`. | Pengguna tanpa hak akses diarahkan ke halaman penolakan akses; form auth menampilkan validasi sesuai skema. | **PASS** |
| **TC-05** | Peminjaman Ruangan (`FE`) | Component / Integration | UI & Functional Interaction | Vitest (`PeminjamanRuanganPage.test.tsx`) | Render peta kampus interaktif Langkah 1 (Gedung A, B, E), pemilihan Gedung B, otomatis membuka Lantai 2 (melewati Lantai 1 non-peminjaman), dan pindah tab Lantai 1–5 serta filter kode ruangan (`B3.001`). | Gedung non-peminjaman (C, D, F) tidak dapat dipilih; lantai dan hasil pencarian ruangan tersaring akurat. | **PASS** |
| **TC-06** | Mind Mapping Jadwal (`FE`) | Component / Integration | Business Logic & Conflict Handling | Vitest (`App.test.tsx`) | Penempatan MK 5 SKS di Pos 4 memicu modal konfirmasi jam istirahat (opsi *Pecah 3+2 SKS* atau *Tabrak Istirahat 1 SKS*), serta pembatasan menu `sarpras` vs `super_admin`. | Opsi pecah menghasilkan segmen `(1/2) Terpisah` & `(2/2) Terpisah`; opsi tabrak menghasilkan `rowspan=5`; `sarpras` diblokir dari `/admin/users`. | **PASS** |
| **TC-07** | Normalisasi Akademik (`BE`) | Unit Test | Functional & Boundary Clamping | Pest Unit (`CourseNormalizerTest.php`) | Uji murni `CourseNormalizer`: trim/uppercase kode dosen, `normalizeSks` (`8` -> `6`, `-2` -> `0`, non-angka -> `0`), `normalizeProdi`, `normalizeKebutuhanRuang`, `splitCombinedClasses`. | Semua input ternormalisasi konsisten tanpa ketergantungan database atau boot framework. | **PASS** |
| **TC-08** | Kalkulator Slot Waktu (`BE`) | Unit Test | Functional & Scheduling Rules | Pest Unit (`TimeSlotCalculatorTest.php`) | Uji `TimeSlotCalculator` terhadap `PengaturanWaktu`: jumlah Pos hari biasa (`12`) vs Jumat (`11`), slot istirahat (`buildDaySlots`), dan validasi rentang segmen melintasi jam istirahat (`getSegmentVisualSpan`). | Jumat memiliki 5 Pos pagi + istirahat `11:10 - 13:00` + 6 Pos siang; penempatan melintasi istirahat tanpa `includeBreak` ditolak (`valid = false`). | **PASS** |
| **TC-09** | Navigasi & Matriks Jadwal (`FE`) | System / E2E UI | UI, Navigation & Business Workflow | Playwright (`foundation.spec.ts`) | Boot SPA production preview (`localhost:4173`), uji rute `/unknown` (404), navigasi `/admin/dosen` ke Matriks Mind Mapping 37 Ruangan, picu konflik slot (floating rejection alert), dan pecah MK 5 SKS di jam istirahat. | Tidak ada request eksternal pihak ketiga, floating rejection alert tampil, dialog `"Pilih Penanganan Jam Istirahat"` memecah MK menjadi `(1/2)` dan `(2/2) Terpisah`. | **PASS** |
| **TC-10** | Login UI & Validasi (`FE`) | System / E2E UI | Negative Validation & Usability | Playwright (`auth-and-loans.spec.ts`) | Buka `/login`, klik `Masuk` saat kosong, isi password dan klik tombol toggle visibilitas sandi, serta klik `Login dengan Google`. | Muncul alert `"Masukkan alamat email yang valid."` dan `"Kata sandi wajib diisi."`, tipe input berubah `password` -> `text`, dan muncul notifikasi status Google login. | **PASS** |
| **TC-11** | Login Flow & RBAC Browser (`FE`) | System / E2E UI | Security / Authentication & RBAC | Playwright (`auth-and-loans.spec.ts`) | Login melalui form `/login` (mock CSRF + `/api/v1/auth/login` + `/api/v1/auth/me` role `student`), verifikasi redirect ke beranda mahasiswa, lalu akses `/admin/dosen`. | Redirect ke `/` menampilkan portal mahasiswa (`FRIDAY` / `Halo, Alya Rahmadani`); akses ke `/admin/dosen` diblokir dengan `"Akses tidak diizinkan"`. | **PASS** |
| **TC-12** | Peminjaman Ruangan Browser (`FE`) | System / E2E UI | UI Interaction & Floor Switching | Playwright (`auth-and-loans.spec.ts`) | Buka `/peminjaman-ruangan`, klik `Gedung B` pada peta SVG kampus, klik tombol `Lihat Ruangan (Gedung B)`, lalu pindah ke tab `Lantai 3`. | Daftar ruangan Gedung B Lantai 2 muncul, lalu berganti ke Lantai 3 tanpa reload halaman. | **PASS** |
| **TC-13** | Isolasi & Health API (`BE`) | Integration / Config | Reliability & Environment Safety | Pest Feature (`FoundationHealthTest.php`) | Uji `GET /up` dan mekanisme guard `Tests\TestCase` saat `APP_ENV=production`, `DB_CONNECTION=sqlite`, `DB_DATABASE=friday_dev`, atau `DB_URL` terisi. | `GET /up` mengembalikan `200 OK`; konfigurasi tidak aman melempar `RuntimeException` sebelum menyentuh database. | **PASS** |
| **TC-14** | REST API Kontrak & Keamanan (`BE`) | API Integration | Security, RBAC & Negative/Positive API | Postman (`FRIDAY-API.postman_collection.json`) | Uji end-to-end via Postman Runner: `/up`, `/sanctum/csrf-cookie`, login negatif tanpa `Origin` (`400`), email invalid (`422`), register domain `@gmail.com` (`422`), login `super_admin` (`200`), cek `/facilities/*`, tolak peminjaman oleh `super_admin` (`403`), CRUD dosen (`201` / `422` duplikat / `200` delete), `/jadwal`, dan `/auth/logout` (`204`). | Semua skrip assertion `pm.test(...)` tersedia dan tervalidasi skema JSON-nya (dijalankan terhadap server `localhost:8000` + MySQL aktif). | **READY** *(Koleksi & Environment siap dijalankan)* |
| **TC-15** | Suite Integrasi DB Laravel (`BE`) | API Integration (DB) | End-to-End Backend Persistence | Pest Feature (`BE/tests/Feature/*`) | Pengujian transaksi database MySQL `friday_test` pada modul Auth, Facilities, Loans, Academic, dan Scheduling. | Seluruh test lulus di CI Ubuntu dengan MySQL 8.4 aktif (`friday_test`). | **BLOCKED LOKAL** *(MySQL lokal nonaktif; berjalan di CI)* |

---

## 3. Tutorial Instalasi & Penggunaan Alat Testing

### 3.1 Vitest + Testing Library (Unit & Component Test Frontend)
Vitest dan React Testing Library sudah terpasang sebagai `devDependencies` di `FE/package.json`.

1. Masuk ke direktori frontend:
   ```powershell
   cd FE
   ```
2. Jalankan seluruh unit & component test sekali jalan:
   ```powershell
   npm test
   ```
3. Jalankan satu file test tertentu (misal modul auth):
   ```powershell
   npm test -- src/features/auth/auth.test.tsx
   ```
4. Jalankan pemeriksaan menyeluruh (TypeScript `tsc --noEmit`, ESLint `--max-warnings=0`, Prettier, dan Vitest):
   ```powershell
   npm run check
   ```

---

### 3.2 Playwright (Otomasi Test Tampilan / Browser E2E)
Playwright (`@playwright/test`) menguji hasil build produksi (`npm run preview` pada port `4173`) menggunakan browser Chromium nyata dengan mocking API boundary sehingga berjalan tanpa memerlukan server backend aktif.

1. Pastikan berada di direktori `FE/`.
2. Jika baru pertama kali di mesin baru, instal browser Chromium Playwright:
   ```powershell
   npx playwright install chromium
   ```
3. Jalankan build sekaligus seluruh skenario E2E (`FE/e2e/*.spec.ts`):
   ```powershell
   npm run test:e2e
   ```
4. *(Opsional)* Mode interaktif UI Playwright untuk debugging visual langkah demi langkah:
   ```powershell
   npx playwright test --ui
   ```
5. *(Opsional)* Jika terjadi kegagalan, lihat trace rekaman browser dengan:
   ```powershell
   npx playwright show-trace test-results/<nama-folder-test>/trace.zip
   ```

---

### 3.3 Pest PHP & Laravel Pint (Unit & API Test Backend)
Backend menggunakan **Pest PHP 5** dan **Laravel Pint** untuk pemeriksaan gaya kode.

1. Masuk ke direktori backend:
   ```powershell
   cd BE
   ```
2. Jalankan pemeriksaan gaya kode (Pint):
   ```powershell
   php vendor/laravel/pint/builds/pint --test
   ```
3. Jalankan **Pure Unit Tests** (tanpa butuh database MySQL):
   ```powershell
   php vendor/pestphp/pest/bin/pest tests/Unit
   ```
4. Jalankan **Full Test Suite** (Unit + Feature DB — membutuhkan MySQL aktif dengan skema `friday_test` yang sudah dimigrasi sesuai `BE/.env.testing`):
   ```powershell
   php artisan migrate --env=testing --force
   composer test
   ```

---

### 3.4 Postman (Pengujian REST API)
Koleksi dan environment siap pakai tersedia secara lokal di folder `docs/testing/postman/`:
- Collection: [FRIDAY-API.postman_collection.json](file:///d:/Documents/Project/F.R.I.D.A.Y/docs/testing/postman/FRIDAY-API.postman_collection.json)
- Environment: [FRIDAY-Local.postman_environment.json](file:///d:/Documents/Project/F.R.I.D.A.Y/docs/testing/postman/FRIDAY-Local.postman_environment.json)

**Langkah Menjalankan di Postman:**
1. Jalankan MySQL lokal dan server backend Laravel di direktori `BE/`:
   ```powershell
   cd BE
   php artisan migrate --seed
   composer run dev
   ```
   Server akan aktif pada `http://localhost:8000` (seeder `AdminUserSeeder` membuat akun `admin@upi.edu` dengan kata sandi `password123` serta domain `upi.edu`).
2. Buka aplikasi **Postman Desktop**.
3. Klik **Import**, lalu pilih kedua file JSON dari `docs/testing/postman/`.
4. Pada pojok kanan atas Postman, pilih Environment **`FRIDAY Local`**.
5. Buka tab Collection **`F.R.I.D.A.Y UPI Kampus Cibiru REST API`**, klik **`Run`** (**Collection Runner**).
6. Pastikan urutan folder dari `01 - Health & CSRF` sampai `05 - Session Cleanup` tercentang, lalu klik **`Run F.R.I.D.A.Y...`**.
7. Request **`Fetch Sanctum CSRF Cookie`** otomatis membaca cookie `XSRF-TOKEN` dan menyimpannya ke variabel `{{xsrf_token}}` agar request `POST/DELETE` berikutnya lolos proteksi CSRF Laravel Sanctum.

---

### 3.5 GitHub Actions (Pipeline CI Otomatis)
Konfigurasi CI berada di [.github/workflows/ci.yml](file:///d:/Documents/Project/F.R.I.D.A.Y/.github/workflows/ci.yml) dengan pemicu `push` (`main`, `Develop`, `auth`), `pull_request`, dan `workflow_dispatch`. Pipeline terdiri dari 3 *jobs* paralel:
1. **`frontend-unit`**: Menjalankan `npm ci` dan `npm run check` (TypeScript, ESLint, Prettier, Vitest) di `FE/`.
2. **`frontend-e2e`**: Menginstal Chromium Playwright dan menjalankan `npm run test:e2e` di `FE/`, serta mengunggah artefak `FE/test-results/` jika ada kegagalan.
3. **`backend-tests`**: Menyalakan layanan `mysql:8.4` (`friday_test`), menyiapkan `.env.testing`, menjalankan migrasi, memeriksa formatting via `composer run format:check`, dan menjalankan seluruh suite `composer test` (Unit + Feature) di `BE/`.

---

## 4. Hasil Pengujian Aktual

Seluruh pengujian di bawah ini dijalankan langsung pada workspace lokal sebelum penyusunan laporan:

| Kategori Uji | Perintah yang Dijalankan | Hasil Aktual | Rincian Output |
| :--- | :--- | :--- | :--- |
| **FE TypeScript Check** | `npm run typecheck` (`FE/`) | **PASS** | Exit code `0`, 0 error tipe TypeScript. |
| **FE ESLint** | `npm run lint` (`FE/`) | **PASS** | Exit code `0`, `--max-warnings=0` terpenuhi. |
| **FE Prettier (File Diubah)** | `npx prettier --check e2e/foundation.spec.ts e2e/auth-and-loans.spec.ts` | **PASS** | `All matched files use Prettier code style!` |
| **FE Vitest (Unit & Component)** | `npm test` (`FE/`) | **PASS** | **5 test files passed (5)**, **32 tests passed (32)** dalam `7.06s` (`DesignSystemPage.test.tsx`: 1, `jadwal.test.tsx`: 12, `auth.test.tsx`: 7, `PeminjamanRuanganPage.test.tsx`: 5, `App.test.tsx`: 7). |
| **FE Playwright (UI E2E)** | `npm run test:e2e` (`FE/`) | **PASS** | Build Vite sukses (`996ms`), **4 passed (6.3s)** menggunakan 4 workers (`foundation.spec.ts`: 1 skenario lengkap, `auth-and-loans.spec.ts`: 3 skenario Auth, RBAC, & Peminjaman Ruangan). |
| **BE Laravel Pint** | `php vendor/laravel/pint/builds/pint --test tests/Unit/CourseNormalizerTest.php tests/Unit/TimeSlotCalculatorTest.php` | **PASS** | `{"tool":"pint","result":"passed"}` |
| **BE Pest Unit & Health** | `php vendor/pestphp/pest/bin/pest tests/Unit tests/Feature/FoundationHealthTest.php` | **PASS** | **16 passed (51 assertions)** dalam `1.39s` (`CourseNormalizerTest`: 7, `TimeSlotCalculatorTest`: 4, `FoundationHealthTest`: 5). |
| **BE Pest DB Feature Suites** | `php vendor/pestphp/pest/bin/pest tests/Feature/CampusFacilitiesSeederTest.php --bail` | **ERROR (Blocker Lingkungan)** | Gagal koneksi ke MySQL lokal `127.0.0.1:3306` (`SQLSTATE[HY000] [2002] No connection could be made because the target machine actively refused it`). |
| **Postman Collection & Env** | Validasi skema JSON via PowerShell `ConvertFrom-Json` | **VALID** | Kedua file JSON (`FRIDAY-API.postman_collection.json` & `FRIDAY-Local.postman_environment.json`) valid dan siap di-import ke Postman Runner. |

### Cuplikan Log Output Aktual

```text
> friday-frontend@0.0.0 test
> vitest run

 ✓ src/shared/jadwal/jadwal.test.tsx (12 tests) 255ms
 ✓ src/features/design-system/DesignSystemPage.test.tsx (1 test) 120ms
 ✓ src/features/auth/auth.test.tsx (7 tests) 733ms
 ✓ src/features/mahasiswa/PeminjamanRuanganPage.test.tsx (5 tests) 1179ms
 ✓ src/app/App.test.tsx (7 tests) 2224ms

 Test Files  5 passed (5)
      Tests  32 passed (32)
   Duration  7.06s
```

```text
Running 4 tests using 4 workers

  ok 1 [chromium] › e2e\auth-and-loans.spec.ts:16:1 › login page validates empty inputs, toggles password visibility, and shows Google login notice (1.4s)
  ok 2 [chromium] › e2e\auth-and-loans.spec.ts:106:1 › student navigates 2-step campus map and floor plan tabs in Peminjaman Ruangan (1.5s)
  ok 4 [chromium] › e2e\auth-and-loans.spec.ts:53:1 › student logs in through Sanctum flow and is blocked from admin routes (RBAC) (1.5s)
  ok 3 [chromium] › e2e\foundation.spec.ts:3:1 › the built SPA boots and handles navigation without a backend (2.9s)

  4 passed (6.3s)
```

```text
   PASS  Tests\Unit\CourseNormalizerTest (7 tests)
   PASS  Tests\Unit\TimeSlotCalculatorTest (4 tests)
   PASS  Tests\Feature\FoundationHealthTest (5 tests)

  Tests:    16 passed (51 assertions)
  Duration: 1.39s
```

---

## 5. Analisis Kegagalan (*Failure Analysis*)

Selama proses pengujian otomatis dilakukan, ditemukan beberapa kegagalan nyata (*actual failures*) yang berhasil diidentifikasi akar masalahnya (*root cause*) dan ditangani sebagai berikut:

### Kasus 1: Kegagalan Playwright E2E pada `foundation.spec.ts` (Cross-Origin Referer & Perubahan UI Dialog)
* **Gejala Kegagalan:**
  1. Saat pertama kali dijalankan, `foundation.spec.ts` gagal pada baris 63 dengan error:
     `Locator: getByRole('heading', { name: 'Kelola Dosen' }) — Expected: visible — element(s) not found`. Dari `error-context.md`, browser ternyata menampilkan halaman **"Akses tidak diizinkan"** (`UnauthorizedPage`).
  2. Setelah bug otorisasi mock diperbaiki, test kembali gagal pada baris 93:
     `Locator: getByRole('heading', { name: 'Pecah Mata Kuliah di Jam Istirahat?' }) — element(s) not found`.
* **Akar Masalah (*Root Cause*):**
  1. Konfigurasi `FE/.env` mendefinisikan `VITE_API_ORIGIN=http://localhost:8000`, sedangkan server preview Playwright berjalan di `http://localhost:4173`. Karena permintaan ke `/api/v1/auth/me` bersifat *cross-origin*, kebijakan browser default (`strict-origin-when-cross-origin`) **memangkas path URL pada header `Referer`** menjadi hanya `http://localhost:4173/`. Akibatnya pengecekan `referer.includes('/admin')` di mock test selalu bernilai `false`, sehingga mock selalu mengembalikan `role: 'student'` dan memicu proteksi RBAC pada halaman `/admin/dosen`. Selain itu, pengecekan `url.origin !== expectedOrigin` ikut menandai `http://localhost:8000/api/v1/...` sebagai request eksternal yang tidak diizinkan.
  2. Pada pembaruan fitur Mind Mapping Jadwal, judul dialog konfirmasi jam istirahat di aplikasi sudah diperbarui menjadi **`Pilih Penanganan Jam Istirahat`** (mendukung opsi *Pecah* dan *Tabrak Istirahat*), tetapi skrip E2E lama masih mencari heading lama.
* **Solusi & Hasil Verifikasi:**
  - Mengubah mock `/api/v1/auth/me` pada [foundation.spec.ts](file:///d:/Documents/Project/F.R.I.D.A.Y/FE/e2e/foundation.spec.ts) untuk memeriksa `new URL(page.url()).pathname.startsWith('/admin')` dan mengizinkan origin lokal API `http://localhost:8000` hanya untuk path `/api/` dan `/sanctum/`.
  - Memperbarui ekspektasi heading dialog menjadi `Pilih Penanganan Jam Istirahat`.
  - Setelah diperbaiki, seluruh 4 test Playwright lulus (`4 passed in 6.3s`).

### Kasus 2: Strict Mode Violation pada `auth-and-loans.spec.ts` (Duplikasi Heading `Peminjaman Ruangan`)
* **Gejala Kegagalan:**
  Playwright menolak locator `page.getByRole('heading', { level: 2, name: 'Peminjaman Ruangan' })` dengan pesan `strict mode violation: resolved to 2 elements` (ditemukan di `<header class="mhs-header">` dan `<main>`).
* **Akar Masalah:**
  Layout mahasiswa merender judul halaman pada komponen header/banner atas sekaligus pada heading konten utama `<main>`.
* **Solusi & Hasil Verifikasi:**
  Mempersempit cakupan locator menjadi `page.getByRole('main').getByRole('heading', { level: 2, name: 'Peminjaman Ruangan' })` agar deterministik dan bebas ambiguitas.

### Kasus 3: Kegagalan Koneksi MySQL pada Pest Feature Tests (`SQLSTATE[HY000] [2002]`)
* **Gejala Kegagalan:**
  Menjalankan `composer test` secara penuh pada lingkungan lokal memicu error `PDOException: SQLSTATE[HY000] [2002] No connection could be made because the target machine actively refused it`.
* **Akar Masalah:**
  Layanan MySQL lokal pada port `3306` sedang dalam keadaan tidak aktif, sedangkan [TestCase.php](file:///d:/Documents/Project/F.R.I.D.A.Y/BE/tests/TestCase.php) menerapkan *guard* keamanan yang secara eksplisit melarang penggunaan SQLite (`DB_CONNECTION=sqlite`) atau skema development (`friday_dev`) demi menjaga kesesuaian perilaku query MySQL produksi.
* **Solusi & Mitigasi:**
  1. Menambahkan suite **Pure Unit Tests** di [CourseNormalizerTest.php](file:///d:/Documents/Project/F.R.I.D.A.Y/BE/tests/Unit/CourseNormalizerTest.php) dan [TimeSlotCalculatorTest.php](file:///d:/Documents/Project/F.R.I.D.A.Y/BE/tests/Unit/TimeSlotCalculatorTest.php) serta mendaftarkan testsuite `Unit` di [phpunit.xml](file:///d:/Documents/Project/F.R.I.D.A.Y/BE/phpunit.xml) agar logika domain backend tetap dapat diuji cepat tanpa memerlukan server MySQL aktif.
  2. Menyediakan kontainer layanan `mysql:8.4` (`friday_test`) secara otomatis di pipeline GitHub Actions ([ci.yml](file:///d:/Documents/Project/F.R.I.D.A.Y/.github/workflows/ci.yml)) sehingga seluruh suite `Feature` dan `Unit` berjalan tuntas pada setiap push/PR.

### Kasus 4: Kegagalan `prettier --check .` pada Checkout Windows (CRLF vs LF)
* **Gejala Kegagalan:**
  Menjalankan `npm run check` pada Windows melaporkan `[warn] Code style issues found in 89 files` saat tahap `prettier --check .`, meskipun `typecheck` dan `lint` bersih tanpa warning.
* **Akar Masalah:**
  Konfigurasi [FE/.prettierrc.json](file:///d:/Documents/Project/F.R.I.D.A.Y/FE/.prettierrc.json) menetapkan `"endOfLine": "lf"`, sedangkan Git pada Windows secara default melakukan checkout file teks dengan akhiran baris `CRLF` (`core.autocrlf=true`).
* **Mitigasi:**
  - File baru dan file yang diubah (`e2e/*.spec.ts`) diformat eksplisit dengan Prettier sehingga lolos `prettier --check`.
  - Di lingkungan Linux CI (`ubuntu-latest`), checkout menghasilkan akhiran `LF` sehingga `npm run check` dapat lulus tanpa mengubah 89 file lain di luar cakupan tugas.

### Kasus 5: Penolakan Autentikasi API di Postman Tanpa Header `Origin` & `X-XSRF-TOKEN`
* **Gejala (Berdasarkan Middleware `spa.session`):**
  Memanggil `POST /api/v1/auth/login` secara langsung tanpa header `Origin`/`Referer` SPA yang terdaftar akan ditolak dengan status `400 Bad Request` (`"code": "invalid_request_context"`), dan mutasi terautentikasi tanpa header `X-XSRF-TOKEN` akan ditolak oleh proteksi CSRF Laravel Sanctum.
* **Solusi di Postman Collection:**
  Collection [FRIDAY-API.postman_collection.json](file:///d:/Documents/Project/F.R.I.D.A.Y/docs/testing/postman/FRIDAY-API.postman_collection.json) menyertakan skenario negatif untuk memverifikasi guard keamanan tersebut, lalu menjalankan `GET /sanctum/csrf-cookie` terlebih dahulu dan menyalin cookie `XSRF-TOKEN` ke variabel `{{xsrf_token}}` menggunakan `pm.cookies.get('XSRF-TOKEN')`.

---

## 6. Catatan Penyimpanan Lokal & Export Dokumen

* **Status Git:** Seluruh dokumen laporan dan koleksi Postman di folder `docs/testing/` disimpan **secara lokal** sesuai permintaan dan belum di-*commit* maupun di-*push* ke GitHub.
* **Cara Export ke PDF / Word:**
  - **Menggunakan VS Code:** Buka file ini, pasang ekstensi *Markdown PDF* (atau *Markdown Preview Enhanced*), klik kanan -> *Markdown PDF: Export (pdf)* / *Export (docx)*.
  - **Menggunakan Pandoc (CLI):**
    ```powershell
    pandoc docs/testing/laporan-pengujian-otomatis.md -o docs/testing/laporan-pengujian-otomatis.docx
    ```
