import { Alert, Badge, Card } from '../../../shared/ui';
import type { BorrowerType } from '../data/peminjamanBarang';

export interface LoanRoleSelectorProps {
  borrowerType: BorrowerType;
  onRoleChange: (nextRole: BorrowerType) => void;
}

export function LoanRoleSelector({
  borrowerType,
  onRoleChange,
}: LoanRoleSelectorProps) {
  return (
    <section aria-label="Kategori Peminjam dan Kebutuhan">
      <Card>
        <div className="mhs-loan-section-head">
          <div>
            <h4 className="mhs-loan-section-head__title">
              1. Pilih Peran Peminjam &amp; Jenis Kebutuhan
            </h4>
            <p className="mhs-loan-section-head__desc">
              Formulir dan batas maksimal unit menyesuaikan peran peminjam.
            </p>
          </div>
        </div>

        <div
          className="mhs-loan-role-grid"
          role="tablist"
          aria-label="Pilih Peran Peminjam"
        >
          <button
            type="button"
            role="tab"
            aria-selected={borrowerType === 'pj_mahasiswa'}
            className={`mhs-loan-role-card ${
              borrowerType === 'pj_mahasiswa'
                ? 'mhs-loan-role-card--active'
                : ''
            }`}
            onClick={() => onRoleChange('pj_mahasiswa')}
          >
            <div className="mhs-loan-role-card__top">
              <span className="mhs-loan-role-card__icon" aria-hidden="true">
                <i className="bi bi-mortarboard" />
              </span>
              <Badge tone="primary">Kebutuhan Kuliah</Badge>
            </div>
            <strong className="mhs-loan-role-card__title">PJ Mahasiswa</strong>
            <p className="mhs-loan-role-card__desc">
              Untuk penanggung jawab kelas/praktikum. Wajib mencantumkan mata
              kuliah, dosen pengampu, dan ruangan; dikembalikan di hari yang
              sama.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={borrowerType === 'organisasi_mahasiswa'}
            className={`mhs-loan-role-card ${
              borrowerType === 'organisasi_mahasiswa'
                ? 'mhs-loan-role-card--active mhs-loan-role-card--org'
                : ''
            }`}
            onClick={() => onRoleChange('organisasi_mahasiswa')}
          >
            <div className="mhs-loan-role-card__top">
              <span className="mhs-loan-role-card__icon" aria-hidden="true">
                <i className="bi bi-people" />
              </span>
              <Badge tone="secondary">Kebutuhan Kegiatan</Badge>
            </div>
            <strong className="mhs-loan-role-card__title">
              Organisasi Mahasiswa
            </strong>
            <p className="mhs-loan-role-card__desc">
              Untuk HIMA, BEM, atau UKM. Wajib mencantumkan nama organisasi,
              nama kegiatan, lokasi acara, dan nomor surat izin kegiatan.
            </p>
          </button>
        </div>

        <Alert tone="info" className="mhs-loan-policy-alert">
          {borrowerType === 'pj_mahasiswa' ? (
            <span>
              <strong>Mode PJ Mahasiswa (Kebutuhan Kuliah):</strong> Peminjaman
              dipakai selama jam perkuliahan/praktikum dan wajib dikembalikan
              pada hari yang sama setelah kelas selesai.
            </span>
          ) : (
            <span>
              <strong>Mode Organisasi Mahasiswa (Kebutuhan Kegiatan):</strong>{' '}
              Mendukung peminjaman lintas hari sesuai jadwal kegiatan dengan
              menyertakan nomor surat/proposal yang berlaku.
            </span>
          )}
        </Alert>
      </Card>
    </section>
  );
}
