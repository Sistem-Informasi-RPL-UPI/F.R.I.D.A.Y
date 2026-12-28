# Cakupan SIPPP

SIPPP menggabungkan aplikasi React di `FE/` dan Laravel REST API di `BE/`. Keduanya memiliki instalasi dan lockfile sendiri.

| Area | Cakupan aplikasi |
| --- | --- |
| Identitas | Registrasi, login, reset kata sandi, biodata, akun dan peran, klaim penanggung jawab mata kuliah |
| Akademik | Prodi, dosen, mata kuliah, kelas, slot waktu, matriks jadwal, peta kampus, serta pengajuan perubahan jadwal |
| Fasilitas | Katalog ruangan dan barang, ketersediaan, pengajuan dan riwayat peminjaman, persetujuan dan pengembalian |
| Operasional | Notifikasi, dokumen peminjaman, bukti perubahan jadwal, laporan, dan dua job pemrosesan tenggat |

Laravel menyediakan API di `/api/v1`, bootstrap CSRF di `/sanctum/csrf-cookie`, dan health check di `/up`. Daftar lengkap rute dari kode dapat dibuka dari `BE/` dengan `php artisan route:list --path=api/v1 --no-interaction`. [OpenAPI](api/openapi.yaml) mendokumentasikan sebagian endpoint.

Mulai dari [panduan serah terima](onboarding.md) untuk menjalankan proyek, memeriksa kondisi host, atau mengambil alih operasional.
