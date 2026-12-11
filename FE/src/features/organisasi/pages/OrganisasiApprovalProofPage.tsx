import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Printer,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import {
  formatIsoDateId,
  formatIsoDateTimeId,
} from '../../../shared/campus-map';
import { Alert, Badge, Button, Card } from '../../../shared/ui';
import {
  ORGANISASI_QUERY_KEYS,
  fetchMyRoomLoanDetail,
} from '../api/organisasiApi';
import { getRoomLoanStatusMeta } from '../utils/roomLoanHelpers';

export function OrganisasiApprovalProofPage() {
  const { loanId } = useParams<{ loanId: string }>();

  const detailQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.myLoanDetail(loanId ?? ''),
    queryFn: () => fetchMyRoomLoanDetail(loanId ?? ''),
    enabled: Boolean(loanId),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  if (detailQuery.isLoading) {
    return (
      <div className="org-proof-shell">
        <Card>
          <div className="org-loading-box">
            <Loader2 size={18} className="org-spin" aria-hidden="true" />
            <span>Memverifikasi status persetujuan terkini dari server...</span>
          </div>
        </Card>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="org-proof-shell">
        <Alert tone="danger">
          Data pengajuan tidak ditemukan atau Anda tidak memiliki akses ke bukti
          persetujuan ini.
        </Alert>
        <div>
          <Link to="/organisasi/pengajuan">
            <Button variant="outline" size="sm">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Kembali ke Daftar Pengajuan</span>
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const loan = detailQuery.data;
  const statusMeta = getRoomLoanStatusMeta(loan.status);
  const isApprovedValid =
    loan.status === 'approved' &&
    loan.is_approval_valid &&
    Boolean(loan.approval_code);

  return (
    <div className="org-proof-shell">
      <div className="org-proof-toolbar org-no-print">
        <Link to="/organisasi/pengajuan">
          <Button variant="outline" size="sm">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Kembali ke Daftar Pengajuan</span>
          </Button>
        </Link>

        {isApprovedValid && (
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" />
            <span>Cetak / Simpan Bukti</span>
          </Button>
        )}
      </div>

      {!isApprovedValid ? (
        <Card>
          <div className="org-proof-invalid-head">
            <AlertTriangle size={20} aria-hidden="true" />
            <h4 style={{ margin: 0 }}>Bukti Persetujuan Tidak Berlaku</h4>
          </div>
          <Alert tone="danger">
            Pengajuan <strong>{loan.event_name}</strong> saat ini berstatus{' '}
            <strong>{statusMeta.label}</strong> ({loan.status}), bukan{' '}
            <strong>Disetujui</strong>. Halaman ini tidak dapat digunakan
            sebagai bukti izin pemakaian ruangan kepada petugas gedung.
          </Alert>
        </Card>
      ) : (
        <article
          className="org-proof-card"
          aria-label="Bukti Persetujuan Peminjaman Ruangan"
        >
          <div className="org-proof-header-band">
            <div>
              <span className="org-page-header__eyebrow">
                BUKTI PERSETUJUAN RESMI • UPI KAMPUS CIBIRU
              </span>
              <h3 className="org-proof-title">
                Izin Penggunaan Ruangan Kegiatan Organisasi
              </h3>
            </div>
            <Badge tone="success">
              <ShieldCheck
                size={14}
                style={{ display: 'inline', marginRight: '4px' }}
                aria-hidden="true"
              />
              {statusMeta.label.toUpperCase()}
            </Badge>
          </div>

          <div className="org-proof-body">
            <div className="org-proof-code-box">
              <span className="org-meta-item__label">
                Nomor Bukti Persetujuan
              </span>
              <span className="org-proof-code-box__code">
                {loan.approval_code}
              </span>
              <span className="org-proof-code-box__meta">
                Diverifikasi dan disetujui pada{' '}
                {formatIsoDateTimeId(loan.sik_verified_at ?? loan.reviewed_at)}{' '}
                oleh{' '}
                {loan.sik_verifier?.name ??
                  loan.reviewer?.name ??
                  'Admin Sarpras'}
                .
              </span>
            </div>

            <div className="org-meta-grid">
              <div className="org-meta-item">
                <span className="org-meta-item__label">Organisasi / UKM</span>
                <span className="org-meta-item__value">
                  {loan.organization_name}
                </span>
              </div>

              <div className="org-meta-item">
                <span className="org-meta-item__label">Nama Kegiatan</span>
                <span className="org-meta-item__value">{loan.event_name}</span>
              </div>

              <div className="org-meta-item">
                <span className="org-meta-item__label">Penanggung Jawab</span>
                <span className="org-meta-item__value">
                  <Users size={13} aria-hidden="true" />
                  <span>
                    {loan.pic_name ?? '-'} ({loan.pic_phone ?? '-'})
                  </span>
                </span>
              </div>

              <div className="org-meta-item">
                <span className="org-meta-item__label">
                  Ruangan &amp; Gedung
                </span>
                <span className="org-meta-item__value">
                  <MapPin size={13} aria-hidden="true" />
                  <span className="org-mono">
                    {loan.room?.short_code ?? loan.room?.code}
                  </span>
                  <span>
                    — {loan.room?.name} ({loan.room?.building_name ?? 'Gedung'},
                    Lt. {loan.room?.floor})
                  </span>
                </span>
              </div>

              <div className="org-meta-item">
                <span className="org-meta-item__label">
                  Hari, Tanggal &amp; Jam
                </span>
                <span className="org-meta-item__value">
                  <Calendar size={13} aria-hidden="true" />
                  <span>
                    {loan.day_name}, {formatIsoDateId(loan.booking_date)} •{' '}
                    <span className="org-mono">
                      {loan.start_time} – {loan.end_time}
                    </span>
                  </span>
                </span>
              </div>

              <div className="org-meta-item">
                <span className="org-meta-item__label">Jumlah Peserta</span>
                <span className="org-meta-item__value">
                  {loan.attendee_count} orang
                </span>
              </div>
            </div>

            <Alert tone="info">
              <CheckCircle2
                size={15}
                style={{
                  display: 'inline',
                  verticalAlign: '-2px',
                  marginRight: '6px',
                }}
                aria-hidden="true"
              />
              Tunjukkan halaman ini beserta dokumen SIK fisik/digital kepada
              petugas gedung pada hari pelaksanaan kegiatan.
            </Alert>
          </div>
        </article>
      )}
    </div>
  );
}
