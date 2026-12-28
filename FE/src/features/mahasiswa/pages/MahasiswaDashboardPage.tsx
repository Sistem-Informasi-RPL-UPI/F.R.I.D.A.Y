import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Settings,
} from 'lucide-react';
import { Link } from 'react-router';
import { Badge, Button, Card } from '../../../shared/ui';
import { useCurrentUser } from '../../auth';
import { PjClaimForm } from '../../pj';

export function MahasiswaDashboardPage() {
  const { data: user } = useCurrentUser();
  if (!user) return null;
  if (user.role !== 'student')
    return (
      <section className="mhs-hero">
        <div className="mhs-hero__content">
          <h2 className="mhs-hero__title">Halo, {user.name}</h2>
          <Link to="/admin/dashboard">
            <Button variant="secondary">Buka dasbor admin</Button>
          </Link>
        </div>
      </section>
    );
  const assignment = user.active_pj_assignment;
  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
    .format(new Date())
    .toUpperCase();

  if (!assignment) {
    return (
      <div className="pj-page">
        <section className="pj-identity-strip" aria-label="Informasi Mahasiswa">
          <div className="pj-identity-strip__items">
            <div className="pj-identity-chip">
              <span className="pj-identity-chip__label">Nama:</span>
              <span className="pj-identity-chip__value">{user.name}</span>
            </div>
            <div className="pj-identity-chip">
              <span className="pj-identity-chip__label">NIM:</span>
              <span className="pj-identity-chip__value pj-mono">
                {user.nim_nip ?? '-'}
              </span>
            </div>
            <div className="pj-identity-chip">
              <span className="pj-identity-chip__label">Email:</span>
              <span className="pj-identity-chip__value">{user.email}</span>
            </div>
          </div>

          <Badge tone="secondary">Belum Klaim PJ</Badge>
        </section>

        <PjClaimForm />
      </div>
    );
  }

  return (
    <div className="mhs-dashboard mhs-dashboard--pj">
      <section className="mhs-hero">
        <div className="mhs-hero__content">
          <div className="mhs-hero__date">{todayLabel}</div>
          <h2 className="mhs-hero__title">Halo, {user.name}</h2>
          <p className="mhs-hero__subtitle">
            Status PJ Anda aktif. Pantau jadwal kelas dan ajukan perubahan
            ruangan bila diperlukan.
          </p>
        </div>
        <div className="mhs-hero__graphic" aria-hidden="true">
          <div className="mhs-hero__circle">
            <Calendar size={30} strokeWidth={1.8} />
          </div>
        </div>
      </section>

      <Card className="pj-active-course-card">
        <div className="pj-active-course-card__top">
          <div className="pj-active-course-card__badges">
            <Badge tone="success">
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>PJ Aktif</span>
            </Badge>
            {assignment.course_code ? (
              <Badge tone="primary">
                <span className="pj-mono">{assignment.course_code}</span>
              </Badge>
            ) : null}
            {assignment.class_name ? (
              <Badge tone="secondary">Kelas {assignment.class_name}</Badge>
            ) : null}
          </div>
          {assignment.sks ? (
            <span className="pj-active-course-card__sks pj-mono">
              {assignment.sks} SKS • {assignment.sks * 50} mnt
            </span>
          ) : null}
        </div>

        <div className="pj-active-course-card__main">
          <span className="pj-active-course-card__icon" aria-hidden="true">
            <BookOpen size={20} />
          </span>
          <div className="pj-active-course-card__text">
            <h3 className="pj-active-course-card__title">
              {assignment.course_name ?? 'Mata Kuliah'}
            </h3>
            <p className="pj-active-course-card__note">
              Hari, jam, dan ruangan tampil otomatis begitu jadwal tersedia di
              Data Mata Kuliah.
            </p>
          </div>
          <div className="pj-active-course-card__action">
            <Link to="/pj/jadwal">
              <Button type="button" variant="primary" size="sm">
                <span>Lihat Jadwal Kelas</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      <section
        className="mhs-quick-access mhs-quick-access--pj"
        aria-label="Akses Cepat"
      >
        <div className="mhs-quick-access__intro">
          <span className="mhs-quick-access__tag">AKSES CEPAT</span>
          <h3 className="mhs-quick-access__heading">Menu Portal PJ</h3>
          <p className="mhs-quick-access__desc">
            Pilih layanan yang tersedia untuk kelas yang Anda kelola.
          </p>
        </div>

        <div className="mhs-quick-access__cards">
          <Link
            to="/pj/jadwal"
            className="mhs-action-card mhs-action-card--primary"
          >
            <div className="mhs-action-card__icon-wrap">
              <Calendar size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">Jadwal Kelas Saya</span>
              <span className="mhs-action-card__sub">
                Lihat hari, jam, dan ruangan mata kuliah yang diklaim
              </span>
            </div>
            <ArrowRight
              size={18}
              strokeWidth={2}
              className="mhs-action-card__arrow"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/pj/ruangan"
            className="mhs-action-card mhs-action-card--outline"
          >
            <div className="mhs-action-card__icon-wrap">
              <Building2 size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">
                Perubahan Jadwal Ruangan (PJ)
              </span>
              <span className="mhs-action-card__sub">
                Pilih gedung, lantai &amp; ajukan pindah jadwal kuliah
              </span>
            </div>
            <ArrowRight
              size={18}
              strokeWidth={2}
              className="mhs-action-card__arrow"
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/pj/pengaturan-akun"
            className="mhs-action-card mhs-action-card--outline"
          >
            <div className="mhs-action-card__icon-wrap">
              <Settings size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="mhs-action-card__info">
              <span className="mhs-action-card__title">Pengaturan Akun</span>
              <span className="mhs-action-card__sub">
                Perbarui nomor kontak dan keamanan akun Anda
              </span>
            </div>
            <ArrowRight
              size={18}
              strokeWidth={2}
              className="mhs-action-card__arrow"
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>
    </div>
  );
}
