# SIPPP — UPI Kampus Cibiru

**SIPPP** adalah sistem informasi berbasis web untuk lingkungan **UPI Kampus Cibiru** yang mengintegrasikan layanan akademik, peminjaman fasilitas, dan visualisasi jadwal perkuliahan. Aplikasi ini dibangun dengan arsitektur *decoupled* menggunakan **Laravel REST API (`BE/`)** dan **React SPA (`FE/`)**.

## Fitur Utama

1. **Sistem Informasi Akademik** — Pemantauan data akademik secara terpusat bagi mahasiswa dan admin.
2. **Peminjaman Fasilitas** — Sistem *booking* ruangan dan inventaris kampus untuk mencegah bentrok jadwal.
3. **Mind Mapping Jadwal** — Visualisasi jadwal perkuliahan interaktif menggunakan `@xyflow/react` agar alur jadwal lebih mudah dipahami.

---

## Daftar Isi

- [Serah Terima](docs/onboarding.md)
- [Struktur & Tech Stack](#struktur--tech-stack)
- [Prasyarat](#prasyarat)
- [Menjalankan di Lokal](#menjalankan-di-lokal)
- [Panduan Deployment Produksi](#panduan-deployment-produksi)
  - [1. Deploy Backend (`BE/`)](#1-deploy-backend-be)
  - [2. Deploy Frontend (`FE/`)](#2-deploy-frontend-fe)
  - [3. Verifikasi Setelah Deploy](#3-verifikasi-setelah-deploy)
  - [4. Troubleshooting Umum](#4-troubleshooting-umum)
- [Perintah Penting](#perintah-penting)
- [Catatan Pemeliharaan](#catatan-pemeliharaan)

---

## Struktur & Tech Stack

| Direktori | Tanggung Jawab | Tech Stack |
| :--- | :--- | :--- |
| `BE/` | Backend REST API Laravel independen (prefix `/api/v1`, *health check* `GET /up`) | Laravel 13, PHP 8.5, MySQL 8.4, Sanctum, Fortify, Pest, Pint |
| `FE/` | Frontend SPA statis independen | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, TanStack React Query, `@xyflow/react`, React Router 8, Vitest, Playwright |

> **Independensi Monorepo:** Jalankan `composer` di `BE/` dan `npm` di `FE/`. Keduanya memiliki *manifest* dan *lockfile* terpisah serta tidak membutuhkan *root install*. Folder `docs/` bersifat internal dan **tidak diperlukan** untuk proses deployment.

---

## Prasyarat

- **Backend:** PHP `~8.5.0` (dengan ekstensi `pdo_mysql`, `bcmath`, `mbstring`, `openssl`), Composer 2, dan MySQL 8.4.
- **Frontend:** Node.js `^24.22.1 || ^26.0.0` dan npm `>=11 <13`.

---

## Menjalankan di Lokal

### 1. Backend (`BE/`)

```bash
cd BE
composer install --no-interaction --prefer-dist
```

Salin file konfigurasi jika belum ada:

- **PowerShell:**
  ```powershell
  if (-not (Test-Path .env)) { Copy-Item .env.example .env }
  if (-not (Test-Path .env.testing)) { Copy-Item .env.testing.example .env.testing }
  ```
- **Bash / Linux / macOS:**
  ```bash
  if [ ! -e .env ]; then cp .env.example .env; fi
  if [ ! -e .env.testing ]; then cp .env.testing.example .env.testing; fi
  ```

Generate key (hanya untuk *checkout* baru, jangan regenerate key yang sudah dipakai):

```bash
php artisan key:generate --no-interaction
php artisan key:generate --env=testing --no-interaction
```

Atur koneksi database di `.env` (`friday_dev`) dan `.env.testing` (`friday_test`), lalu jalankan migrasi:

```bash
php artisan migrate --no-interaction
php artisan migrate --env=testing --no-interaction
```

Isi data referensi tanpa akun atau stok contoh:

```bash
php artisan db:seed --no-interaction
```

Untuk demo lokal pada database pengembangan khusus, isi `SEED_ADMIN_PASSWORD` dan `SEED_USER_PASSWORD` di `BE/.env` dengan kata sandi khusus pengembangan. Perintah berikut sudah mencakup data referensi, lalu menambahkan akun contoh dan inventaris. Akun dengan email yang sudah terdaftar dilewati agar profil, peran dan kata sandinya tetap sama.

```bash
php artisan db:seed --class=DevelopmentSeeder --no-interaction
```

Jalankan server backend di `http://localhost:8000`:

```bash
composer run dev
```

### 2. Frontend (`FE/`)

```bash
cd FE
npm ci
```

Untuk development dengan Laravel di port 8000, salin `.env.example` ke `.env` jika file tujuan belum ada. Atur `VITE_API_ORIGIN=http://localhost:8000` agar browser mengarah ke Laravel. Nilai kosong dipakai untuk hosting dengan proxy same-origin.

```bash
cp .env.example .env
```

Jalankan server frontend di `http://localhost:5173`:

```bash
npm run dev
```

---

## Panduan Deployment Produksi

Aplikasi menggunakan **Sanctum SPA Cookie Authentication** (CSRF cookie + session cookie + CORS ber-kredensial). Karena itu, konfigurasi domain, HTTPS, cookie, dan proxy sangat penting agar login dan request API berjalan lancar.

### 1. Deploy Backend (`BE/`)

#### Opsi A — Deploy dengan Docker (`BE/Dockerfile.vercel`)

File [BE/Dockerfile.vercel](BE/Dockerfile.vercel) menggunakan PHP 8.5 Apache dengan `pdo_mysql`, `bcmath` dan `mod_rewrite`. Default produksi mencakup `APP_ENV=production`, `APP_DEBUG=false`, `LOG_CHANNEL=stderr` dan `SESSION_SECURE_COOKIE=true`.

- Atur **Root Directory** platform container ke `BE/`.
- Gunakan Dockerfile: `Dockerfile.vercel`.
- Container mendengarkan port dari variabel `PORT` (default `80`).
- Isi variabel runtime dari [BE/.env.production.example](BE/.env.production.example) melalui pengaturan privat platform. Tambahkan IP/CIDR ingress ke `TRUSTED_PROXIES` jika memakai reverse proxy. Image lama mengasumsikan `*`, sehingga pengaturan proxy ini perlu dicek sebelum redeploy.
- Siapkan penyimpanan persisten dan scheduler sesuai bagian di bawah.

#### Opsi B — Deploy di VPS / Server Tradisional

1. Pastikan web server (Apache/Nginx) mengarahkan **document root** ke `BE/public`.
2. Install dependency produksi tanpa paket dev:
   ```bash
   cd BE
   composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader
   ```
3. Pastikan folder `storage/` dan `bootstrap/cache/` dapat ditulis oleh user web server (mis. `www-data`).
4. Untuk instalasi baru, buat `.env` privat dari template produksi dan generate `APP_KEY` satu kali.
   ```bash
   cp .env.production.example .env
   php artisan key:generate --no-interaction
   ```
   Untuk instalasi yang sudah berjalan, pertahankan `APP_KEY` dan gabungkan perubahan environment ke konfigurasi yang ada.
5. Jalankan optimasi cache Laravel setelah semua variabel runtime terpasang. Untuk container, jalankan langkah cache di runtime/release yang memakai environment tersebut.
   ```bash
   composer run prepare-production
   ```

#### Environment Variables Backend (Produksi)

| Variabel | Contoh Nilai Produksi | Keterangan |
| :--- | :--- | :--- |
| `APP_ENV` | `production` | Wajib `production` |
| `APP_DEBUG` | `false` | Wajib `false` agar error tidak bocor |
| `APP_KEY` | `base64:...` | Hasil `php artisan key:generate`, simpan dengan aman |
| `APP_URL` | `https://app.example.edu` | Origin API yang diakses browser. Isi origin FE untuk same-origin, atau origin API untuk dua subdomain |
| `LOG_CHANNEL` | `stderr` atau `stack` | Gunakan `stderr` untuk container/serverless |
| `DB_CONNECTION` | `mysql` | Driver database |
| `DB_HOST` | `db.host.internal` | Host MySQL produksi |
| `DB_PORT` | `3306` | Port MySQL |
| `DB_DATABASE` | `friday_prod` | Nama database produksi |
| `DB_USERNAME` | `friday_user` | User DB khusus dengan hak terbatas ke skema tersebut |
| `DB_PASSWORD` | `***` | Password DB |
| `SESSION_DRIVER` | `database` | Menggunakan tabel `sessions` |
| `SESSION_COOKIE` | `friday_session` | Nama cookie session |
| `SESSION_SECURE_COOKIE` | `true` | Wajib `true` di HTTPS |
| `SESSION_HTTP_ONLY` | `true` | Lindungi cookie dari akses JS |
| `SESSION_SAME_SITE` | `lax` | Untuk same-origin dan dua subdomain HTTPS dalam domain induk yang sama |
| `SESSION_DOMAIN` | `null` atau `.example.edu` | Kosongkan atau isi `null` untuk same-origin. Isi domain induk bersama untuk dua subdomain |
| `FRONTEND_URL` | `https://app.domain-kamu.ac.id` | URL publik Frontend |
| `SANCTUM_STATEFUL_DOMAINS` | `app.domain-kamu.ac.id` | Daftar domain FE **tanpa** `https://` (pisahkan dengan koma) |
| `CORS_ALLOWED_ORIGINS` | `https://app.domain-kamu.ac.id` | Daftar origin FE lengkap dengan `https://` (pisahkan dengan koma, jangan gunakan `*`) |
| `UNIVERSITY_EMAIL_DOMAINS` | `upi.edu,student.upi.edu` | Domain email kampus yang diizinkan |
| `IDENTITY_BOOTSTRAP_ENABLED` | `false` | Aktifkan `true` **sementara** hanya saat membuat Admin Utama pertama |
| `TRUSTED_PROXIES` | Daftar IP/CIDR ingress | Biarkan kosong jika backend menerima HTTPS langsung. Gunakan `*` hanya jika backend hanya bisa diakses lewat ingress yang membersihkan forwarded headers dari klien |
| `FILESYSTEM_DISK` | `local` | Avatar, dokumen peminjaman, dan bukti perubahan jadwal memakai disk bernama `local` atau `public` |
| `CACHE_STORE` | `database` | Cache dan rate limiter memakai database bersama |
| `MAIL_MAILER` | `smtp` | Registrasi dan reset password memerlukan pengiriman email |
| `MAIL_SCHEME`, `MAIL_HOST`, `MAIL_PORT` | `smtp`, host provider, `587` | Ikuti pengaturan TLS provider. Gunakan `smtps` jika provider memakai TLS langsung |
| `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS` | Kredensial SMTP dan alamat pengirim terverifikasi | Simpan kredensial di environment privat |

#### Penyimpanan File dan Scheduler

- Pasang volume persisten di `/var/www/html/storage/app` untuk container atau pertahankan direktori `BE/storage/app` di luar release pada VPS. Pastikan `private` dan `public` di bawahnya dapat ditulis oleh user web server. Jika ada beberapa replika, semuanya perlu mengakses file yang sama.
- Saat pindah host atau mengganti volume, salin data dari `storage/app/private` dan `storage/app/public` sebelum cutover. Pertahankan struktur direktori dan backup volume bersama database. Sajikan aplikasi dari `BE/public` agar dokumen privat tetap melewati pengecekan akses API.
- Pastikan batas request pada ingress dan host backend cukup untuk dokumen peminjaman 10 MiB dan bukti perubahan jadwal 5 MiB, termasuk overhead multipart. Uji file mendekati batas tersebut lewat URL frontend. Jika backend ditempatkan di Vercel Docker Services, perhitungkan batas request 4,5 MB sebelum memilih host. [Batas Vercel Docker Services](https://changelog.vercel.com/kb/guide/vercel-docker-python-apps)
- Jadwalkan `php artisan schedule:run --no-interaction` setiap menit dari direktori backend, di satu runner dengan environment produksi. Pada VPS gunakan cron. Pada container jalankan scheduler sebagai proses terpisah, misalnya `php artisan schedule:work --no-interaction` dengan restart otomatis.
- Cek `php artisan schedule:list --no-interaction`. Perintah `schedule-changes:process-deadlines` dan `room-loans:process-deadlines` harus terdaftar setiap jam. Pantau hasil eksekusinya dari log scheduler. [Dokumentasi Laravel Scheduler](https://laravel.com/docs/13.x/scheduling)

#### Migrasi, Seed Data Referensi, & Bootstrap Admin Utama

Jalankan perintah berikut dari direktori `BE/` setelah database produksi siap:

```bash
# 1. Jalankan migrasi tabel
php artisan migrate --force --no-interaction

# 2. Setelah data kampus dikonfirmasi, isi prodi, gedung, ruangan dan slot waktu
php artisan db:seed --force --no-interaction
```

Seeder utama hanya menambahkan prodi, gedung dan ruangan dengan kode yang belum ada. Slot waktu diinisialisasi jika tabelnya kosong. Jika hanya sebagian data disetujui, pilih `--class=StudyProgramSeeder`, `--class=CampusFacilitiesSeeder` atau `--class=TimeSlotSeeder` sesuai kebutuhan. Seeder tidak menghapus data demo lama. Gunakan database baru untuk instalasi bersih. Seeder demo dibatasi pada environment `local` dan `testing`.

Untuk membuat akun **Admin Utama (`super_admin`)** pertama kali di produksi:

1. Set sementara `IDENTITY_BOOTSTRAP_ENABLED=true` pada environment produksi (jika memakai cache config, jalankan `php artisan config:clear`).
2. Jalankan command interaktif:
   ```bash
   php artisan app:bootstrap-admin
   ```
3. Ikuti prompt nama, email, dan password admin.
4. **Segera kembalikan** `IDENTITY_BOOTSTRAP_ENABLED=false`, lalu jalankan ulang `composer run prepare-production`.

---

### 2. Deploy Frontend (`FE/`)

Frontend menghasilkan file statis di folder `FE/dist/`.

#### Opsi A — Deploy di Vercel (menggunakan `FE/vercel.mjs`)

1. Set **Root Directory** project di Vercel ke `FE/`.
2. Framework preset: **Vite** (`npm ci` / `npm run build`, output directory `dist`).
3. Pilih satu konfigurasi per environment Vercel sebelum redeploy. Routing dibaca dari [FE/vercel.mjs](FE/vercel.mjs).

   | Mode | Variabel frontend | Konfigurasi backend |
   | :--- | :--- | :--- |
   | Same-origin | Isi `SIPPP_BACKEND_ORIGIN` dengan origin HTTPS upstream backend. Kosongkan `VITE_API_ORIGIN` | Gunakan origin FE untuk `APP_URL` dan `FRONTEND_URL`, host FE untuk `SANCTUM_STATEFUL_DOMAINS`, serta `SESSION_DOMAIN=null` |
   | API langsung | Isi `VITE_API_ORIGIN` dengan origin API HTTPS. Kosongkan `SIPPP_BACKEND_ORIGIN` | Pakai dua subdomain dalam domain induk yang sama, isi `APP_URL` dengan origin API, `FRONTEND_URL` dan `CORS_ALLOWED_ORIGINS` dengan origin FE, stateful domains dengan host FE, serta `SESSION_DOMAIN` dengan domain induk |

   Rewrite same-origin meneruskan `/api/*` dan `/sanctum/*` ke upstream untuk sesi dan CSRF. Gunakan upstream dan database sesuai environment Preview atau Production. Masukkan konfigurasi di Vercel sebelum deployment pertama dengan kode ini. [Dokumentasi konfigurasi Vercel](https://vercel.com/docs/project-configuration/vercel-ts) · [Dokumentasi Laravel Sanctum](https://laravel.com/docs/13.x/sanctum#spa-authentication)

#### Opsi B — Deploy di Static Hosting Lain (Nginx, Apache, Netlify, Cloudflare Pages)

1. Build aplikasi:
   ```bash
   cd FE
   npm ci
   npm run build
   ```
2. Untuk same-origin, teruskan `/api/*` dan `/sanctum/*` ke backend dan biarkan `VITE_API_ORIGIN` kosong saat build. Untuk API langsung pada subdomain satu induk, isi sebelum build.
   ```bash
   VITE_API_ORIGIN=https://api.domain-kamu.ac.id
   ```
   > `VITE_API_ORIGIN` harus berupa **origin saja** (protokol + host, **tanpa** path seperti `/api`). Nilai ini bersifat publik karena ikut ter-bundle ke browser; jangan pernah menaruh secret di file `.env` frontend.
3. Unggah isi folder `FE/dist/` ke server/hosting.
4. Konfigurasikan **SPA fallback** setelah rute API dan Sanctum. Contoh fallback untuk Nginx.
   ```nginx
   location / {
       try_files $uri $uri/ /index.html;
   }
   ```

---

### 3. Verifikasi Setelah Deploy

Lakukan pengecekan cepat berikut setelah kedua aplikasi online:

1. **Backend hidup:** Buka `https://<DOMAIN_BACKEND>/up` — harus mengembalikan HTTP `200`.
2. **CSRF Cookie:** Buka `https://<DOMAIN_FRONTEND>/sanctum/csrf-cookie` (jika same-origin) atau `https://<DOMAIN_BACKEND>/sanctum/csrf-cookie` — harus mengembalikan HTTP `204` dengan header `Set-Cookie`.
3. **Login & Sesi:** Coba login menggunakan akun Admin Utama, refresh halaman, dan pastikan sesi tetap aktif.
4. **Routing SPA:** Buka halaman dalam (mis. `/jadwal` atau route fitur lain) lalu refresh browser — tidak boleh `404`.
5. **Koneksi API:** Pastikan data jadwal/fasilitas termuat tanpa error CORS atau `419` di tab Network DevTools.
6. **Email dan file:** Di staging, terima email reset password dan cek link membuka FE yang benar. Uji upload dan baca kembali avatar, dokumen peminjaman, dan bukti perubahan jadwal setelah restart atau redeploy backend.
7. **Scheduler:** Konfirmasi dua job tenggat tercantum di `schedule:list` dan log runner menunjukkan eksekusi pada jam yang dijadwalkan.

---

### 4. Troubleshooting Umum

| Masalah | Penyebab Umum & Solusi |
| :--- | :--- |
| **Error `419 Page Expired` / CSRF mismatch** | Cek host FE di `SANCTUM_STATEFUL_DOMAINS`, aturan domain cookie, `SESSION_SECURE_COOKIE=true`, penerusan rute Sanctum, dan pengaturan trusted proxy sesuai ingress. |
| **Error CORS di browser** | Pastikan `CORS_ALLOWED_ORIGINS` berisi origin FE persis (lengkap `https://`, tanpa trailing slash). Jangan gunakan `*` karena `supports_credentials` bernilai `true`. |
| **Frontend error `VITE_API_ORIGIN must be a trusted HTTP(S) origin without a path`** | Hapus path di belakang `VITE_API_ORIGIN` (gunakan `https://api.domain.ac.id`, bukan `https://api.domain.ac.id/api`). |
| **Halaman SPA `404` saat di-refresh** | Aktifkan *rewrite* / `try_files` fallback ke `/index.html` di hosting frontend. |
| **Backend `500` saat pertama jalan** | Cek `APP_KEY` sudah terisi, koneksi DB benar, migrasi sudah dijalankan, dan folder `storage/` + `bootstrap/cache/` bisa ditulis. |
| **Perubahan `.env` backend tidak terbaca** | Jalankan `php artisan config:clear`, lalu jalankan ulang `composer run prepare-production`. |

---

## Perintah Penting

### Backend (`BE/`)

| Perintah | Fungsi |
| :--- | :--- |
| `composer run dev` | Jalankan server lokal (`http://localhost:8000`) |
| `composer run check` | Jalankan Pint (`format:check`) dan Pest test secara berurutan |
| `composer test` | Jalankan test suite Pest (membutuhkan DB `friday_test`) |
| `composer run format` | Rapikan format kode PHP dengan Pint |
| `composer run prepare-production` | Cache config, route, dan event untuk produksi |
| `composer check-platform-reqs` | Cek kesesuaian versi PHP & ekstensi |

### Frontend (`FE/`)

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Jalankan server dev Vite (`http://localhost:5173`) |
| `npm run build` | Type-check dan build produksi ke `FE/dist/` |
| `npm run preview` | Preview hasil build di `http://localhost:4173` |
| `npm run check` | Jalankan `typecheck`, `lint`, `format:check`, dan Vitest |
| `npm run test:e2e` | Jalankan Playwright E2E test (port `4173` harus kosong) |

---

## Catatan Pemeliharaan

- **Modul Jadwal React** ([FE/src/shared/jadwal/](FE/src/shared/jadwal/)): gunakan `generateSchedule.ts` untuk algoritma penjadwalan, `placement.ts` untuk validasi slot, dan `store.tsx` untuk perubahan state, undo, serta sinkronisasi. Halaman publik dan admin berbagi logika overlay di [useMatrixOverlay.ts](FE/src/features/jadwal-matriks/hooks/useMatrixOverlay.ts).
- **Modul Penjadwalan Laravel** ([BE/app/Modules/Penjadwalan/Services/](BE/app/Modules/Penjadwalan/Services/)): `CourseSyncService` menyimpan mata kuliah dan segmennya, `JadwalStateBuilder` menyusun respons jadwal. Transaksi tetap dimulai di controller.
- **Modul Perubahan Jadwal** ([BE/app/Modules/ScheduleChanges/Services/](BE/app/Modules/ScheduleChanges/Services/)): query jadwal dan pinjaman ruang dipisahkan dari pemeriksaan bentrok; notifikasi ditangani oleh `ScheduleChangeNotifier`.
- **Urutan CSS Frontend:** pertahankan urutan impor di [FE/src/styles/styles.css](FE/src/styles/styles.css) dan berkas CSS utama tiap portal karena perubahan urutan dapat memengaruhi tampilan.
- **Workspace Aktif:** jangan jalankan ulang perintah instalasi awal (`key:generate` ulang / hapus `.env`) pada workspace yang sudah berjalan agar kunci aplikasi dan database lokal tetap aman.
