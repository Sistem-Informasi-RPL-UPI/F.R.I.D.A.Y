import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileCheck2,
  FileUp,
  Info,
  Loader2,
  Package,
  Plus,
  Upload,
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
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';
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
  getRoomLoanStepperSteps,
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
  { key: 'verifying', label: 'Verifikasi ke Admin' },
  { key: 'awaiting_return', label: 'Pengembalian Barang' },
  { key: 'completed', label: 'Selesai (Arsip)' },
  { key: 'closed', label: 'Dibatalkan / Kedaluwarsa' },
];

const CANCELLABLE_STATUSES: ReadonlyArray<RoomLoanStatus> = [
  'awaiting_final_document',
  'pending_archive_verification',
  'needs_revision',
];

function getFileBadgeLabel(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'PDF';
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') return 'IMG';
  if (ext === 'zip') return 'ZIP';
  return 'DOC';
}

function getLoanStageSummary(loan: RoomLoanItem): {
  current: number;
  total: number;
  description: string;
  isAttention: boolean;
} {
  const steps = getRoomLoanStepperSteps(loan);
  const total = steps.length;
  const activeIdx = steps.findIndex(
    (s) =>
      s.state === 'active' || s.state === 'warning' || s.state === 'danger',
  );
  const current =
    loan.status === 'completed' ? total : activeIdx >= 0 ? activeIdx + 1 : 1;

  switch (loan.status) {
    case 'awaiting_final_document':
      return {
        current,
        total,
        description: 'Menunggu unggah dokumen bertanda tangan',
        isAttention: true,
      };
    case 'needs_revision':
      return {
        current,
        total,
        description: 'Perlu revisi dokumen final',
        isAttention: true,
      };
    case 'pending_archive_verification':
      return {
        current,
        total,
        description: 'Dokumen diunggah, menunggu verifikasi Admin',
        isAttention: false,
      };
    case 'awaiting_item_return':
      return {
        current,
        total,
        description: 'Menunggu ceklis pengembalian barang',
        isAttention: true,
      };
    case 'completed':
      return {
        current,
        total,
        description: 'Selesai dan tersimpan di arsip digital',
        isAttention: false,
      };
    case 'cancelled':
      return {
        current,
        total,
        description: 'Pengajuan dibatalkan',
        isAttention: false,
      };
    case 'expired':
      return {
        current,
        total,
        description: 'Pengajuan kedaluwarsa',
        isAttention: false,
      };
  }
}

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
        <li>
          <strong className="org-manual-checklist__title">
            Penyiapan Dokumen
          </strong>
          <span className="org-manual-checklist__desc">
            Siapkan Proposal Kegiatan, Surat Peminjaman Ruangan, dan Surat
            Peminjaman Barang.
          </span>
        </li>
        <li>
          <strong className="org-manual-checklist__title">
            Pengesahan Dokumen
          </strong>
          <span className="org-manual-checklist__desc">
            Lengkapi tanda tangan basah dari Kemahasiswaan Prodi, Wadir, dan
            Sarpras pada dokumen yang memerlukan pengesahan.
          </span>
        </li>
        <li>
          <strong className="org-manual-checklist__title">
            Pengurusan SIK
          </strong>
          <span className="org-manual-checklist__desc">
            Urus SIK di Bagian Arsip dan lengkapi cap pengesahan dari Bagian
            Akademik.
          </span>
        </li>
        <li>
          <strong className="org-manual-checklist__title">
            Pemindaian Dokumen
          </strong>
          <span className="org-manual-checklist__desc">
            Pindai (scan) seluruh dokumen final yang telah dilengkapi tanda
            tangan basah dan cap pengesahan sesuai kebutuhan.
          </span>
        </li>
        <li>
          <strong className="org-manual-checklist__title">
            Pengumpulan Dokumen
          </strong>
          <span className="org-manual-checklist__desc">
            Unggah seluruh hasil scan dokumen final melalui kolom pengumpulan
            yang tersedia di aplikasi.
          </span>
        </li>
      </ol>

      <div className="org-file-field">
        <label
          htmlFor={`final-doc-${loan.id}`}
          className="org-file-field__label"
        >
          {isRevision ? 'Unggah Ulang Dokumen Final' : 'Unggah Dokumen Final'}{' '}
          (PDF only — Bisa lebih dari 1 file, Min. 150 KB, Maks. 1 MB/file)
        </label>
        <input
          id={`final-doc-${loan.id}`}
          type="file"
          multiple
          accept=".pdf,application/pdf"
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

  const pendingItems = loan.items.filter((item) => !item.is_returned_checked);
  const savedReturnedCount = loan.items.length - pendingItems.length;
  const newlyCheckedCount = pendingItems.filter((item) =>
    Boolean(checkedMap[item.id]),
  ).length;
  const checkedCount = savedReturnedCount + newlyCheckedCount;

  const returnMutation = useMutation({
    mutationFn: () =>
      confirmLoanItemsReturn(
        loan.id,
        loan.items.map((item) =>
          item.is_returned_checked
            ? {
                item_loan_id: item.id,
                is_returned_checked: true,
                return_condition_note: item.return_condition_note ?? null,
              }
            : {
                item_loan_id: item.id,
                is_returned_checked: Boolean(checkedMap[item.id]),
                return_condition_note: notesMap[item.id]?.trim() || null,
              },
        ),
      ),
    onSuccess: (updated) => {
      toast.success(
        updated.status === 'completed'
          ? 'Seluruh barang ditandai sudah dikembalikan. Pengajuan selesai dan masuk arsip digital.'
          : 'Barang yang diceklis tersimpan sebagai sudah dikembalikan.',
      );
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'room-loans'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['organisasi', 'item-availability'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'room-loans'],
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

  if (pendingItems.length === 0) {
    return null;
  }

  return (
    <div className="org-action-box">
      <div className="org-action-box__header">
        <Package size={16} aria-hidden="true" />
        <span>
          Ceklis Pengembalian Barang ({checkedCount}/{loan.items.length})
        </span>
      </div>

      <p className="org-action-box__desc">
        Dokumen final sudah terverifikasi Bagian Arsip. Anda dapat mencentang
        barang satu per satu atau bertahap; barang yang sudah disimpan akan
        langsung tercatat di Admin dan hilang dari daftar ceklis ini.
      </p>

      <div className="org-return-checklist">
        {pendingItems.map((item) => (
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
          disabled={returnMutation.isPending || newlyCheckedCount === 0}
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
  const [collapsedTables, setCollapsedTables] = useState<
    Record<number, boolean>
  >({});
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  function toggleCardCollapsed(loanId: number) {
    setCollapsedIds((prev) => ({ ...prev, [loanId]: !prev[loanId] }));
  }

  function toggleTableCollapsed(loanId: number) {
    setCollapsedTables((prev) => ({ ...prev, [loanId]: !prev[loanId] }));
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
        queryKey: ['organisasi', 'item-availability'],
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

  const sortedLoans = useMemo(() => {
    const items = [...filteredLoans];
    items.sort((a, b) => {
      const timeA = Date.parse(a.created_at || a.booking_date || '') || 0;
      const timeB = Date.parse(b.created_at || b.booking_date || '') || 0;
      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });
    return items;
  }, [filteredLoans, sortOrder]);

  const collapsedCount = sortedLoans.filter((l) =>
    Boolean(collapsedIds[l.id]),
  ).length;
  const expandedCount = sortedLoans.length - collapsedCount;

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

      {/* Workspace 2 Kolom: Daftar Pengajuan (kiri) + Notifikasi (kanan) */}
      <div
        className={clsx(
          'org-loans-workspace',
          expandedCount === 0 && 'org-loans-workspace--all-collapsed',
        )}
      >
        <div className="org-loans-toolbar">
          <span className="org-loans-toolbar__summary">
            Daftar Pengajuan ({sortedLoans.length} · {expandedCount} Terbuka,{' '}
            {collapsedCount} Terlipat)
          </span>

          <div className="org-sort-control">
            <Select
              value={sortOrder}
              onValueChange={(value) =>
                setSortOrder(value === 'oldest' ? 'oldest' : 'newest')
              }
            >
              <SelectTrigger
                aria-label="Urutkan pengajuan"
                className="org-sort-control__trigger"
              >
                <span className="org-sort-control__label">
                  <ArrowUpDown size={14} aria-hidden="true" />
                  <span>Urutkan:</span>
                  <SelectValue>
                    {sortOrder === 'oldest' ? 'Terlama' : 'Terbaru'}
                  </SelectValue>
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Terbaru</SelectItem>
                <SelectItem value="oldest">Terlama</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="org-loans-main">
          {loansQuery.isLoading ? (
            <Card>
              <div className="org-loading-box">
                <Loader2 size={18} className="org-spin" aria-hidden="true" />
                <span>Memuat daftar pengajuan organisasi...</span>
              </div>
            </Card>
          ) : loansQuery.isError ? (
            <Alert tone="danger">
              Gagal memuat data pengajuan. Pastikan koneksi server berjalan
              baik.
            </Alert>
          ) : sortedLoans.length === 0 ? (
            <Card>
              <div className="org-empty-state">
                <FileCheck2 size={28} aria-hidden="true" />
                <h3 className="org-empty-state__title">Belum Ada Pengajuan</h3>
                <p className="org-empty-state__desc">
                  Tidak ada pengajuan pada kategori ini. Mulai dari halaman
                  kalender untuk memilih ruangan dan barang kegiatan.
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
              {sortedLoans.map((loan) => {
                const statusMeta = getRoomLoanStatusMeta(loan.status);
                const execMeta = getExecutionStatusMeta(loan.execution_status);
                const canCancel = CANCELLABLE_STATUSES.includes(loan.status);
                const isCollapsed = Boolean(collapsedIds[loan.id]);
                const isTableCollapsed = Boolean(collapsedTables[loan.id]);
                const roomLabel = loan.room
                  ? (loan.room.short_code ?? loan.room.code)
                  : 'Barang Saja';
                const itemCountLabel = loan.has_items
                  ? `${loan.items.length} item barang`
                  : 'Tanpa barang';
                const stage = getLoanStageSummary(loan);

                return (
                  <article
                    key={loan.id}
                    className={clsx(
                      'org-loan-card',
                      highlightLoanId === loan.id &&
                        'org-loan-card--highlighted',
                      isCollapsed && 'org-loan-card--collapsed',
                    )}
                    data-testid={`org-loan-card-${loan.id}`}
                  >
                    <div className="org-loan-card__head">
                      <div className="org-loan-card__head-copy">
                        <div className="org-loan-card__meta-line">
                          <Badge tone={statusMeta.tone}>
                            {statusMeta.label}
                          </Badge>
                          <span className="org-loan-card__inline-meta">
                            {isCollapsed
                              ? `${formatRoomLoanDates(loan)} · ${roomLabel} · ${itemCountLabel}`
                              : `${execMeta.label} · ${roomLabel} · ${itemCountLabel}`}
                          </span>
                        </div>
                        <h2 className="org-loan-card__title">
                          {loan.event_name}
                        </h2>
                        {isCollapsed ? (
                          <div
                            className={clsx(
                              'org-loan-card__stage-note',
                              stage.isAttention &&
                                'org-loan-card__stage-note--warning',
                            )}
                          >
                            Tahap {stage.current}/{stage.total} ·{' '}
                            {stage.description}
                          </div>
                        ) : (
                          <div className="org-loan-card__sub">
                            {loan.organization_name} · PIC:{' '}
                            {loan.pic_name ?? '-'} ({loan.pic_phone ?? '-'})
                          </div>
                        )}
                      </div>

                      <div className="org-loan-card__actions">
                        {isCollapsed ? (
                          <Button
                            variant="outline"
                            size="sm"
                            aria-expanded={false}
                            onClick={() => toggleCardCollapsed(loan.id)}
                          >
                            <span>Detail</span>
                            <ChevronDown size={14} aria-hidden="true" />
                          </Button>
                        ) : (
                          <>
                            {(loan.status === 'completed' ||
                              loan.status === 'awaiting_item_return') && (
                              <Link
                                to={`/organisasi/pengajuan/${loan.id}/bukti`}
                              >
                                <Button variant="outline" size="sm">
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
                              variant="outline"
                              size="sm"
                              aria-expanded={true}
                              onClick={() => toggleCardCollapsed(loan.id)}
                            >
                              <span>Tutup</span>
                              <ChevronUp size={14} aria-hidden="true" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {!isCollapsed && (
                      <>
                        {/* Progress Stepper */}
                        <LoanStatusStepper loan={loan} />

                        {/* Clean 3-Column Metadata */}
                        <div className="org-meta-grid org-meta-grid--clean">
                          <div className="org-meta-item">
                            <span className="org-meta-item__label">
                              Tanggal &amp; Jam
                            </span>
                            <span className="org-meta-item__value">
                              {loan.day_name ? `${loan.day_name}, ` : ''}
                              {formatRoomLoanDates(loan)}
                            </span>
                            <span className="org-meta-item__sub">
                              {loan.start_time ?? '-'} – {loan.end_time ?? '-'}{' '}
                              WIB
                            </span>
                          </div>

                          <div className="org-meta-item">
                            <span className="org-meta-item__label">
                              Ruangan &amp; Peserta
                            </span>
                            {loan.room ? (
                              <>
                                <span className="org-meta-item__value">
                                  {loan.room.name} (
                                  {loan.room.building_name ?? ''})
                                </span>
                                <span className="org-meta-item__sub">
                                  {loan.attendee_count ?? '-'} peserta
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

                        {/* Daftar Barang Dipinjam (Tabel Ringkas + Lipat Tabel) */}
                        {loan.items.length > 0 && (
                          <div className="org-items-section">
                            <div className="org-items-section__head">
                              <h3 className="org-section-label">
                                Barang yang Dipinjam
                              </h3>
                              <div className="org-items-section__right">
                                <span className="org-muted-text">
                                  {loan.items.length} item ·{' '}
                                  {formatRoomLoanDates(loan)}
                                </span>
                                <button
                                  type="button"
                                  className="org-table-toggle-icon-btn"
                                  aria-expanded={!isTableCollapsed}
                                  aria-label={
                                    isTableCollapsed
                                      ? 'Lihat tabel'
                                      : 'Lipat tabel'
                                  }
                                  title={
                                    isTableCollapsed
                                      ? 'Lihat tabel'
                                      : 'Lipat tabel'
                                  }
                                  onClick={() => toggleTableCollapsed(loan.id)}
                                >
                                  {isTableCollapsed ? (
                                    <ChevronDown size={14} aria-hidden="true" />
                                  ) : (
                                    <ChevronUp size={14} aria-hidden="true" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {!isTableCollapsed && (
                              <div className="org-items-table-wrap">
                                <table className="org-items-table">
                                  <thead>
                                    <tr>
                                      <th>Nama Barang</th>
                                      <th>Kode</th>
                                      <th>Tanggal</th>
                                      <th>Qty</th>
                                      <th>Status</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {loan.items.map((item) => (
                                      <tr key={item.id}>
                                        <td>
                                          <strong>
                                            {item.item_name ?? 'Barang'}
                                          </strong>
                                          {item.return_condition_note && (
                                            <span className="org-items-table__note">
                                              Catatan:{' '}
                                              {item.return_condition_note}
                                            </span>
                                          )}
                                        </td>
                                        <td className="org-mono">
                                          {item.item_code ?? '-'}
                                        </td>
                                        <td>
                                          {formatIsoDateId(
                                            item.booking_date ??
                                              loan.booking_date,
                                          )}
                                        </td>
                                        <td>{item.quantity} unit</td>
                                        <td>
                                          <span
                                            className={
                                              item.is_returned_checked
                                                ? 'org-items-table__status--done'
                                                : 'org-items-table__status--pending'
                                            }
                                          >
                                            {item.is_returned_checked
                                              ? 'Dikembalikan'
                                              : 'Belum Dikembalikan'}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Dokumen Final Terunggah */}
                        {loan.documents.length > 0 && (
                          <div>
                            <h3 className="org-section-label">
                              Dokumen Final ({loan.documents.length} file)
                            </h3>
                            <div className="org-doc-list">
                              {loan.documents.map((doc) => (
                                <div key={doc.id} className="org-doc-row">
                                  <span
                                    className="org-doc-row__ext"
                                    aria-hidden="true"
                                  >
                                    {getFileBadgeLabel(doc.original_filename)}
                                  </span>
                                  <div className="org-doc-row__info">
                                    <div className="org-doc-row__title-group">
                                      <span>{doc.document_type_label}</span>
                                      <span aria-hidden="true">·</span>
                                      <span
                                        className="org-doc-row__filename"
                                        title={doc.original_filename}
                                      >
                                        {doc.original_filename}
                                      </span>
                                    </div>
                                    <span className="org-doc-row__meta">
                                      v{doc.version} ·{' '}
                                      {formatFileSize(doc.size_bytes)}
                                    </span>
                                  </div>
                                  <div className="org-doc-row__actions">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      aria-label={`Lihat ${doc.original_filename}`}
                                      onClick={() =>
                                        void handleOpenDoc(doc, true)
                                      }
                                    >
                                      Pratinjau
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      aria-label={`Unduh ${doc.original_filename}`}
                                      onClick={() =>
                                        void handleOpenDoc(doc, false)
                                      }
                                    >
                                      Unduh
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
                          <div className="org-completed-banner">
                            <span>
                              Pengajuan selesai dan resmi tersimpan dalam arsip
                              digital.
                            </span>
                            <Link to={`/organisasi/pengajuan/${loan.id}/bukti`}>
                              <Button
                                variant="primary"
                                size="sm"
                                className="org-btn-success"
                              >
                                <span>Lihat Bukti Arsip</span>
                              </Button>
                            </Link>
                          </div>
                        )}

                        {loan.status === 'expired' && (
                          <Alert tone="danger">
                            Pengajuan kedaluwarsa karena dokumen final belum
                            lengkap diunggah sebelum waktu kegiatan dimulai.
                            Slot ruangan dan stok barang telah dilepaskan.
                          </Alert>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <aside className="org-loans-aside" aria-label="Panel Notifikasi">
          <OrgNotificationPanel />
        </aside>
      </div>
    </div>
  );
}
