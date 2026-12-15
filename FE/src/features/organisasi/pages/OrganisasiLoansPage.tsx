import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  AlertTriangle,
  Archive,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FileUp,
  Info,
  Loader2,
  MapPin,
  Package,
  Plus,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ApiError } from '../../../shared/api/client';
import {
  formatIsoDateId,
  formatIsoDateTimeId,
} from '../../../shared/campus-map';
import { Alert, Badge, Button, Card, Input } from '../../../shared/ui';
import {
  ORGANISASI_QUERY_KEYS,
  cancelOrganizationRoomLoan,
  confirmLoanItemsReturn,
  fetchMyRoomLoans,
  openRoomLoanDocument,
  uploadFinalDocument,
  type RoomLoanDocumentItem,
  type RoomLoanItem,
  type RoomLoanStatus,
} from '../api/organisasiApi';
import { LoanStatusStepper } from '../components/LoanStatusStepper';
import { OrgNotificationPanel } from '../components/OrgNotificationPanel';
import {
  formatRoomLoanDates,
  formatFileSize,
  getExecutionStatusMeta,
  getRoomLoanStatusMeta,
  validateUploadFile,
} from '../utils/roomLoanHelpers';

type FilterTab =
  | 'all'
  | 'needs_action'
  | 'verifying'
  | 'awaiting_return'
  | 'completed'
  | 'closed';

const FILTER_TABS: ReadonlyArray<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'needs_action', label: 'Unggah / Revisi Dokumen' },
  { key: 'verifying', label: 'Verifikasi Arsip' },
  { key: 'awaiting_return', label: 'Pengembalian Barang' },
  { key: 'completed', label: 'Selesai (Arsip)' },
  { key: 'closed', label: 'Dibatalkan / Kedaluwarsa' },
];

const CANCELLABLE_STATUSES: ReadonlyArray<RoomLoanStatus> = [
  'awaiting_final_document',
  'pending_archive_verification',
  'needs_revision',
];

function UploadFinalDocumentBox({ loan }: { loan: RoomLoanItem }) {
  const queryClient = useQueryClient();
  const [finalFiles, setFinalFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const isRevision = loan.status === 'needs_revision';

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (finalFiles.length === 0) {
        throw new Error(
          'Pilih minimal satu file dokumen final terlebih dahulu.',
        );
      }
      return uploadFinalDocument(loan.id, finalFiles);
    },
    onSuccess: () => {
      setFinalFiles([]);
      setFileError(null);
      toast.success(
        'Dokumen final berhasil diunggah dan menunggu pemeriksaan Bagian Arsip.',
      );
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-loans'],
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal mengunggah dokumen final.',
      );
    },
  });

  function handleFilesChange(fileList: FileList | null) {
    const incoming = fileList ? Array.from(fileList) : [];
    if (incoming.length === 0) {
      return;
    }

    for (const f of incoming) {
      const err = validateUploadFile(f, true);
      if (err) {
        setFileError(`${f.name}: ${err}`);
        return;
      }
    }

    const seen = new Set(
      finalFiles.map((f) => `${f.name}-${f.size}-${f.lastModified}`),
    );
    const merged = [...finalFiles];
    for (const f of incoming) {
      const sig = `${f.name}-${f.size}-${f.lastModified}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        merged.push(f);
      }
    }

    if (merged.length > 10) {
      setFinalFiles(merged.slice(0, 10));
      setFileError('Maksimal 10 file per pengunggahan dokumen final.');
      return;
    }

    setFinalFiles(merged);
    setFileError(null);
  }

  function removeSelectedFile(idx: number) {
    const next = finalFiles.filter((_, i) => i !== idx);
    setFinalFiles(next);
    const firstErr = next
      .map((f) => {
        const err = validateUploadFile(f, true);
        return err ? `${f.name}: ${err}` : null;
      })
      .find(Boolean);
    setFileError(firstErr ?? null);
  }

  return (
    <div
      className={`org-action-box ${isRevision ? 'org-action-box--warning' : ''}`}
    >
      <div className="org-action-box__header">
        {isRevision ? (
          <AlertTriangle size={16} aria-hidden="true" />
        ) : (
          <Info size={16} aria-hidden="true" />
        )}
        <span>
          {isRevision
            ? 'Perlu Revisi Dokumen Final'
            : 'Langkah Berikutnya: Urus Dokumen Manual & Unggah Dokumen Final'}
        </span>
      </div>

      {isRevision && loan.revision_note && (
        <p className="org-action-box__desc">
          <strong>Catatan Bagian Arsip:</strong> {loan.revision_note}
        </p>
      )}

      <p className="org-action-box__desc">
        Selesaikan tahapan dokumen manual di luar aplikasi, lalu unggah scan
        dokumen final sebelum{' '}
        <strong>{formatIsoDateTimeId(loan.expires_at ?? loan.start_at)}</strong>
        :
      </p>

      <ol className="org-manual-checklist">
        <li>Siapkan Proposal Kegiatan &amp; Surat Peminjaman Ruangan/Barang</li>
        <li>
          Lengkapi tanda tangan basah Kemahasiswaan Prodi, Wadir, dan Sarpras
        </li>
        <li>Urus SIK di Bagian Arsip dan lengkapi cap Akademik</li>
        <li>Pindai (scan) seluruh dokumen final lalu unggah di bawah ini</li>
      </ol>

      <div className="org-file-field">
        <label
          htmlFor={`final-doc-${loan.id}`}
          className="org-file-field__label"
        >
          {isRevision ? 'Unggah Ulang Dokumen Final' : 'Unggah Dokumen Final'}{' '}
          (PDF, JPG, PNG, atau ZIP — Bisa lebih dari 1 file, Maks. 10 MB/file)
        </label>
        <input
          id={`final-doc-${loan.id}`}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.zip,application/pdf,image/jpeg,image/png,application/zip,application/x-zip-compressed"
          className="org-file-input"
          onChange={(e) => {
            handleFilesChange(e.target.files);
            e.target.value = '';
          }}
        />
        {finalFiles.length > 0 && (
          <div className="org-file-list">
            {finalFiles.map((file, idx) => (
              <div
                key={`${file.name}-${file.size}-${file.lastModified}-${idx}`}
                className="org-file-hint--ok"
              >
                <span>
                  File siap unggah: <strong>{file.name}</strong> (
                  {formatFileSize(file.size)})
                </span>
                <button
                  type="button"
                  className="org-file-remove-btn"
                  aria-label={`Hapus ${file.name}`}
                  onClick={() => removeSelectedFile(idx)}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
        {fileError && (
          <p role="alert" className="org-file-hint--error">
            {fileError}
          </p>
        )}
      </div>

      <div className="org-action-box__footer">
        <Button
          variant="primary"
          size="sm"
          disabled={
            uploadMutation.isPending ||
            finalFiles.length === 0 ||
            Boolean(fileError)
          }
          onClick={() => uploadMutation.mutate()}
        >
          {uploadMutation.isPending ? (
            <>
              <Loader2 size={14} className="pj-spin" aria-hidden="true" />
              <span>Mengunggah...</span>
            </>
          ) : (
            <>
              <Upload size={14} aria-hidden="true" />
              <span>
                {isRevision
                  ? 'Unggah Ulang Dokumen Final'
                  : 'Unggah Dokumen Final'}
              </span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

function ReturnItemsChecklistBox({ loan }: { loan: RoomLoanItem }) {
  const queryClient = useQueryClient();
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    for (const item of loan.items) {
      init[item.id] = item.is_returned_checked;
    }
    return init;
  });
  const [notesMap, setNotesMap] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    for (const item of loan.items) {
      init[item.id] = item.return_condition_note ?? '';
    }
    return init;
  });

  const returnMutation = useMutation({
    mutationFn: () =>
      confirmLoanItemsReturn(
        loan.id,
        loan.items.map((item) => ({
          item_loan_id: item.id,
          is_returned_checked: Boolean(checkedMap[item.id]),
          return_condition_note: notesMap[item.id]?.trim() || null,
        })),
      ),
    onSuccess: (updated) => {
      toast.success(
        updated.status === 'completed'
          ? 'Seluruh barang ditandai sudah dikembalikan. Pengajuan selesai dan masuk arsip digital.'
          : 'Daftar pengembalian barang berhasil diperbarui.',
      );
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-loans'],
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal menyimpan ceklis pengembalian barang.',
      );
    },
  });

  const checkedCount = loan.items.filter((i) => checkedMap[i.id]).length;

  return (
    <div className="org-action-box">
      <div className="org-action-box__header">
        <Package size={16} aria-hidden="true" />
        <span>
          Ceklis Pengembalian Barang ({checkedCount}/{loan.items.length})
        </span>
      </div>

      <p className="org-action-box__desc">
        Dokumen final sudah terverifikasi Bagian Arsip. Centang seluruh barang
        yang sudah dikembalikan setelah kegiatan selesai agar pengajuan resmi
        berstatus <strong>Selesai</strong>.
      </p>

      <div className="org-return-checklist">
        {loan.items.map((item) => (
          <div key={item.id} className="org-return-checklist__row">
            <label className="org-return-checklist__check">
              <input
                type="checkbox"
                checked={Boolean(checkedMap[item.id])}
                onChange={(e) =>
                  setCheckedMap((prev) => ({
                    ...prev,
                    [item.id]: e.target.checked,
                  }))
                }
              />
              <span>
                <strong>{item.item_name ?? 'Barang'}</strong>
                {(loan.booking_dates?.length ?? 0) > 1 && item.booking_date
                  ? ' · ' + formatIsoDateId(item.booking_date)
                  : ''}{' '}
                ({item.quantity} unit)
              </span>
            </label>

            <Input
              aria-label={`Catatan kondisi ${item.item_name ?? 'barang'}`}
              placeholder="Catatan kondisi (opsional)"
              value={notesMap[item.id] ?? ''}
              onChange={(e) =>
                setNotesMap((prev) => ({ ...prev, [item.id]: e.target.value }))
              }
            />
          </div>
        ))}
      </div>

      <div className="org-action-box__footer">
        <Button
          variant="primary"
          size="sm"
          disabled={returnMutation.isPending}
          onClick={() => returnMutation.mutate()}
        >
          {returnMutation.isPending ? (
            <>
              <Loader2 size={14} className="pj-spin" aria-hidden="true" />
              <span>Menyimpan Ceklis...</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Simpan Ceklis Pengembalian</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

export function OrganisasiLoansPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as FilterTab | null;
  const highlightLoanId = Number(searchParams.get('highlight') || '0') || null;
  const [prevTabParam, setPrevTabParam] = useState<FilterTab | null>(tabParam);
  const [activeTab, setActiveTab] = useState<FilterTab>(
    tabParam && FILTER_TABS.some((t) => t.key === tabParam) ? tabParam : 'all',
  );
  const [collapsedIds, setCollapsedIds] = useState<Record<number, boolean>>({});

  function toggleCardCollapsed(loanId: number) {
    setCollapsedIds((prev) => ({ ...prev, [loanId]: !prev[loanId] }));
  }

  if (tabParam !== prevTabParam) {
    setPrevTabParam(tabParam);
    if (tabParam && FILTER_TABS.some((t) => t.key === tabParam)) {
      setActiveTab(tabParam);
    }
  }

  const loansQuery = useQuery({
    queryKey: ORGANISASI_QUERY_KEYS.myLoans('all'),
    queryFn: () => fetchMyRoomLoans('all'),
  });

  const cancelMutation = useMutation({
    mutationFn: (loanId: number) => cancelOrganizationRoomLoan(loanId),
    onSuccess: () => {
      toast.success(
        'Pengajuan dibatalkan dan slot/stok barang telah dilepaskan.',
      );
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-loans'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'calendar'],
      });
      void queryClient.invalidateQueries({
        queryKey: ORGANISASI_QUERY_KEYS.notifications,
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal membatalkan pengajuan.',
      );
    },
  });

  const loans = useMemo(() => loansQuery.data ?? [], [loansQuery.data]);

  const counts = useMemo(() => {
    return {
      all: loans.length,
      needs_action: loans.filter(
        (l) =>
          l.status === 'awaiting_final_document' ||
          l.status === 'needs_revision',
      ).length,
      verifying: loans.filter(
        (l) => l.status === 'pending_archive_verification',
      ).length,
      awaiting_return: loans.filter((l) => l.status === 'awaiting_item_return')
        .length,
      completed: loans.filter((l) => l.status === 'completed').length,
      closed: loans.filter(
        (l) => l.status === 'cancelled' || l.status === 'expired',
      ).length,
    };
  }, [loans]);

  const filteredLoans = useMemo(() => {
    switch (activeTab) {
      case 'needs_action':
        return loans.filter(
          (l) =>
            l.status === 'awaiting_final_document' ||
            l.status === 'needs_revision',
        );
      case 'verifying':
        return loans.filter((l) => l.status === 'pending_archive_verification');
      case 'awaiting_return':
        return loans.filter((l) => l.status === 'awaiting_item_return');
      case 'completed':
        return loans.filter((l) => l.status === 'completed');
      case 'closed':
        return loans.filter(
          (l) => l.status === 'cancelled' || l.status === 'expired',
        );
      default:
        return loans;
    }
  }, [loans, activeTab]);

  async function handleOpenDoc(doc: RoomLoanDocumentItem, inline: boolean) {
    try {
      await openRoomLoanDocument(doc, inline);
    } catch {
      toast.error('Gagal membuka dokumen.');
    }
  }

  return (
    <div className="org-page org-loans-page">
      {highlightLoanId && (
        <Alert tone="success">
          Pengajuan baru tersimpan dan slot/stok telah ditahan. Selesaikan
          pengurusan dokumen manual hingga mendapat cap, lalu unggah dokumen
          final pada kartu pengajuan yang ditandai di bawah ini.
        </Alert>
      )}

      {/* Header Page */}
      <header className="org-page-header org-page-header--loans">
        <div className="org-page-header__copy">
          <span className="org-page-header__eyebrow">
            Portal Organisasi / Ormawa
          </span>
          <h1 className="org-page-header__title">
            Status Pengajuan, Dokumen Final &amp; Arsip
          </h1>
          <p className="org-page-header__desc">
            Pantau satu pengajuan terpadu untuk ruangan dan barang, selesaikan
            dokumen manual dan unggah dokumen final, hingga tersimpan di arsip
            digital.
          </p>
        </div>

        <div className="org-page-header__actions">
          <Link to="/organisasi">
            <Button variant="primary" size="md">
              <Plus size={16} aria-hidden="true" />
              <span>Ajukan Peminjaman Baru</span>
            </Button>
          </Link>
        </div>
      </header>

      {/* Ringkasan KPI */}
      <section className="org-kpi-grid" aria-label="Ringkasan Status Pengajuan">
        <button
          type="button"
          className={clsx(
            'org-kpi-card',
            activeTab === 'all' && 'org-kpi-card--active',
          )}
          onClick={() => setActiveTab('all')}
        >
          <div className="org-kpi-card__top">
            <span className="org-kpi-card__label">Total Pengajuan</span>
            <span className="org-kpi-card__icon org-kpi-card__icon--primary">
              <ClipboardList size={18} strokeWidth={1.9} aria-hidden="true" />
            </span>
          </div>
          <span className="org-kpi-card__value">{counts.all}</span>
          <span className="org-kpi-card__hint">Seluruh riwayat pengajuan</span>
        </button>

        <button
          type="button"
          className={clsx(
            'org-kpi-card',
            activeTab === 'needs_action' && 'org-kpi-card--active',
          )}
          onClick={() => setActiveTab('needs_action')}
        >
          <div className="org-kpi-card__top">
            <span className="org-kpi-card__label">Butuh Dokumen / Revisi</span>
            <span className="org-kpi-card__icon org-kpi-card__icon--warning">
              <FileUp size={18} strokeWidth={1.9} aria-hidden="true" />
            </span>
          </div>
          <span className="org-kpi-card__value">{counts.needs_action}</span>
          <span className="org-kpi-card__hint">Perlu unggah atau revisi</span>
        </button>

        <button
          type="button"
          className={clsx(
            'org-kpi-card',
            activeTab === 'awaiting_return' && 'org-kpi-card--active',
          )}
          onClick={() => setActiveTab('awaiting_return')}
        >
          <div className="org-kpi-card__top">
            <span className="org-kpi-card__label">Pengembalian Barang</span>
            <span className="org-kpi-card__icon org-kpi-card__icon--info">
              <Package size={18} strokeWidth={1.9} aria-hidden="true" />
            </span>
          </div>
          <span className="org-kpi-card__value">{counts.awaiting_return}</span>
          <span className="org-kpi-card__hint">Menunggu ceklis kembali</span>
        </button>

        <button
          type="button"
          className={clsx(
            'org-kpi-card',
            activeTab === 'completed' && 'org-kpi-card--active',
          )}
          onClick={() => setActiveTab('completed')}
        >
          <div className="org-kpi-card__top">
            <span className="org-kpi-card__label">Selesai (Arsip Digital)</span>
            <span className="org-kpi-card__icon org-kpi-card__icon--success">
              <Archive size={18} strokeWidth={1.9} aria-hidden="true" />
            </span>
          </div>
          <span className="org-kpi-card__value">{counts.completed}</span>
          <span className="org-kpi-card__hint">
            Terverifikasi &amp; terarsip
          </span>
        </button>
      </section>

      {/* Filter Tabs */}
      <div className="org-tabs-bar" role="tablist" aria-label="Filter status">
        {FILTER_TABS.map((tab) => {
          const count = counts[tab.key];
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={clsx('org-tab-btn', isActive && 'org-tab-btn--active')}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="org-tab-count">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loansQuery.isLoading ? (
        <Card>
          <div className="org-loading-box">
            <Loader2 size={18} className="org-spin" aria-hidden="true" />
            <span>Memuat daftar pengajuan organisasi...</span>
          </div>
        </Card>
      ) : loansQuery.isError ? (
        <Alert tone="danger">
          Gagal memuat data pengajuan. Pastikan koneksi server berjalan baik.
        </Alert>
      ) : filteredLoans.length === 0 ? (
        <Card>
          <div className="org-empty-state">
            <FileCheck2 size={28} aria-hidden="true" />
            <h3 className="org-empty-state__title">Belum Ada Pengajuan</h3>
            <p className="org-empty-state__desc">
              Tidak ada pengajuan pada kategori ini. Mulai dari halaman kalender
              untuk memilih ruangan dan barang kegiatan.
            </p>
            <Link to="/organisasi">
              <Button variant="primary" size="sm">
                <span>Buka Kalender &amp; Ajukan</span>
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="org-loan-list">
          {filteredLoans.map((loan) => {
            const statusMeta = getRoomLoanStatusMeta(loan.status);
            const execMeta = getExecutionStatusMeta(loan.execution_status);
            const canCancel = CANCELLABLE_STATUSES.includes(loan.status);
            const isCollapsed = Boolean(collapsedIds[loan.id]);

            return (
              <article
                key={loan.id}
                className={clsx(
                  'org-loan-card',
                  highlightLoanId === loan.id && 'org-loan-card--highlighted',
                  isCollapsed && 'org-loan-card--collapsed',
                )}
                data-testid={`org-loan-card-${loan.id}`}
              >
                <div className="org-loan-card__head">
                  <div>
                    <div className="org-loan-card__badges">
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      <Badge tone={execMeta.tone}>{execMeta.label}</Badge>
                      {loan.room ? (
                        <Badge tone="secondary">
                          <span className="org-mono">
                            {loan.room.short_code ?? loan.room.code}
                          </span>
                        </Badge>
                      ) : (
                        <Badge tone="secondary">Barang Saja</Badge>
                      )}
                      {loan.has_items && (
                        <Badge tone="secondary">
                          <Package size={12} aria-hidden="true" />
                          <span>{loan.items.length} jenis barang</span>
                        </Badge>
                      )}
                    </div>
                    <h2 className="org-loan-card__title">{loan.event_name}</h2>
                    <div className="org-loan-card__sub">
                      {loan.organization_name} • PIC: {loan.pic_name ?? '-'} (
                      {loan.pic_phone ?? '-'})
                    </div>
                  </div>

                  <div className="org-loan-card__actions">
                    {(loan.status === 'completed' ||
                      loan.status === 'awaiting_item_return') && (
                      <Link to={`/organisasi/pengajuan/${loan.id}/bukti`}>
                        <Button variant="outline" size="sm">
                          <Archive size={14} aria-hidden="true" />
                          <span>Ringkasan Arsip</span>
                        </Button>
                      </Link>
                    )}

                    {canCancel && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate(loan.id)}
                      >
                        <XCircle size={14} aria-hidden="true" />
                        <span>Batalkan</span>
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="sm"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleCardCollapsed(loan.id)}
                    >
                      {isCollapsed ? (
                        <>
                          <ChevronDown size={14} aria-hidden="true" />
                          <span>Lihat Selengkapnya</span>
                        </>
                      ) : (
                        <>
                          <ChevronUp size={14} aria-hidden="true" />
                          <span>Tutup</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {!isCollapsed && (
                  <>
                    {/* Progress Stepper */}
                    <LoanStatusStepper loan={loan} />

                    {/* Metadata Grid */}
                    <div className="org-meta-grid">
                      <div className="org-meta-item">
                        <span className="org-meta-item__label">
                          Tanggal &amp; Jam
                        </span>
                        <span className="org-meta-item__value">
                          <Calendar size={14} aria-hidden="true" />
                          <span>
                            {loan.day_name ?? ''} {formatRoomLoanDates(loan)}
                          </span>
                        </span>
                        <span className="org-meta-item__value">
                          <Clock size={14} aria-hidden="true" />
                          <span>
                            {loan.start_time ?? '-'} – {loan.end_time ?? '-'}
                          </span>
                        </span>
                      </div>

                      <div className="org-meta-item">
                        <span className="org-meta-item__label">
                          Ruangan &amp; Peserta
                        </span>
                        {loan.room ? (
                          <>
                            <span className="org-meta-item__value">
                              <MapPin size={14} aria-hidden="true" />
                              <span>
                                {loan.room.name} (
                                {loan.room.building_name ?? ''})
                              </span>
                            </span>
                            <span className="org-meta-item__value">
                              <Users size={14} aria-hidden="true" />
                              <span>{loan.attendee_count ?? '-'} peserta</span>
                            </span>
                          </>
                        ) : (
                          <span className="org-meta-item__value">
                            Tidak meminjam ruangan
                          </span>
                        )}
                      </div>

                      <div className="org-meta-item">
                        <span className="org-meta-item__label">
                          Status Slot / Arsip
                        </span>
                        <span className="org-meta-item__value">
                          {loan.archived_at
                            ? `Diarsipkan ${formatIsoDateTimeId(loan.archived_at)}`
                            : loan.is_holding_slot
                              ? 'Slot & stok sedang ditahan'
                              : 'Slot & stok telah dilepaskan'}
                        </span>
                      </div>
                    </div>

                    {/* Daftar Barang Dipinjam */}
                    {loan.items.length > 0 && (
                      <div>
                        <h3 className="org-section-label">
                          Barang yang Dipinjam
                        </h3>
                        <div className="org-items-summary-list">
                          {loan.items.map((item) => (
                            <div
                              key={item.id}
                              className="org-items-summary-row"
                            >
                              <span>
                                <strong>{item.item_name ?? 'Barang'}</strong>
                                {(loan.booking_dates?.length ?? 0) > 1 &&
                                item.booking_date
                                  ? ' · ' + formatIsoDateId(item.booking_date)
                                  : ''}{' '}
                                (
                                <span className="org-mono">
                                  {item.item_code ?? '-'}
                                </span>
                                ) — <strong>{item.quantity} unit</strong>
                                {item.return_condition_note && (
                                  <span className="org-muted-text">
                                    {' '}
                                    • Catatan: {item.return_condition_note}
                                  </span>
                                )}
                              </span>
                              <Badge
                                tone={
                                  item.is_returned_checked
                                    ? 'success'
                                    : 'accent'
                                }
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

                    {/* Dokumen Final Terunggah */}
                    {loan.documents.length > 0 && (
                      <div>
                        <h3 className="org-section-label">
                          Dokumen Final ({loan.documents.length} file)
                        </h3>
                        <div className="org-doc-grid">
                          {loan.documents.map((doc) => (
                            <div
                              key={doc.id}
                              className="org-doc-item org-doc-item--highlight"
                            >
                              <div className="org-doc-item__info">
                                <span className="org-doc-item__type">
                                  <FileText
                                    size={13}
                                    style={{
                                      display: 'inline',
                                      verticalAlign: '-2px',
                                      marginRight: '4px',
                                    }}
                                    aria-hidden="true"
                                  />
                                  {doc.document_type_label}
                                </span>
                                <span
                                  className="org-doc-item__name"
                                  title={doc.original_filename}
                                >
                                  {doc.original_filename}
                                </span>
                                <span className="org-doc-item__meta">
                                  v{doc.version} •{' '}
                                  {formatFileSize(doc.size_bytes)}
                                </span>
                              </div>
                              <div className="org-doc-actions">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Lihat ${doc.original_filename}`}
                                  onClick={() => void handleOpenDoc(doc, true)}
                                >
                                  <ExternalLink size={13} aria-hidden="true" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Unduh ${doc.original_filename}`}
                                  onClick={() => void handleOpenDoc(doc, false)}
                                >
                                  <Download size={13} aria-hidden="true" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Panel Aksi Sesuai Status */}
                    {(loan.status === 'awaiting_final_document' ||
                      loan.status === 'needs_revision') && (
                      <UploadFinalDocumentBox loan={loan} />
                    )}

                    {loan.status === 'pending_archive_verification' && (
                      <Alert tone="info">
                        Dokumen final telah diunggah pada{' '}
                        <strong>
                          {formatIsoDateTimeId(
                            loan.final_document_submitted_at,
                          )}
                        </strong>{' '}
                        dan sedang diperiksa oleh Bagian Arsip.
                      </Alert>
                    )}

                    {loan.status === 'awaiting_item_return' && (
                      <ReturnItemsChecklistBox loan={loan} />
                    )}

                    {loan.status === 'completed' && (
                      <Alert tone="success">
                        <div className="org-inline-banner-row">
                          <span>
                            Pengajuan selesai dan resmi tersimpan dalam arsip
                            digital.
                          </span>
                          <Link to={`/organisasi/pengajuan/${loan.id}/bukti`}>
                            <Button variant="primary" size="sm">
                              <Archive size={14} aria-hidden="true" />
                              <span>Lihat Bukti Arsip</span>
                            </Button>
                          </Link>
                        </div>
                      </Alert>
                    )}

                    {loan.status === 'expired' && (
                      <Alert tone="danger">
                        Pengajuan kedaluwarsa karena dokumen final belum lengkap
                        diunggah sebelum waktu kegiatan dimulai. Slot ruangan
                        dan stok barang telah dilepaskan.
                      </Alert>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      <OrgNotificationPanel />
    </div>
  );
}
