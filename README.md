# F.R.I.D.A.Y — UPI Kampus Cibiru

**F.R.I.D.A.Y** adalah sistem informasi berbasis web untuk lingkungan **UPI Kampus Cibiru** yang mengintegrasikan layanan akademik, peminjaman fasilitas, dan visualisasi jadwal perkuliahan. Aplikasi ini dibangun dengan arsitektur *decoupled* menggunakan **Laravel REST API (`BE/`)** dan **React SPA (`FE/`)**.

## Fitur Utama

1. **Sistem Informasi Akademik** — Pemantauan data akademik secara terpusat bagi mahasiswa dan admin.
2. **Peminjaman Fasilitas** — Sistem *booking* ruangan dan inventaris kampus untuk mencegah bentrok jadwal.
3. **Mind Mapping Jadwal** — Visualisasi jadwal perkuliahan interaktif menggunakan `@xyflow/react` agar alur jadwal lebih mudah dipahami.

---

## Daftar Isi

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

*(Opsional, hanya untuk lokal)* isi data awal termasuk akun admin dev:

```bash
php artisan db:seed --no-interaction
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

Salin `.env.example` ke `.env` jika perlu override URL API (default: `http://localhost:8000`):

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

File [BE/Dockerfile.vercel](BE/Dockerfile.vercel) sudah disiapkan berbasis `php:8.5-apache` lengkap dengan ekstensi `pdo_mysql`, `bcmath`, `mod_rewrite`, *opcache*, serta *environment* produksi (`APP_ENV=production`, `APP_DEBUG=false`, `LOG_CHANNEL=stderr`, `TRUSTED_PROXIES=*`).

- Atur **Root Directory** platform container ke `BE/`.
- Gunakan Dockerfile: `Dockerfile.vercel`.
- Container mendengarkan port dari variabel `PORT` (default `80`).
- Masukkan seluruh environment variable produksi melalui dashboard platform (jangan commit `.env`).

#### Opsi B — Deploy di VPS / Server Tradisional

1. Pastikan web server (Apache/Nginx) mengarahkan **document root** ke `BE/public`.
2. Install dependency produksi tanpa paket dev:
   ```bash
   cd BE
   composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader
   ```
3. Pastikan folder `storage/` dan `bootstrap/cache/` dapat ditulis oleh user web server (mis. `www-data`).
4. Buat `.env` dari `.env.example` dan generate `APP_KEY` satu kali:
   ```bash
   cp .env.example .env
   php artisan key:generate --no-interaction
   ```
5. Jalankan optimasi cache Laravel setelah semua env selesai diatur:
   ```bash
   composer run prepare-production
   ```

#### Environment Variables Backend (Produksi)

| Variabel | Contoh Nilai Produksi | Keterangan |
| :--- | :--- | :--- |
| `APP_ENV` | `production` | Wajib `production` |
| `APP_DEBUG` | `false` | Wajib `false` agar error tidak bocor |
| `APP_KEY` | `base64:...` | Hasil `php artisan key:generate`, simpan dengan aman |
| `APP_URL` | `https://api.domain-kamu.ac.id` | URL publik Backend (HTTPS) |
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
| `SESSION_SAME_SITE` | `lax` | Gunakan `lax` untuk *same-origin* / satu domain utama; `none` hanya jika beda domain penuh (wajib HTTPS) |
| `SESSION_DOMAIN` | `null` atau `.domain-kamu.ac.id` | Isi `.domain-kamu.ac.id` jika FE & BE beda subdomain |
| `FRONTEND_URL` | `https://app.domain-kamu.ac.id` | URL publik Frontend |
| `SANCTUM_STATEFUL_DOMAINS` | `app.domain-kamu.ac.id` | Daftar domain FE **tanpa** `https://` (pisahkan dengan koma) |
| `CORS_ALLOWED_ORIGINS` | `https://app.domain-kamu.ac.id` | Daftar origin FE lengkap dengan `https://` (pisahkan dengan koma, jangan gunakan `*`) |
| `UNIVERSITY_EMAIL_DOMAINS` | `upi.edu,student.upi.edu` | Domain email kampus yang diizinkan |
| `IDENTITY_BOOTSTRAP_ENABLED` | `false` | Aktifkan `true` **sementara** hanya saat membuat Admin Utama pertama |
| `TRUSTED_PROXIES` | `*` | Diperlukan jika Backend berjalan di belakang reverse proxy / load balancer / Vercel |
| `FILESYSTEM_DISK` | `local` | Disk penyimpanan file (sesuaikan bila memakai cloud storage) |

#### Migrasi, Seed Data Referensi, & Bootstrap Admin Utama

Jalankan perintah berikut dari direktori `BE/` setelah database produksi siap:

```bash
# 1. Jalankan migrasi tabel
php artisan migrate --force --no-interaction

# 2. (Opsional) Isi data referensi kampus & slot waktu
php artisan db:seed --class=CampusFacilitiesSeeder --force --no-interaction
php artisan db:seed --class=TimeSlotSeeder --force --no-interaction
```

> **Penting:** Jangan jalankan `AdminUserSeeder` atau `DatabaseSeeder` di produksi. `AdminUserSeeder` memang akan menolak berjalan saat `APP_ENV=production`.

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

#### Opsi A — Deploy di Vercel (menggunakan `FE/vercel.json`)

1. Set **Root Directory** project di Vercel ke `FE/`.
2. Framework preset: **Vite** (`npm ci` / `npm run build`, output directory `dist`).
3. Periksa [FE/vercel.json](FE/vercel.json):
   ```json
   {
     "$schema": "https://openapi.vercel.sh/vercel.json",
     "rewrites": [
       {
         "source": "/api/:path*",
         "destination": "https://<DOMAIN_BACKEND_KAMU>/api/:path*"
       },
       {
         "source": "/sanctum/:path*",
         "destination": "https://<DOMAIN_BACKEND_KAMU>/sanctum/:path*"
       },
       {
         "source": "/(.*)",
         "destination": "/index.html"
       }
     ]
   }
   ```
   Ganti `<DOMAIN_BACKEND_KAMU>` dengan URL publik Backend yang aktif (saat ini masih mengarah ke URL preview).
   Dengan skema *rewrite* ini, browser menganggap Frontend dan API berada di *same-origin*, sehingga cookie autentikasi jauh lebih stabil.
4. Jika memakai rewrite same-origin di Vercel, **biarkan `VITE_API_ORIGIN` kosong** agar frontend otomatis memakai `window.location.origin`.

#### Opsi B — Deploy di Static Hosting Lain (Nginx, Apache, Netlify, Cloudflare Pages)

1. Build aplikasi:
   ```bash
   cd FE
   npm ci
   npm run build
   ```
2. Jika Frontend **tidak** memakai proxy/rewrite `/api/*` ke Backend, set environment variable saat build:
   ```bash
   VITE_API_ORIGIN=https://api.domain-kamu.ac.id
   ```
   > `VITE_API_ORIGIN` harus berupa **origin saja** (protokol + host, **tanpa** path seperti `/api`). Nilai ini bersifat publik karena ikut ter-bundle ke browser; jangan pernah menaruh secret di file `.env` frontend.
3. Unggah isi folder `FE/dist/` ke server/hosting.
4. Konfigurasikan **SPA fallback** agar semua route selain file statis mengarah ke `/index.html`. Contoh untuk Nginx:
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

---

### 4. Troubleshooting Umum

| Masalah | Penyebab Umum & Solusi |
| :--- | :--- |
| **Error `419 Page Expired` / CSRF mismatch** | Pastikan `SANCTUM_STATEFUL_DOMAINS` memuat domain FE (tanpa `https://`), `TRUSTED_PROXIES=*` aktif jika di belakang proxy, dan `SESSION_SECURE_COOKIE=true` pada HTTPS. |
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
