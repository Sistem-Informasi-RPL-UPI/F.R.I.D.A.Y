import { ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Package,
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
import {
  formatRoomLoanDates,
  getRoomLoanStatusMeta,
} from '../utils/roomLoanHelpers';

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
            <span>Memuat ringkasan arsip pengajuan...</span>
          </div>
        </Card>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="org-proof-shell">
        <ErrorState
          title="Dokumen pengajuan tidak dapat dimuat"
          description="Periksa kembali tautan atau akses akun Anda."
          onRetry={() => void detailQuery.refetch()}
          isRetrying={detailQuery.isFetching}
        />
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
  const isArchivedValid =
    loan.status === 'completed' || loan.status === 'awaiting_item_return';

  return (
    <div className="org-proof-shell">
      <div className="org-proof-toolbar org-no-print">
        <Link to="/organisasi/pengajuan">
          <Button variant="outline" size="sm">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Kembali ke Daftar Pengajuan</span>
          </Button>
        </Link>

        {isArchivedValid && (
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" />
            <span>Cetak Ringkasan</span>
          </Button>
        )}
      </div>

      {!isArchivedValid ? (
        <Card>
          <Alert tone="warning">
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                Ringkasan arsip digital hanya tersedia setelah dokumen final
                diverifikasi Bagian Arsip. Status saat ini:{' '}
                <strong>{statusMeta.label}</strong>.
              </span>
            </div>
          </Alert>
        </Card>
      ) : (
        <article className="org-proof-card" aria-label="Bukti Arsip Digital">
          <div className="org-proof-header-band">
            <div>
              <span className="org-page-header__eyebrow">
                SIPPP • UPI Kampus Cibiru
              </span>
              <h1 className="org-proof-title">
                Bukti Arsip Digital Peminjaman Ormawa
              </h1>
            </div>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </div>

          <div className="org-proof-body">
            <div className="org-meta-grid">
              <div className="org-meta-item">
                <span className="org-meta-item__label">Nama Kegiatan</span>
                <span className="org-meta-item__value">{loan.event_name}</span>
              </div>
              <div className="org-meta-item">
                <span className="org-meta-item__label">Organisasi</span>
                <span className="org-meta-item__value">
                  {loan.organization_name}
                </span>
              </div>
              <div className="org-meta-item">
                <span className="org-meta-item__label">Tanggal &amp; Jam</span>
                <span className="org-meta-item__value">
                  <Calendar size={14} aria-hidden="true" />
                  <span>
                    {formatRoomLoanDates(loan)} • {loan.start_time}–
                    {loan.end_time}
                  </span>
                </span>
              </div>
              {loan.room && (
                <div className="org-meta-item">
                  <span className="org-meta-item__label">Ruangan</span>
                  <span className="org-meta-item__value">
                    <MapPin size={14} aria-hidden="true" />
                    <span>
                      {loan.room.short_code ?? loan.room.code} •{' '}
                      {loan.room.name}
                    </span>
                  </span>
                </div>
              )}
              {loan.attendee_count && (
                <div className="org-meta-item">
                  <span className="org-meta-item__label">Peserta</span>
                  <span className="org-meta-item__value">
                    <Users size={14} aria-hidden="true" />
                    <span>{loan.attendee_count} orang</span>
                  </span>
                </div>
              )}
              <div className="org-meta-item">
                <span className="org-meta-item__label">Diverifikasi Arsip</span>
                <span className="org-meta-item__value">
                  <ShieldCheck size={14} aria-hidden="true" />
                  <span>
                    {loan.archived_by?.name ?? 'Bagian Arsip'} •{' '}
                    {formatIsoDateTimeId(loan.archived_at)}
                  </span>
                </span>
              </div>
            </div>

            {loan.items.length > 0 && (
              <div>
                <h2 className="org-section-label">Daftar Barang Dipinjam</h2>
                <div className="org-items-summary-list">
                  {loan.items.map((item) => (
                    <div key={item.id} className="org-items-summary-row">
                      <span>
                        <Package
                          size={14}
                          aria-hidden="true"
                          style={{
                            display: 'inline',
                            marginRight: '6px',
                            verticalAlign: '-2px',
                          }}
                        />
                        <strong>{item.item_name ?? 'Barang'}</strong>
                        {(loan.booking_dates?.length ?? 0) > 1 &&
                        item.booking_date
                          ? ' · ' + formatIsoDateId(item.booking_date)
                          : ''}{' '}
                        ({item.quantity} unit)
                      </span>
                      <Badge
                        tone={item.is_returned_checked ? 'success' : 'accent'}
                      >
                        {item.is_returned_checked
                          ? 'Sudah Dikembalikan'
                          : 'Belum Diceklis'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="org-proof-footer">
              <span className="org-proof-footer__status">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Terarsipkan di Sistem SIPPP</span>
              </span>
              <span>ID Pengajuan: #{loan.id}</span>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
