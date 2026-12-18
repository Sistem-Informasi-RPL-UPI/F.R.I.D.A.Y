import { EmptyState, ErrorState } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { formatIsoDateTimeId } from '../../../shared/campus-map';
import { requestFileDownload } from '../../../shared/lib/fileDownload';
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '../../../shared/ui';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoans,
} from '../../admin-portal/api/adminRoomLoansApi';
import {
  getRoomLoanStatusMeta,
  openRoomLoanDocument,
  type RoomLoanItem,
} from '../../organisasi';
import { formatRoomLoanDates } from '../../organisasi/utils/roomLoanHelpers';
import '../styles/arsipRecap.css';

type RecapFilter =
  'completed' | 'all_with_docs' | 'pending_archive_verification';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadArchiveCsv(loans: readonly RoomLoanItem[]) {
  const headers = [
    'No. Pengajuan',
    'Organisasi',
    'Nama Kegiatan',
    'PIC',
    'Ruangan',
    'Tanggal Kegiatan',
    'Jam',
    'Status',
    'Tanggal Diarsipkan',
    'Diverifikasi Oleh',
    'Jumlah Dokumen Final',
    'Daftar Dokumen',
  ];

  const rows = loans.map((loan) => {
    const statusLabel = getRoomLoanStatusMeta(loan.status).label;
    const roomLabel = loan.room
      ? `${loan.room.short_code ?? loan.room.code} - ${loan.room.name}`
      : 'Barang Saja';
    const docNames = loan.documents
      .map((doc) => `${doc.document_type_label}: ${doc.original_filename}`)
      .join(' | ');

    return [
      `#${loan.id}`,
      loan.organization_name,
      loan.event_name,
      loan.pic_name ?? '-',
      roomLabel,
      formatRoomLoanDates(loan),
      `${loan.start_time ?? '-'} - ${loan.end_time ?? '-'}`,
      statusLabel,
      loan.archived_at ? formatIsoDateTimeId(loan.archived_at) : '-',
      loan.archived_by?.name ?? '-',
      loan.documents.length,
      docNames || '-',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const mime = 'text/csv;charset=utf-8;';
  const blob = new Blob([csvContent], { type: mime });
  const today = new Date().toISOString().slice(0, 10);
  requestFileDownload(blob, `rekap-arsip-digital-${today}.csv`, mime);
}

/**
 * Digital archive recap and CSV export page for Bagian Arsip (`/arsip/rekap-arsip`).
 */
export function ArsipRecapPage() {
  const [filterMode, setFilterMode] = useState<RecapFilter>('completed');
  const [searchTerm, setSearchTerm] = useState('');

  const loansQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.list(),
    queryFn: () => fetchAdminRoomLoans(),
  });

  const loans = useMemo(() => loansQuery.data ?? [], [loansQuery.data]);

  const filteredLoans = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return loans.filter((loan) => {
      if (filterMode === 'completed' && loan.status !== 'completed') {
        return false;
      }
      if (
        filterMode === 'pending_archive_verification' &&
        loan.status !== 'pending_archive_verification'
      ) {
        return false;
      }
      if (filterMode === 'all_with_docs' && loan.documents.length === 0) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      const haystack = [
        String(loan.id),
        loan.organization_name,
        loan.event_name,
        loan.pic_name ?? '',
        loan.room?.name ?? '',
        loan.room?.short_code ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(keyword);
    });
  }, [loans, filterMode, searchTerm]);

  const completedCount = useMemo(
    () => loans.filter((loan) => loan.status === 'completed').length,
    [loans],
  );
  const totalDocsCount = useMemo(
    () => filteredLoans.reduce((sum, loan) => sum + loan.documents.length, 0),
    [filteredLoans],
  );

  const handleExportCsv = () => {
    if (filteredLoans.length === 0) {
      toast.info('Tidak ada data arsip pada filter saat ini untuk diekspor.');
      return;
    }
    downloadArchiveCsv(filteredLoans);
    toast.success(
      `Berhasil mengekspor ${filteredLoans.length} data rekap arsip ke CSV.`,
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <Badge tone="primary">Arsip Digital Ormawa</Badge>
          <p
            style={{
              color: 'var(--color-ink-secondary)',
              marginTop: '0.45rem',
              marginBottom: 0,
            }}
          >
            Telusuri dokumen final kegiatan Ormawa yang telah terarsipkan dan
            ekspor laporan rekap ke format CSV.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={handleExportCsv}
          disabled={loansQuery.isLoading || filteredLoans.length === 0}
        >
          <FileSpreadsheet size={16} aria-hidden="true" />
          <span>Ekspor Rekap CSV ({filteredLoans.length})</span>
        </Button>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '0.85rem',
        }}
      >
        <Card>
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <Archive size={20} aria-hidden="true" />
            <div>
              <div
                style={{ fontSize: '0.8rem', color: 'var(--color-ink-muted)' }}
              >
                Total Arsip Resmi Selesai
              </div>
              <strong style={{ fontSize: '1.25rem' }}>{completedCount}</strong>
            </div>
          </div>
        </Card>
        <Card>
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <Download size={20} aria-hidden="true" />
            <div>
              <div
                style={{ fontSize: '0.8rem', color: 'var(--color-ink-muted)' }}
              >
                Dokumen Final Tercatat (Filter Aktif)
              </div>
              <strong style={{ fontSize: '1.25rem' }}>{totalDocsCount}</strong>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '1rem',
            alignItems: 'center',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={16}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--color-ink-muted)',
              }}
            />
            <Input
              aria-label="Cari arsip digital"
              placeholder="Cari no. pengajuan, organisasi, kegiatan, atau ruangan..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ paddingLeft: '2.2rem' }}
            />
          </div>

          <div style={{ minWidth: '240px' }}>
            <Select
              value={filterMode}
              onValueChange={(value) => setFilterMode(value as RecapFilter)}
            >
              <SelectTrigger aria-label="Filter status rekap arsip">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="completed">Arsip Digital Selesai</SelectItem>
                <SelectItem value="pending_archive_verification">
                  Perlu Verifikasi Arsip
                </SelectItem>
                <SelectItem value="all_with_docs">
                  Semua Pengajuan Berdokumen
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {loansQuery.isLoading ? (
          <Skeleton style={{ height: 160 }} />
        ) : loansQuery.isError ? (
          <ErrorState
            title="Rekap arsip gagal dimuat"
            onRetry={() => void loansQuery.refetch()}
            isRetrying={loansQuery.isFetching}
          />
        ) : filteredLoans.length === 0 ? (
          <EmptyState
            title="Tidak ada arsip yang cocok"
            description="Ubah kata kunci atau filter untuk melihat arsip lain."
          />
        ) : (
          <div className="ds-table-wrap">
            <table className="ds-table arsip-recap-table">
              <colgroup>
                <col className="arsip-recap-col--id" />
                <col className="arsip-recap-col--org" />
                <col className="arsip-recap-col--room" />
                <col className="arsip-recap-col--status" />
                <col className="arsip-recap-col--docs" />
              </colgroup>
              <thead>
                <tr>
                  <th>No. Pengajuan</th>
                  <th>Organisasi &amp; Kegiatan</th>
                  <th>Ruangan &amp; Jadwal</th>
                  <th>Status Arsip</th>
                  <th>Dokumen Final</th>
                </tr>
              </thead>
              <tbody>
                {filteredLoans.map((loan) => {
                  const statusMeta = getRoomLoanStatusMeta(loan.status);
                  return (
                    <tr key={loan.id}>
                      <td>
                        <strong className="arsip-recap-id">#{loan.id}</strong>
                      </td>
                      <td>
                        <div className="arsip-recap-primary">
                          {loan.event_name}
                        </div>
                        <div className="arsip-recap-meta">
                          {loan.organization_name}
                        </div>
                        <div className="arsip-recap-meta">
                          PIC: {loan.pic_name ?? '-'}
                        </div>
                      </td>
                      <td>
                        <div className="arsip-recap-primary">
                          {loan.room
                            ? `${loan.room.short_code ?? loan.room.code} (${loan.room.name})`
                            : 'Barang Saja'}
                        </div>
                        <div className="arsip-recap-meta">
                          {formatRoomLoanDates(loan)}
                        </div>
                        <div className="arsip-recap-meta">
                          {loan.start_time ?? '-'} - {loan.end_time ?? '-'}
                        </div>
                      </td>
                      <td>
                        <Badge
                          tone={statusMeta.tone}
                          className="whitespace-nowrap"
                        >
                          {statusMeta.label}
                        </Badge>
                        {loan.archived_at ? (
                          <div className="arsip-recap-status-meta">
                            <div>
                              {loan.archived_by?.name ?? 'Bagian Arsip'}
                            </div>
                            <div>{formatIsoDateTimeId(loan.archived_at)}</div>
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {loan.documents.length === 0 ? (
                          <span style={{ color: 'var(--color-ink-muted)' }}>
                            Belum ada dokumen
                          </span>
                        ) : (
                          <div className="arsip-recap-doc-list">
                            {loan.documents.map((doc) => (
                              <Button
                                key={doc.id}
                                type="button"
                                variant="outline"
                                size="sm"
                                title={doc.original_filename}
                                className="arsip-recap-doc-btn w-full max-w-full justify-start overflow-hidden px-2.5 py-1.5 min-h-8 text-left"
                                onClick={() => {
                                  void openRoomLoanDocument(doc, true).catch(
                                    () => toast.error('Gagal membuka dokumen.'),
                                  );
                                }}
                              >
                                <ExternalLink
                                  size={14}
                                  className="shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="arsip-recap-doc-name">
                                  {doc.original_filename}
                                </span>
                              </Button>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
