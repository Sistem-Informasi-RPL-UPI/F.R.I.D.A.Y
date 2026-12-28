# Serah terima SIPPP

Untuk pengelola berikutnya, mulai dari [README](../README.md), [cakupan aplikasi](scope.md), dan [panduan setup](setup/README.md). Paket source berisi Laravel, React, dua lockfile, migrasi, seeder referensi, tes, dan template environment.

## Inventaris yang diserahkan melalui kanal privat

| Yang diperlukan | Yang harus dikonfirmasi |
| --- | --- |
| GitHub dan Vercel | Pemilik repo, akses admin project, branch yang dilacak, serta akses untuk rollback deployment |
| Backend | Host, setelan HTTPS dan ingress, konfigurasi runtime, serta `APP_KEY` instalasi lama |
| MySQL dan penyimpanan | Akses terbatas, prosedur backup dan pemulihan, serta volume `storage/app/private` dan `storage/app/public` |
| Email dan scheduler | Pengirim SMTP terverifikasi dan satu runner aktif untuk Laravel Scheduler |
| Administrasi kampus | Pemilik akun Admin Utama dan daftar prodi, gedung, ruangan, serta slot yang disetujui |

Simpan kredensial dan backup melalui mekanisme privat yang disepakati. File `.env` aktif, database, upload, dan riwayat Git berada di luar paket source.

## Urutan pengambilalihan

1. Ikuti [setup lokal](setup/README.md). Untuk pengembangan, sediakan `friday_dev` dan `friday_test` yang sudah dipisahkan.
2. Untuk staging atau produksi, pilih [topologi API](../README.md#panduan-deployment-produksi) dan salin konfigurasi privat melalui pengaturan host. Setel variabel Frontend untuk tiap environment Vercel sebelum membangun branch.
3. Pada instalasi lama, snapshot database dan volume, cek migrasi yang tertunda, serta pertahankan `APP_KEY`. Pada instalasi baru, jalankan migrasi dahulu, lalu seed referensi yang disetujui dan buat Admin Utama melalui perintah bootstrap.
4. Catat deployment aktif dan URL staging. Jalankan pemeriksaan di bawah sebelum mengganti domain pengujian. Gunakan deployment sebelumnya untuk rollback aplikasi. Perlakukan pemulihan database dan file sebagai langkah tersendiri sesuai perubahan migrasi.

## Pemeriksaan staging

- [ ] `GET /up` di backend merespons 200. Jadwal publik dan fasilitas memuat JSON melalui URL browser yang digunakan pengguna.
- [ ] `GET /sanctum/csrf-cookie` merespons 204 dan mengirim cookie. Akun uji dapat login, bertahan setelah refresh, dan logout. Uji peran mahasiswa/PJ dan admin yang benar untuk rute masing-masing.
- [ ] Uji alur PJ dan satu siklus peminjaman organisasi. Cek persetujuan admin, notifikasi, serta isi laporan menggunakan fixture atau akun khusus staging.
- [ ] Uji email reset dan buka tautannya. Upload avatar, dokumen peminjaman, serta bukti perubahan jadwal, lalu cek akses sesudah backend di-restart.
- [ ] Pastikan `php artisan schedule:list --no-interaction` menampilkan dua job per jam dan runner mencatat eksekusinya.

Lihat [hasil verifikasi](verification/baseline.md) dan [panduan troubleshooting](setup/troubleshooting.md) saat menilai hasil test. Untuk perubahan berikutnya, gunakan [panduan kontribusi](../CONTRIBUTING.md).
