import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  DoorOpen,
  Globe,
} from 'lucide-react';
import { Link } from 'react-router';

const features = [
  {
    title: 'Pemetaan Jadwal Perkuliahan',
    description: 'Generator jadwal otomatis dan interaktif.',
    Icon: CalendarDays,
  },
  {
    title: 'Peminjaman Ruangan & Fasilitas',
    description: 'Reservasi ruangan dengan mudah.',
    Icon: DoorOpen,
  },
  {
    title: 'Monitoring & Persetujuan',
    description: 'Lacak dan kelola pengajuan secara real-time.',
    Icon: BarChart3,
  },
  {
    title: 'Akses Publik',
    description: 'Peta jadwal perkuliahan untuk seluruh civitas.',
    Icon: Globe,
  },
];

const developers = [
  { name: 'Moch. Yussar Rizky', nim: '2403195' },
  { name: 'Febriansyah Nugraha', nim: '2408163' },
  { name: 'Adzril Ilham Ramadhan', nim: '2401263' },
  { name: 'Ilyassa Putra', nim: '2402741' },
  { name: 'Raden Hamizan Rizky Kusuma', nim: '2403657' },
  { name: 'Muhammad Ihsan Ansori', nim: '2400409' },
];

export function AboutPage() {
  return (
    <main className="login-about">
      <div className="login-about__inner">
        <header className="login-about__header">
          <h1 className="login-about__title">About &amp; Credits</h1>
          <Link className="login-about__back" to="/login">
            <ArrowLeft size={17} aria-hidden="true" />
            Kembali ke halaman masuk
          </Link>
        </header>

        <section className="login-about__intro">
          <img src="/images/Logo%20SIPPP%20(biru).png" alt="SIPPP" />
          <div>
            <h2>Tentang SIPPP</h2>
            <p className="login-about__description">
              Sistem Informasi Pemetaan, Penjadwalan Perkuliahan dan Peminjaman
              Fasilitas (SIPPP) adalah aplikasi berbasis web yang memudahkan
              sivitas akademika memetakan jadwal perkuliahan dan mengelola
              peminjaman ruangan serta fasilitas kampus secara real-time.
            </p>
          </div>
        </section>

        <section>
          <h2>Fitur Unggulan</h2>
          <ul className="login-about__features">
            {features.map(({ title, description, Icon }) => (
              <li key={title}>
                <Icon size={22} aria-hidden="true" />
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Developer</h2>
          <p className="login-about__subtitle">
            Mahasiswa Rekayasa Perangkat Lunak
          </p>
          <ul className="login-about__developers">
            {developers.map(({ name, nim }) => (
              <li key={nim}>
                <h3>{name}</h3>
                <p>NIM {nim}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
