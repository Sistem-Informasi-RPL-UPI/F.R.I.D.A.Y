import { EmptyState, ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  ArrowRight,
  Clock,
  FileCheck2,
  RotateCcw,
} from 'lucide-react';
import { Link } from 'react-router';
import { formatIsoDateTimeId } from '../../../shared/campus-map';
import { Badge, Button, Card, Skeleton } from '../../../shared/ui';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoans,
} from '../../admin-portal/api/adminRoomLoansApi';
import { getRoomLoanStatusMeta } from '../../organisasi';

/**
 * Live archive verification notifications and activity feed (`/arsip/notifikasi`).
 */
export function ArsipNotificationsPage() {
  const loansQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.list(),
    queryFn: () => fetchAdminRoomLoans(),
  });

  const loans = loansQuery.data ?? [];

  const relevantLoans = loans.filter(
    (loan) =>
      loan.status === 'pending_archive_verification' ||
      loan.status === 'needs_revision' ||
      loan.status === 'awaiting_item_return' ||
      loan.status === 'completed',
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <Badge tone="primary">Pusat Notifikasi Arsip</Badge>
          <p
            style={{
              color: 'var(--color-ink-secondary)',
              marginTop: '0.45rem',
              marginBottom: 0,
            }}
          >
            Pantau dokumen final Ormawa yang baru masuk, permintaan revisi,
            serta riwayat pengarsipan digital terbaru.
          </p>
        </div>

        <Link to="/arsip/peminjaman-ruangan">
          <Button variant="primary" size="sm">
            <span>Buka Antrean Verifikasi</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Button>
        </Link>
      </header>

      <Card>
        {loansQuery.isLoading ? (
          <Skeleton style={{ height: 140 }} />
        ) : loansQuery.isError ? (
          <ErrorState
            title="Aktivitas arsip gagal dimuat"
            onRetry={() => void loansQuery.refetch()}
            isRetrying={loansQuery.isFetching}
          />
        ) : relevantLoans.length === 0 ? (
          <EmptyState
            title="Belum ada aktivitas arsip"
            description="Aktivitas akan muncul saat dokumen Ormawa diproses."
          />
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            {relevantLoans.slice(0, 20).map((loan) => {
              const statusMeta = getRoomLoanStatusMeta(loan.status);
              const Icon =
                loan.status === 'pending_archive_verification'
                  ? FileCheck2
                  : loan.status === 'needs_revision'
                    ? RotateCcw
                    : loan.status === 'completed'
                      ? Archive
                      : Clock;

              return (
                <div
                  key={loan.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    paddingBottom: '0.85rem',
                    borderBottom: '1px solid var(--color-border)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.75rem',
                    }}
                  >
                    <Icon
                      size={18}
                      aria-hidden="true"
                      style={{ marginTop: 2 }}
                    />
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                        <strong>{loan.event_name}</strong>
                        <span style={{ color: 'var(--color-ink-muted)' }}>
                          (#{loan.id})
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--color-ink-secondary)',
                          marginTop: '0.2rem',
                        }}
                      >
                        {loan.organization_name} • {loan.documents.length}{' '}
                        dokumen terlampir
                        {loan.archived_at
                          ? ` • Diarsipkan ${formatIsoDateTimeId(loan.archived_at)}`
                          : ''}
                      </div>
                    </div>
                  </div>

                  <Link to="/arsip/peminjaman-ruangan">
                    <Button variant="outline" size="sm">
                      Tinjau
                    </Button>
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
