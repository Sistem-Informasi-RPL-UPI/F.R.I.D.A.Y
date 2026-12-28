import {
  fetchItemTransactions,
  reviewItemTransaction,
} from '../api/itemTransactions';
import { EmptyState, ErrorState } from '@/shared/components';
import { Check, Eye, FileText, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/shared/api/client';
import {
  Badge,
  Card,
  Dialog,
  DialogContent,
  DialogTitle,
  Input,
  Pagination,
} from '../../../shared/ui';
import {
  createAdminFacilityItem,
  deleteAdminFacilityItem,
  fetchAdminFacilityItems,
  updateAdminFacilityItem,
} from '../api/adminItemsApi';
import { AdminItemCatalog } from '../components/AdminItemCatalog';
import { AdminReportExportMenu } from '../components/AdminReportExportMenu';
import { exportItemLoansReportCsv } from '../utils/adminReportExport';
import {
  ITEM_STOCK_CHANGED_EVENT,
  getBorrowerLabel,
  getPurposeLabel,
  getStatusMeta,
  type AdminItemFormData,
  type ItemLoanRecord,
  type ItemLoanStatus,
  type LoanItem,
} from '@/shared/item-loans/items';

function WritingHandIcon() {
  return (
    <svg
      width={17}
      height={17}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L8.5 18.5 4 20l1.5-4.5Z" />
      <path d="M12.5 8.5c1.8-.8 3.8-.5 5 .8 1.3 1.4 1.2 3.6-.2 4.9l-2.8 2.8a3.2 3.2 0 0 1-3.9.4" />
      <path d="M9.5 11.5 12 14" />
      <path d="M3 20.5h7" />
    </svg>
  );
}

function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function formatScheduleRange(record: ItemLoanRecord): string {
  const startLabel = formatShortDate(record.tanggalPinjam);
  const endLabel = formatShortDate(record.tanggalKembali);
  if (record.tanggalPinjam === record.tanggalKembali) {
    return `${startLabel} · ${record.jamMulai}–${record.jamSelesai}`;
  }
  return `${startLabel} – ${endLabel} · ${record.jamMulai}–${record.jamSelesai}`;
}

const ITEMS_PER_PAGE = 5;
const AUTO_REFRESH_INTERVAL_MS = 10_000;

export function AdminPeminjamanBarangPage({
  readOnly = false,
  store,
}: {
  store?: {
    load: () => { items: LoanItem[]; records: ItemLoanRecord[] };
    save: (items: LoanItem[], records: ItemLoanRecord[]) => void;
    review: (target: ItemLoanRecord, status: ItemLoanStatus) => void;
  };
  readOnly?: boolean;
}) {
  const useBackend = !store;
  const [initialState] = useState(
    () => store?.load() ?? { items: [], records: [] },
  );
  const [deciding, setDeciding] = useState(false);
  const [items, setItems] = useState<LoanItem[]>(() =>
    useBackend ? [] : initialState.items,
  );
  const [isLoadingItems, setIsLoadingItems] = useState(useBackend);
  const [historyError, setHistoryError] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [records, setRecords] = useState<ItemLoanRecord[]>(
    initialState.records,
  );
  const [search, setSearch] = useState('');
  const [orgPage, setOrgPage] = useState(1);
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const isMountedRef = useRef(true);
  const isRefreshingRef = useRef(false);
  const requestVersion = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshBackendItems = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!useBackend || (options?.silent && isRefreshingRef.current)) {
        return;
      }
      isRefreshingRef.current = true;
      const version = ++requestVersion.current;
      try {
        const [catalog, history] = await Promise.allSettled([
          fetchAdminFacilityItems(),
          fetchItemTransactions(),
        ]);
        if (!isMountedRef.current || version !== requestVersion.current) return;
        if (catalog.status === 'fulfilled') setItems(catalog.value);
        if (history.status === 'fulfilled') setRecords(history.value);
        setItemsError(
          catalog.status === 'rejected' ? 'Katalog barang gagal dimuat.' : null,
        );
        setHistoryError(history.status === 'rejected');
      } finally {
        if (version === requestVersion.current) isRefreshingRef.current = false;
        if (isMountedRef.current && version === requestVersion.current) {
          setIsLoadingItems(false);
        }
      }
    },
    [useBackend],
  );

  const syncLocalLoanState = useCallback(() => {
    if (!store) return;
    const latest = store.load();
    setItems(latest.items);
    setRecords(latest.records);
  }, [store]);

  useEffect(() => {
    const initialRefresh = window.setTimeout(
      () => void refreshBackendItems(),
      0,
    );

    const triggerAutoRefresh = () => {
      if (useBackend) {
        void refreshBackendItems({ silent: true });
      } else {
        syncLocalLoanState();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerAutoRefresh();
      }
    };

    const handleStockEvent = () => {
      triggerAutoRefresh();
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        triggerAutoRefresh();
      }
    }, AUTO_REFRESH_INTERVAL_MS);

    window.addEventListener('focus', triggerAutoRefresh);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener(ITEM_STOCK_CHANGED_EVENT, handleStockEvent);

    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', triggerAutoRefresh);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener(ITEM_STOCK_CHANGED_EVENT, handleStockEvent);
    };
  }, [useBackend, refreshBackendItems, syncLocalLoanState]);

  const selectedRecord = selectedLoanId
    ? (records.find((record) => record.id === selectedLoanId) ?? null)
    : null;

  async function handleDecision(
    recordId: string,
    nextStatus: ItemLoanStatus,
  ): Promise<void> {
    const targetRecord = records.find((record) => record.id === recordId);
    if (!targetRecord || targetRecord.status === nextStatus) {
      return;
    }

    if (readOnly || deciding || targetRecord.roomLoanId) return;
    if (useBackend) {
      const reason =
        nextStatus === 'ditolak'
          ? window.prompt('Alasan penolakan')?.trim()
          : undefined;
      if (nextStatus === 'ditolak' && !reason) return;
      setDeciding(true);
      try {
        await reviewItemTransaction(recordId, nextStatus, reason);
        toast.success('Status peminjaman diperbarui.');
        await refreshBackendItems();
      } catch (error) {
        toast.error(
          error instanceof ApiError
            ? error.message
            : 'Status peminjaman gagal diperbarui.',
        );
      } finally {
        setDeciding(false);
      }
      return;
    }
    store.review(targetRecord, nextStatus);
    syncLocalLoanState();
  }

  function handleItemsChange(nextItems: LoanItem[]): void {
    setItems(nextItems);
    store?.save(nextItems, records);
  }

  async function handleCreateItem(form: AdminItemFormData): Promise<boolean> {
    try {
      const created = await createAdminFacilityItem(form);
      setItems((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      toast.success(
        `Barang "${created.name}" berhasil ditambahkan dan terintegrasi ke portal organisasi.`,
      );
      void refreshBackendItems({ silent: true });
      return true;
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Gagal menambahkan barang baru ke server.';
      toast.error('Gagal Menambahkan Barang', { description: message });
      return false;
    }
  }

  async function handleUpdateItem(
    item: LoanItem,
    form: AdminItemFormData,
  ): Promise<boolean> {
    try {
      const updated = await updateAdminFacilityItem(item, form);
      setItems((prev) =>
        prev.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
      toast.success(`Perubahan barang "${updated.name}" berhasil disimpan.`);
      void refreshBackendItems({ silent: true });
      return true;
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Gagal memperbarui data barang di server.';
      toast.error('Gagal Memperbarui Barang', { description: message });
      return false;
    }
  }

  async function handleDeleteItem(item: LoanItem): Promise<boolean> {
    try {
      await deleteAdminFacilityItem(item.id);
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
      toast.success(`Barang "${item.name}" berhasil dihapus dari inventaris.`);
      void refreshBackendItems({ silent: true });
      return true;
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Gagal menghapus barang dari server.';
      toast.error('Gagal Menghapus Barang', { description: message });
      return false;
    }
  }

  const query = search.trim().toLowerCase();
  const filtered = records.filter((record) => {
    if (!query) {
      return true;
    }

    return [
      record.referenceNo,
      record.borrowerName,
      record.borrowerNim,
      record.itemName,
      record.namaOrganisasi ?? '',
      record.namaKegiatan ?? '',
      record.ruangan ?? '',
      record.dokumenSuratName ?? '',
    ].some((value) => value.toLowerCase().includes(query));
  });

  const transactions = filtered.filter(
    (item) => item.borrowerType !== 'pj_mahasiswa',
  );

  function renderAdminActions(record: ItemLoanRecord, inModal = false) {
    return (
      <div className="admin-loan-actions">
        {!inModal ? (
          <button
            type="button"
            className="admin-loan-icon-btn admin-loan-icon-btn--neutral"
            aria-label="Lihat Selengkapnya"
            title="Lihat Selengkapnya"
            onClick={() => setSelectedLoanId(record.id)}
          >
            <Eye size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}

        {record.roomLoanId ? (
          <a
            href={`/admin/peminjaman-ruangan?loan=${record.roomLoanId}&status=${encodeURIComponent(record.roomLoanStatus ?? '')}`}
          >
            Lihat pengajuan
          </a>
        ) : readOnly || deciding ? null : record.status === 'menunggu' ? (
          <>
            <button
              type="button"
              className="admin-loan-icon-btn admin-loan-icon-btn--approve"
              aria-label="Setujui"
              title="Setujui"
              onClick={() => handleDecision(record.id, 'disetujui')}
            >
              <Check size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="admin-loan-icon-btn admin-loan-icon-btn--reject"
              aria-label="Tolak"
              title="Tolak"
              onClick={() => handleDecision(record.id, 'ditolak')}
            >
              <X size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </>
        ) : record.status === 'disetujui' ? (
          <button
            type="button"
            className="admin-loan-icon-btn admin-loan-icon-btn--return"
            aria-label="Tandai Dikembalikan"
            title="Tandai Dikembalikan"
            onClick={() => handleDecision(record.id, 'dikembalikan')}
          >
            <WritingHandIcon />
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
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
          <Badge tone="primary">Terintegrasi Portal Organisasi</Badge>
          <p
            style={{
              color: 'var(--color-ink-secondary)',
              marginTop: '0.45rem',
              marginBottom: 0,
            }}
          >
            {readOnly
              ? 'Anda dapat melihat stok, detail peminjaman, dan status pengembalian barang.'
              : 'Verifikasi pengajuan peminjaman perangkat laboratorium dari organisasi mahasiswa dan pantau pengembalian stok barang.'}
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            flexWrap: 'wrap',
          }}
        >
          {!historyError && !isLoadingItems && (
            <AdminReportExportMenu
              reportTitle="Peminjaman Barang"
              onExport={(period) => exportItemLoansReportCsv(records, period)}
            />
          )}
          <div style={{ minWidth: '260px' }}>
            <Input
              placeholder="Cari peminjam, organisasi, barang, atau dokumen..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOrgPage(1);
              }}
            />
          </div>
        </div>
      </header>

      <AdminItemCatalog
        readOnly={readOnly}
        items={items}
        onSave={handleItemsChange}
        onCreateItem={useBackend ? handleCreateItem : undefined}
        onUpdateItem={useBackend ? handleUpdateItem : undefined}
        onDeleteItem={useBackend ? handleDeleteItem : undefined}
        isLoading={isLoadingItems}
        loadError={itemsError}
        onRetry={() => {
          setIsLoadingItems(true);
          void refreshBackendItems();
        }}
      />

      {(() => {
        const title = useBackend
          ? 'Transaksi Peminjaman Barang'
          : 'Peminjaman dari Organisasi';
        const loans = transactions;
        const pageCount = Math.max(1, Math.ceil(loans.length / ITEMS_PER_PAGE));
        const safePage = Math.min(orgPage, pageCount);
        const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
        const visibleLoans = loans.slice(
          startIndex,
          startIndex + ITEMS_PER_PAGE,
        );

        return (
          <Card key={title}>
            <h5 style={{ marginTop: 0 }}>{title}</h5>
            {isLoadingItems ? (
              <p role="status">Memuat transaksi…</p>
            ) : historyError ? (
              <ErrorState
                title="Transaksi barang gagal dimuat"
                onRetry={() => void refreshBackendItems()}
              />
            ) : loans.length === 0 ? (
              <EmptyState title="Belum ada pengajuan peminjaman" />
            ) : (
              <>
                <div className="ds-table-wrap">
                  <table className="ds-table" aria-label={title}>
                    <thead>
                      <tr>
                        <th>No. Referensi</th>
                        <th>Organisasi &amp; Penanggung Jawab</th>
                        <th>Barang &amp; Jumlah</th>
                        <th>Jadwal &amp; Kegiatan</th>
                        <th>Dokumen Surat</th>
                        <th>Status</th>
                        <th>Aksi Admin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleLoans.map((record) => {
                        const statusMeta = getStatusMeta(record.status);

                        return (
                          <tr key={record.id}>
                            <td>
                              <strong>{record.referenceNo}</strong>
                            </td>
                            <td>
                              <strong>
                                {record.namaOrganisasi ?? record.borrowerName}
                              </strong>
                              <div className="admin-loan-cell-sub">
                                Penanggung Jawab: {record.borrowerName} (
                                {record.borrowerNim})
                              </div>
                            </td>
                            <td>
                              <strong>{record.itemName}</strong>
                              <div className="admin-loan-cell-sub">
                                {record.quantity} unit · {record.itemCode}
                              </div>
                            </td>
                            <td>
                              <div>{formatScheduleRange(record)}</div>
                              <div className="admin-loan-cell-sub">
                                {record.namaKegiatan ?? '-'}
                              </div>
                            </td>
                            <td>
                              {record.dokumenSuratName ? (
                                <button
                                  type="button"
                                  className="admin-loan-doc-chip"
                                  onClick={() => setSelectedLoanId(record.id)}
                                >
                                  <FileText
                                    size={14}
                                    strokeWidth={2}
                                    aria-hidden="true"
                                  />
                                  <span>{record.dokumenSuratName}</span>
                                </button>
                              ) : (
                                <span className="admin-loan-cell-sub">
                                  Belum ada dokumen
                                </span>
                              )}
                            </td>
                            <td>
                              <Badge tone={statusMeta.tone}>
                                {record.statusLabel ?? statusMeta.label}
                              </Badge>
                            </td>
                            <td>{renderAdminActions(record)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  currentPage={safePage}
                  totalItems={loans.length}
                  pageSize={ITEMS_PER_PAGE}
                  onPageChange={setOrgPage}
                  ariaLabel={`Navigasi halaman ${title}`}
                  itemLabel="pengajuan"
                />
              </>
            )}
          </Card>
        );
      })()}

      <Dialog
        open={selectedRecord !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedLoanId(null);
        }}
      >
        {selectedRecord ? (
          <DialogContent
            showCloseButton={false}
            aria-labelledby="admin-loan-detail-title"
            className="admin-loan-detail-modal"
          >
            <div className="admin-loan-detail__header">
              <div>
                <p className="admin-loan-detail__eyebrow">
                  {selectedRecord.referenceNo} ·{' '}
                  {getBorrowerLabel(selectedRecord.borrowerType)}
                </p>
                <DialogTitle
                  id="admin-loan-detail-title"
                  className="admin-loan-detail__title"
                >
                  Detail Pengajuan Peminjaman Barang
                </DialogTitle>
              </div>
              <button
                type="button"
                className="mhs-loan-modal__close"
                aria-label="Tutup detail pengajuan"
                onClick={() => setSelectedLoanId(null)}
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="admin-loan-detail__badges">
              <Badge tone={getStatusMeta(selectedRecord.status).tone}>
                {selectedRecord.statusLabel ??
                  getStatusMeta(selectedRecord.status).label}
              </Badge>
              <Badge
                tone={
                  selectedRecord.purposeCategory === 'kuliah'
                    ? 'primary'
                    : 'secondary'
                }
              >
                {getPurposeLabel(selectedRecord.purposeCategory)}
              </Badge>
            </div>

            <dl className="admin-loan-detail__grid">
              <div>
                <dt>Nama Organisasi</dt>
                <dd>{selectedRecord.namaOrganisasi ?? '-'}</dd>
              </div>
              <div>
                <dt>Penanggung Jawab</dt>
                <dd>{selectedRecord.borrowerName}</dd>
              </div>
              <div>
                <dt>NIM</dt>
                <dd>{selectedRecord.borrowerNim}</dd>
              </div>
              <div>
                <dt>No. HP / WhatsApp</dt>
                <dd>{selectedRecord.contactPhone || '-'}</dd>
              </div>
              <div>
                <dt>Nama Kegiatan</dt>
                <dd>{selectedRecord.namaKegiatan ?? '-'}</dd>
              </div>
              <div>
                <dt>Lokasi Kegiatan</dt>
                <dd>{selectedRecord.lokasiKegiatan ?? '-'}</dd>
              </div>
              <div>
                <dt>Nomor Surat / Proposal</dt>
                <dd>{selectedRecord.nomorSurat ?? '-'}</dd>
              </div>

              <div>
                <dt>Barang &amp; Jumlah</dt>
                <dd>
                  {selectedRecord.itemName} ({selectedRecord.quantity} unit ·{' '}
                  {selectedRecord.itemCode})
                </dd>
              </div>
              <div>
                <dt>Jadwal Peminjaman</dt>
                <dd>{formatScheduleRange(selectedRecord)}</dd>
              </div>
            </dl>

            <div className="admin-loan-detail__doc">
              <div className="admin-loan-detail__doc-icon" aria-hidden="true">
                <FileText size={18} strokeWidth={1.9} />
              </div>
              <div>
                <span className="admin-loan-detail__doc-label">
                  Dokumen Surat Peminjaman
                </span>
                <strong className="admin-loan-detail__doc-name">
                  {selectedRecord.dokumenSuratName ??
                    'Tidak ada dokumen terunggah'}
                </strong>
              </div>
              {selectedRecord.dokumenSuratName ? (
                <Badge tone="primary">PDF</Badge>
              ) : null}
            </div>

            <div className="admin-loan-detail__note">
              <span className="admin-loan-detail__note-label">
                Catatan Tambahan
              </span>
              <p className="admin-loan-detail__note-text">
                {selectedRecord.notes.trim() || 'Tidak ada catatan tambahan.'}
              </p>
            </div>

            <div className="admin-loan-detail__footer">
              {renderAdminActions(selectedRecord, true)}
              <button
                type="button"
                className="admin-loan-icon-btn admin-loan-icon-btn--neutral"
                aria-label="Tutup"
                title="Tutup"
                onClick={() => setSelectedLoanId(null)}
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
