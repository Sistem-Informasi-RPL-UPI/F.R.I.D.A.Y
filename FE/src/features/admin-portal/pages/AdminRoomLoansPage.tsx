import { useSearchParams } from 'react-router';
import { EmptyState, ErrorState } from '@/shared/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import {
  RoomMappingBoard,
  formatIsoDateTimeId,
} from '../../../shared/campus-map';
import { formatRoomLoanDates } from '../../organisasi/utils/roomLoanHelpers';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '../../../shared/ui';
import { useAuth } from '../../auth';
import {
  ORGANISASI_QUERY_KEYS,
  formatFileSize,
  getExecutionStatusMeta,
  getRoomLoanStatusMeta,
  openRoomLoanDocument,
  type RoomLoanDocumentItem,
  type RoomLoanItem,
  type RoomLoanStatus,
} from '../../organisasi';
import {
  ADMIN_ROOM_LOANS_QUERY_KEYS,
  fetchAdminRoomLoanDetail,
  fetchAdminRoomLoans,
  verifyArchiveRoomLoan,
} from '../api/adminRoomLoansApi';
import { notifyItemStockChanged } from '@/shared/item-loans/items';
import { AdminReportExportMenu } from '../components/AdminReportExportMenu';
import { exportRoomLoansReportCsv } from '../utils/adminReportExport';
import '../styles/adminRoomLoans.css';

type AdminLoanTab =
  | 'pending_archive'
  | 'awaiting_docs'
  | 'awaiting_return'
  | 'archive'
  | 'closed'
  | 'mapping';

const TAB_CONFIG: ReadonlyArray<{
  key: AdminLoanTab;
  label: string;
  statuses?: ReadonlyArray<RoomLoanStatus>;
}> = [
  {
    key: 'pending_archive',
    label: 'Perlu Verifikasi Admin',
    statuses: ['pending_archive_verification'],
  },
  {
    key: 'awaiting_docs',
    label: 'Menunggu Dokumen / Revisi',
    statuses: ['awaiting_final_document', 'needs_revision'],
  },
  {
    key: 'awaiting_return',
    label: 'Menunggu Pengembalian Barang',
    statuses: ['awaiting_item_return'],
  },
  {
    key: 'archive',
    label: 'Arsip Digital',
    statuses: ['completed'],
  },
  {
    key: 'closed',
    label: 'Dibatalkan / Kedaluwarsa',
    statuses: ['cancelled', 'expired'],
  },
  {
    key: 'mapping',
    label: 'Denah & Okupansi Ruangan',
  },
];

type SortOrder = 'newest' | 'oldest';

const SORT_ORDER_LABELS: Record<SortOrder, string> = {
  newest: 'Terbaru',
  oldest: 'Terlama',
};

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function LoanDocumentRow({
  doc,
  labelOverride,
  variant = 'final',
}: {
  doc: RoomLoanDocumentItem;
  labelOverride?: string;
  variant?: 'final' | 'revised' | 'history';
}) {
  const handleOpen = async (inline: boolean) => {
    try {
      await openRoomLoanDocument(doc, inline);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Gagal membuka dokumen.'));
    }
  };

  const modifierClass =
    variant === 'revised'
      ? 'admin-rl-doc-item--revised'
      : variant === 'history'
        ? 'admin-rl-doc-item--history'
        : 'admin-rl-doc-item--highlight';

  return (
    <div className={`admin-rl-doc-item ${modifierClass}`}>
      <div className="admin-rl-doc-item__info">
        <span className="admin-rl-doc-item__type">
          {labelOverride ?? doc.document_type_label}
        </span>
        <span className="admin-rl-doc-item__name" title={doc.original_filename}>
          {doc.original_filename}
        </span>
        <span className="admin-rl-doc-item__meta">
          v{doc.version} • {formatFileSize(doc.size_bytes)} •{' '}
          {doc.uploaded_by?.name ?? 'Ormawa'}
        </span>
      </div>
      <div className="admin-rl-doc-item__actions">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Lihat ${doc.original_filename}`}
          onClick={() => void handleOpen(true)}
        >
          <ExternalLink size={14} aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Unduh ${doc.original_filename}`}
          onClick={() => void handleOpen(false)}
        >
          <Download size={14} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function AdminLoanCard({
  loan,
  expanded,
  onToggle,
  canVerifyArchive,
}: {
  expanded: boolean;
  onToggle: () => void;
  loan: RoomLoanItem;
  canVerifyArchive: boolean;
}) {
  const queryClient = useQueryClient();
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [showVersions, setShowVersions] = useState(false);

  const statusMeta = getRoomLoanStatusMeta(loan.status);
  const execMeta = getExecutionStatusMeta(loan.execution_status);

  const detailQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.detail(loan.id),
    queryFn: () => fetchAdminRoomLoanDetail(loan.id),
    enabled: expanded && showVersions,
  });

  const verifyMutation = useMutation({
    mutationFn: (payload: {
      decision: 'approve' | 'needs_revision';
      revision_note?: string;
    }) => verifyArchiveRoomLoan(loan.id, payload),
    onSuccess: (updated) => {
      setShowRevisionForm(false);
      setRevisionNote('');
      setNoteError(null);
      void queryClient.invalidateQueries({
        queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.allPrefix,
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.myLoans(),
      });
      void queryClient.invalidateQueries({
        queryKey: ['organisasi'],
      });
      notifyItemStockChanged();
      toast.success(
        updated.status === 'completed'
          ? `"${loan.event_name}" terverifikasi dan resmi masuk arsip digital.`
          : updated.status === 'awaiting_item_return'
            ? `"${loan.event_name}" terverifikasi admin; menunggu ceklis pengembalian barang Ormawa.`
            : `Permintaan revisi untuk "${loan.event_name}" dikirim ke Ormawa.`,
      );
    },
    onError: (err) => {
      toast.error(
        extractErrorMessage(err, 'Gagal memproses verifikasi admin.'),
      );
    },
  });

  const handleRequestRevision = () => {
    const trimmed = revisionNote.trim();
    if (!trimmed) {
      setNoteError('Catatan revisi wajib diisi.');
      return;
    }
    if (trimmed.length < 10) {
      setNoteError(
        'Catatan revisi minimal 10 karakter agar alasan jelas bagi Ormawa.',
      );
      return;
    }
    if (trimmed.length > 500) {
      setNoteError('Catatan revisi maksimal 500 karakter.');
      return;
    }
    setNoteError(null);
    verifyMutation.mutate({
      decision: 'needs_revision',
      revision_note: trimmed,
    });
  };

  const versionDocs = detailQuery.data?.document_versions ?? [];
  const isRevisedDocumentSet =
    Boolean(loan.revision_note) ||
    loan.documents.some((doc) => doc.version > loan.documents.length);
  const currentDocIds = new Set(loan.documents.map((doc) => doc.id));
  const previousVersionDocs = versionDocs.filter(
    (doc) => !currentDocIds.has(doc.id),
  );
  const canShowVersionHistory = loan.status !== 'awaiting_item_return';
  const activeDocLabel = isRevisedDocumentSet
    ? 'Dokumen Hasil Revisi'
    : 'Dokumen Final';
  const activeDocVariant = isRevisedDocumentSet ? 'revised' : 'final';

  return (
    <article
      className="admin-rl-card"
      data-testid={`admin-room-loan-card-${loan.id}`}
    >
      <div className="admin-rl-card__top">
        <div className="admin-rl-card__summary">
          <div className="admin-rl-card__badges">
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <span>
              {expanded ? execMeta.label : formatRoomLoanDates(loan)} ·{' '}
              {loan.room
                ? (loan.room.short_code ?? loan.room.code)
                : 'Barang Saja'}
              {loan.has_items && <> · {loan.items.length} jenis barang</>}
            </span>
          </div>
          <h3 className="admin-rl-card__title">{loan.event_name}</h3>
          <p className="admin-rl-card__subtitle">
            {loan.organization_name} · PIC: {loan.pic_name ?? '-'}
            {expanded && loan.pic_phone && <> ({loan.pic_phone})</>}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          shape="pill"
          size="sm"
          aria-expanded={expanded}
          onClick={onToggle}
        >
          {expanded ? 'Tutup' : 'Detail'}
          {expanded ? (
            <ChevronUp size={14} aria-hidden="true" />
          ) : (
            <ChevronDown size={14} aria-hidden="true" />
          )}
        </Button>
      </div>

      {expanded && (
        <>
          <div className="admin-rl-meta-grid">
            <div className="admin-rl-meta-item">
              <span className="admin-rl-meta-item__label">
                Tanggal &amp; Jam
              </span>
              <span className="admin-rl-meta-item__value">
                <Calendar className="admin-rl-meta-icon" aria-hidden="true" />
                {loan.day_name ? `${loan.day_name}, ` : ''}
                {formatRoomLoanDates(loan)}
              </span>
              <span className="admin-rl-meta-item__value">
                <Clock className="admin-rl-meta-icon" aria-hidden="true" />
                {loan.start_time ?? '-'} – {loan.end_time ?? '-'}
              </span>
            </div>

            <div className="admin-rl-meta-item">
              <span className="admin-rl-meta-item__label">
                Ruangan &amp; Peserta
              </span>
              {loan.room ? (
                <>
                  <span className="admin-rl-meta-item__value">
                    <MapPin className="admin-rl-meta-icon" aria-hidden="true" />
                    {loan.room.name} (
                    {loan.room.building_name ?? 'Kampus Cibiru'})
                  </span>
                  <span className="admin-rl-meta-item__value">
                    <Users className="admin-rl-meta-icon" aria-hidden="true" />
                    {loan.attendee_count ?? '-'} peserta
                  </span>
                </>
              ) : (
                <span className="admin-rl-meta-item__value">
                  Peminjaman Barang Saja
                </span>
              )}
            </div>

            <div className="admin-rl-meta-item">
              <span className="admin-rl-meta-item__label">Status Arsip</span>
              <span className="admin-rl-meta-item__value">
                {loan.archived_at ? (
                  <>
                    <ShieldCheck
                      className="admin-rl-meta-icon"
                      aria-hidden="true"
                    />
                    {loan.archived_by?.name ?? 'Admin'} •{' '}
                    {formatIsoDateTimeId(loan.archived_at)}
                  </>
                ) : loan.final_document_submitted_at ? (
                  `Dokumen diunggah ${formatIsoDateTimeId(loan.final_document_submitted_at)}`
                ) : (
                  'Menunggu dokumen final Ormawa'
                )}
              </span>
            </div>
          </div>

          {loan.event_description && (
            <p className="admin-rl-description">{loan.event_description}</p>
          )}

          {loan.items.length > 0 && (
            <div className="admin-rl-doc-section">
              <h4 className="admin-rl-doc-section__title">
                <Package className="admin-rl-inline-icon" aria-hidden="true" />
                Daftar Barang Dipinjam &amp; Status Pengembalian
              </h4>
              <div className="admin-rl-doc-grid">
                {loan.items.map((item) => (
                  <div key={item.id} className="admin-rl-doc-item">
                    <div className="admin-rl-doc-item__info">
                      <span className="admin-rl-doc-item__name">
                        {item.item_name ?? 'Barang'} ({item.quantity} unit)
                      </span>
                      <span className="admin-rl-doc-item__meta">
                        Kode: {item.item_code ?? '-'}
                        {item.return_condition_note
                          ? ` • ${item.return_condition_note}`
                          : ''}
                      </span>
                    </div>
                    <Badge
                      tone={item.is_returned_checked ? 'success' : 'accent'}
                    >
                      {item.is_returned_checked
                        ? 'Sudah Dikembalikan'
                        : 'Belum Dikembalikan'}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loan.revision_note &&
            (loan.status === 'needs_revision' ||
              loan.status === 'pending_archive_verification') && (
              <Alert tone="warning">
                <strong>
                  {loan.status === 'needs_revision'
                    ? 'Catatan Revisi Admin:'
                    : 'Catatan Revisi Sebelumnya (Hasil Revisi Diunggah):'}
                </strong>{' '}
                {loan.revision_note}
              </Alert>
            )}

          <div className="admin-rl-doc-section">
            <div className="admin-rl-doc-section__header">
              <h4 className="admin-rl-doc-section__title">
                {activeDocLabel}
                {loan.documents.length > 0
                  ? ` (${loan.documents.length} file)`
                  : ''}
              </h4>
              {canShowVersionHistory && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-expanded={showVersions}
                  onClick={() => setShowVersions((prev) => !prev)}
                >
                  <FileText size={13} aria-hidden="true" />
                  <span>
                    {showVersions ? 'Sembunyikan Riwayat' : 'Riwayat Versi'}
                  </span>
                </Button>
              )}
            </div>

            {loan.documents.length === 0 ? (
              <p className="admin-rl-description">
                Ormawa belum mengunggah dokumen final.
              </p>
            ) : (
              <div className="admin-rl-doc-grid">
                {loan.documents.map((doc) => (
                  <LoanDocumentRow
                    key={doc.id}
                    doc={doc}
                    labelOverride={activeDocLabel}
                    variant={activeDocVariant}
                  />
                ))}
              </div>
            )}

            {canShowVersionHistory && showVersions && (
              <div className="admin-rl-version-history">
                {detailQuery.isLoading ? (
                  <div
                    className="admin-rl-version-skeleton"
                    aria-label="Memuat riwayat versi"
                  >
                    <Skeleton className="admin-rl-skeleton-row" />
                    <Skeleton className="admin-rl-skeleton-row" />
                  </div>
                ) : detailQuery.isError ? (
                  <ErrorState
                    title="Riwayat versi dokumen gagal dimuat"
                    onRetry={() => void detailQuery.refetch()}
                    isRetrying={detailQuery.isFetching}
                  />
                ) : previousVersionDocs.length === 0 ? (
                  <EmptyState title="Belum ada riwayat versi sebelumnya" />
                ) : (
                  <>
                    <p className="admin-rl-version-history__title">
                      Riwayat Dokumen Sebelumnya ({previousVersionDocs.length}{' '}
                      file)
                    </p>
                    <div className="admin-rl-doc-grid">
                      {previousVersionDocs.map((doc) => (
                        <LoanDocumentRow
                          key={doc.id}
                          doc={doc}
                          labelOverride="Dokumen Final (Versi Sebelumnya)"
                          variant="history"
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {loan.status === 'pending_archive_verification' &&
            canVerifyArchive && (
              <>
                <div className="admin-rl-action-bar">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={verifyMutation.isPending}
                    onClick={() =>
                      verifyMutation.mutate({ decision: 'approve' })
                    }
                  >
                    {verifyMutation.isPending && !showRevisionForm ? (
                      <Loader2
                        size={14}
                        className="admin-rl-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2 size={14} aria-hidden="true" />
                    )}
                    <span>Setujui Dokumen</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowRevisionForm((prev) => !prev);
                      setNoteError(null);
                    }}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <span>Minta Revisi</span>
                  </Button>
                </div>

                {showRevisionForm && (
                  <div className="admin-rl-inline-panel admin-rl-inline-panel--warning">
                    <h5 className="admin-rl-inline-panel__title">
                      Kembalikan Dokumen ke Ormawa untuk Revisi
                    </h5>
                    <FormField
                      id={`archive-rev-${loan.id}`}
                      label="Catatan Revisi (Wajib)"
                      error={noteError ?? undefined}
                    >
                      <Textarea
                        id={`archive-rev-${loan.id}`}
                        placeholder="Contoh: Halaman kedua buram. Mohon pindai ulang agar tanda tangan terbaca."
                        value={revisionNote}
                        maxLength={500}
                        hasError={Boolean(noteError)}
                        onChange={(e) => {
                          setRevisionNote(e.target.value);
                          setNoteError(null);
                        }}
                      />
                    </FormField>
                    <div className="admin-rl-panel-actions">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={verifyMutation.isPending}
                        onClick={handleRequestRevision}
                      >
                        {verifyMutation.isPending ? (
                          <Loader2
                            size={14}
                            className="admin-rl-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <RotateCcw size={14} aria-hidden="true" />
                        )}
                        <span>Kirim Catatan Revisi</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowRevisionForm(false)}
                      >
                        Batal
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
        </>
      )}
    </article>
  );
}

export function AdminRoomLoansPage() {
  const auth = useAuth();
  const [params] = useSearchParams();
  const linkedId = Number(params.get('loan'));
  const [expandedIds, setExpandedIds] = useState<Set<number>>(
    () => new Set(linkedId > 0 ? [linkedId] : []),
  );
  const [activeTab, setActiveTab] = useState<AdminLoanTab>(
    () =>
      TAB_CONFIG.find((tab) =>
        tab.statuses?.some((status) => status === params.get('status')),
      )?.key ?? 'pending_archive',
  );
  const [searchInput, setSearchInput] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  const role = auth.data?.role;
  const canVerifyArchive = role === 'super_admin' || role === 'akademik';

  const loansQuery = useQuery({
    queryKey: ADMIN_ROOM_LOANS_QUERY_KEYS.list({}),
    queryFn: () => fetchAdminRoomLoans(),
  });

  const allLoans = useMemo(() => loansQuery.data ?? [], [loansQuery.data]);

  const tabCounts = useMemo(() => {
    const map: Record<AdminLoanTab, number> = {
      pending_archive: 0,
      awaiting_docs: 0,
      awaiting_return: 0,
      archive: 0,
      closed: 0,
      mapping: 0,
    };

    for (const loan of allLoans) {
      if (loan.status === 'pending_archive_verification') {
        map.pending_archive += 1;
      } else if (
        loan.status === 'awaiting_final_document' ||
        loan.status === 'needs_revision'
      ) {
        map.awaiting_docs += 1;
      } else if (loan.status === 'awaiting_item_return') {
        map.awaiting_return += 1;
      } else if (loan.status === 'completed') {
        map.archive += 1;
      } else if (loan.status === 'cancelled' || loan.status === 'expired') {
        map.closed += 1;
      }
    }

    return map;
  }, [allLoans]);

  const filteredLoans = useMemo(() => {
    const currentTab = TAB_CONFIG.find((tab) => tab.key === activeTab);
    const allowedStatuses = currentTab?.statuses ?? [];
    const term = searchInput.trim().toLowerCase();

    const filtered = allLoans.filter((loan) => {
      if (
        allowedStatuses.length > 0 &&
        !allowedStatuses.includes(loan.status)
      ) {
        return false;
      }
      if (!term) return true;
      return [
        loan.event_name,
        loan.organization_name,
        loan.pic_name ?? '',
        loan.room?.code ?? '',
        loan.room?.short_code ?? '',
        loan.room?.name ?? '',
        ...loan.items.map((i) => i.item_name ?? ''),
      ]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });

    const getSortTime = (loan: RoomLoanItem) => {
      const raw =
        activeTab === 'archive'
          ? (loan.archived_at ?? loan.created_at ?? loan.booking_date)
          : (loan.created_at ?? loan.booking_date);
      const ts = raw ? Date.parse(raw) : Number.NaN;
      return Number.isNaN(ts) ? 0 : ts;
    };

    return filtered.sort((a, b) => {
      const diff = getSortTime(a) - getSortTime(b);
      if (diff !== 0) {
        return sortOrder === 'newest' ? -diff : diff;
      }
      return sortOrder === 'newest' ? b.id - a.id : a.id - b.id;
    });
  }, [allLoans, activeTab, searchInput, sortOrder]);

  const expandedCount = filteredLoans.filter((loan) =>
    expandedIds.has(loan.id),
  ).length;

  function toggleLoan(id: number) {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  return (
    <div className="admin-rl-page">
      <header className="admin-rl-header">
        <div>
          <span className="admin-rl-header__eyebrow">
            Peminjaman Ruangan Ormawa
          </span>
          <p className="admin-rl-header__desc">
            {canVerifyArchive
              ? 'Persuratan diselesaikan secara manual. Setujui dokumen final yang lengkap dan terbaca, atau minta revisi dengan catatan yang jelas.'
              : 'Pantau dokumen final dan pengembalian barang Ormawa.'}
          </p>
        </div>

        <div className="admin-rl-header__actions">
          <AdminReportExportMenu
            reportTitle="Peminjaman Ruangan & Arsip"
            disabled={loansQuery.isLoading}
            onExport={(period) => exportRoomLoansReportCsv(allLoans, period)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loansQuery.refetch()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Muat Ulang</span>
          </Button>
        </div>
      </header>

      {!canVerifyArchive && (
        <Alert tone="info" className="admin-rl-alert-info">
          <div className="admin-rl-alert-inline">
            <Info size={16} aria-hidden="true" />
            <span>
              Mode Petugas Sarpras: Anda dapat memantau seluruh pengajuan
              ruangan, daftar barang, dan status pengembalian. Verifikasi
              dokumen final dilakukan oleh Akademik atau Admin Utama.
            </span>
          </div>
        </Alert>
      )}

      {/* Ringkasan KPI */}
      <section className="admin-rl-kpi-grid" aria-label="Ringkasan Antrean">
        <div className="admin-rl-kpi-card">
          <span className="admin-rl-kpi-card__label">
            Perlu Verifikasi Admin
          </span>
          <span className="admin-rl-kpi-card__value">
            {tabCounts.pending_archive}
          </span>
        </div>
        <div className="admin-rl-kpi-card">
          <span className="admin-rl-kpi-card__label">
            Menunggu Dokumen / Revisi
          </span>
          <span className="admin-rl-kpi-card__value">
            {tabCounts.awaiting_docs}
          </span>
        </div>
        <div className="admin-rl-kpi-card">
          <span className="admin-rl-kpi-card__label">
            Menunggu Pengembalian Barang
          </span>
          <span className="admin-rl-kpi-card__value">
            {tabCounts.awaiting_return}
          </span>
        </div>
        <div className="admin-rl-kpi-card">
          <span className="admin-rl-kpi-card__label">Arsip Digital</span>
          <span className="admin-rl-kpi-card__value">{tabCounts.archive}</span>
        </div>
      </section>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          setActiveTab(value as AdminLoanTab);
          setExpandedIds(new Set());
        }}
        className="admin-rl-tabs"
      >
        <TabsList
          className="admin-rl-tabs-list"
          aria-label="Kategori Peminjaman dan Arsip Ormawa"
        >
          {TAB_CONFIG.map((tab) => (
            <TabsTrigger
              key={tab.key}
              value={tab.key}
              className="admin-rl-tab-btn"
            >
              {tab.key === 'archive' && (
                <Archive size={14} aria-hidden="true" />
              )}
              <span>{tab.label}</span>
              {tab.key !== 'mapping' && (
                <span className="admin-rl-tab-count">{tabCounts[tab.key]}</span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="mapping">
          <Card>
            <RoomMappingBoard />
          </Card>
        </TabsContent>

        {TAB_CONFIG.filter((tab) => tab.key !== 'mapping').map((tab) => (
          <TabsContent
            key={tab.key}
            value={tab.key}
            className="admin-rl-tab-panel"
          >
            <div className="admin-rl-filter-bar">
              <div className="admin-rl-search-box">
                <Label
                  htmlFor="admin-rl-search"
                  className="admin-rl-file-label"
                >
                  Cari Kegiatan, Ormawa, PIC, Ruangan, atau Barang
                </Label>
                <div className="admin-rl-search-wrap">
                  <Search
                    size={15}
                    aria-hidden="true"
                    className="admin-rl-search-icon"
                  />
                  <Input
                    id="admin-rl-search"
                    className="admin-rl-search-input"
                    placeholder="Cari nama kegiatan, himpunan, ruangan, atau barang..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                </div>
              </div>

              <div className="admin-rl-sort-box">
                <Label htmlFor="admin-rl-sort" className="admin-rl-file-label">
                  Urutkan
                </Label>
                <Select<SortOrder>
                  items={SORT_ORDER_LABELS}
                  value={sortOrder}
                  onValueChange={(nextVal) => {
                    if (nextVal) setSortOrder(nextVal);
                  }}
                >
                  <SelectTrigger id="admin-rl-sort" aria-label="Urutkan daftar">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Terbaru</SelectItem>
                    <SelectItem value="oldest">Terlama</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {loansQuery.isLoading ? (
              <Card aria-label="Memuat antrean peminjaman dan arsip Ormawa">
                <div className="admin-rl-skeleton-stack">
                  <Skeleton className="admin-rl-skeleton-title" />
                  <Skeleton className="admin-rl-skeleton-row" />
                  <Skeleton className="admin-rl-skeleton-row" />
                  <Skeleton className="admin-rl-skeleton-row" />
                </div>
              </Card>
            ) : loansQuery.isError ? (
              <ErrorState
                title="Peminjaman dan arsip Ormawa gagal dimuat"
                onRetry={() => void loansQuery.refetch()}
                isRetrying={loansQuery.isFetching}
              />
            ) : filteredLoans.length === 0 ? (
              <EmptyState
                title="Tidak ada pengajuan yang cocok"
                description="Ubah filter untuk melihat pengajuan Ormawa lainnya."
              />
            ) : (
              <div className="admin-rl-queue-list">
                <span className="admin-rl-card__subtitle">
                  Daftar Pengajuan ({filteredLoans.length} · {expandedCount}{' '}
                  Terbuka, {filteredLoans.length - expandedCount} Terlipat)
                </span>
                {filteredLoans.map((loan) => (
                  <AdminLoanCard
                    key={loan.id}
                    loan={loan}
                    expanded={expandedIds.has(loan.id)}
                    onToggle={() => toggleLoan(loan.id)}
                    canVerifyArchive={canVerifyArchive}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
