import {
  ChevronRight,
  Home,
  Minus,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { Badge, Card, PillButton } from '../../../shared/ui';
import type { BorrowerType } from '../data/peminjamanBarang';
import { useLoanBasket } from '../hooks/useLoanBasket';
import { LoanBasketDetailModal } from './LoanBasketDetailModal';
import { LoanBasketSuccessModal } from './LoanBasketSuccessModal';
import { LoanItemIcon } from './LoanItemIcon';
import { LoanItemIllustration } from './LoanItemIllustration';

export interface LoanBasketViewProps {
  verifiedRole?: BorrowerType;
}

function formatTanggal(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return 'Pilih tanggal';
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function LoanBasketView({
  verifiedRole = 'pj_mahasiswa',
}: LoanBasketViewProps) {
  const {
    activeUser,
    lines,
    selectedLines,
    totalUnits,
    minDate,
    tanggalPinjam,
    tanggalKembali,
    isScheduleValid,
    isDetailOpen,
    detailValues,
    errors,
    modalError,
    submissionSuccess,
    updateQuantity,
    openDetail,
    closeDetail,
    dismissSubmissionSuccess,
    updateDetailField,
    handleSubmit,
  } = useLoanBasket(verifiedRole);

  const periodeLabel = !tanggalPinjam
    ? 'Tanggal belum dipilih'
    : !tanggalKembali || tanggalPinjam === tanggalKembali
      ? formatTanggal(tanggalPinjam)
      : `${formatTanggal(tanggalPinjam)} – ${formatTanggal(tanggalKembali)}`;
  const isBasketEmpty = lines.length === 0;
  const hasSelectedItems = selectedLines.length > 0;

  const isStep1Active = !isDetailOpen && !submissionSuccess;
  const isStep2Active = isDetailOpen && !submissionSuccess;
  const isStep3Active = Boolean(submissionSuccess);

  return (
    <div className="mhs-basket-page">
      <nav className="mhs-basket-crumb" aria-label="Tahap peminjaman">
        {isDetailOpen && !submissionSuccess ? (
          <button
            type="button"
            className="mhs-basket-crumb__item mhs-basket-crumb__btn"
            onClick={closeDetail}
          >
            <Home size={14} strokeWidth={2} aria-hidden="true" />
            <span>Katalog Inventaris</span>
          </button>
        ) : (
          <span
            className={`mhs-basket-crumb__item ${
              isStep1Active ? 'mhs-basket-crumb__item--active' : ''
            }`}
            aria-current={isStep1Active ? 'step' : undefined}
          >
            <Home size={14} strokeWidth={2} aria-hidden="true" />
            <span>Katalog Inventaris</span>
          </span>
        )}

        <ChevronRight
          size={14}
          strokeWidth={2}
          className="mhs-basket-crumb__sep"
          aria-hidden="true"
        />

        {isStep2Active ? (
          <span
            className="mhs-basket-crumb__item mhs-basket-crumb__item--active"
            aria-current="step"
          >
            Detail Peminjaman
          </span>
        ) : hasSelectedItems && isScheduleValid && !submissionSuccess ? (
          <button
            type="button"
            className="mhs-basket-crumb__item mhs-basket-crumb__btn"
            onClick={openDetail}
          >
            Detail Peminjaman
          </button>
        ) : (
          <span className="mhs-basket-crumb__item">Detail Peminjaman</span>
        )}

        <ChevronRight
          size={14}
          strokeWidth={2}
          className="mhs-basket-crumb__sep"
          aria-hidden="true"
        />

        <span
          className={`mhs-basket-crumb__item ${
            isStep3Active ? 'mhs-basket-crumb__item--active' : ''
          }`}
          aria-current={isStep3Active ? 'step' : undefined}
        >
          Konfirmasi
        </span>
      </nav>

      {isDetailOpen ? (
        <LoanBasketDetailModal
          verifiedRole={verifiedRole}
          activeUser={activeUser}
          lines={selectedLines}
          totalUnits={totalUnits}
          minDate={minDate}
          periodeLabel={periodeLabel}
          values={detailValues}
          errors={errors}
          modalError={modalError}
          onSubmit={handleSubmit}
          onUpdateField={updateDetailField}
        />
      ) : (
        <>
          <header className="mhs-basket-heading">
            <h1 className="mhs-basket-title">Katalog Inventaris</h1>
            <p className="mhs-basket-subtitle">
              {verifiedRole === 'pj_mahasiswa'
                ? 'Pilih barang kebutuhan kuliah yang ingin Anda pinjam hari ini.'
                : 'Pilih barang kebutuhan kegiatan organisasi yang ingin Anda pinjam.'}
            </p>
          </header>

          <section className="mhs-basket-section" aria-label="Pilih barang">
            <div className="mhs-basket-main__head">
              <h2 className="mhs-basket-main__title">
                Pilih Barang Yang Akan Dipinjam
              </h2>
            </div>

            <div className="mhs-basket-layout">
              <div className="mhs-basket-main">
                {isBasketEmpty ? (
                  <Card className="mhs-basket-empty">
                    <div className="mhs-basket-empty__icon" aria-hidden="true">
                      <ShoppingBasket
                        size={24}
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                    </div>
                    <h3>Keranjang masih kosong</h3>
                    <p>
                      Tambahkan barang dari katalog untuk mulai mengajukan
                      peminjaman.
                    </p>
                  </Card>
                ) : (
                  <div className="mhs-basket-grid">
                    {lines.map(
                      ({ item, quantity, availableOnDate, maxQuantity }) => {
                        const isOutOfStock = availableOnDate === 0;
                        const isSelected = quantity > 0;
                        const stockPercent =
                          item.totalStock > 0
                            ? Math.round(
                                (availableOnDate / item.totalStock) * 100,
                              )
                            : 0;
                        const stockTone = isOutOfStock
                          ? 'danger'
                          : availableOnDate <= 2
                            ? 'accent'
                            : 'success';
                        const stockLabel = isOutOfStock
                          ? 'Stok Habis'
                          : availableOnDate <= 2
                            ? 'Stok Terbatas'
                            : 'Tersedia';

                        return (
                          <article
                            key={item.id}
                            className={`ds-card mhs-loan-item-card ${
                              isSelected ? 'mhs-loan-item-card--selected' : ''
                            }`}
                          >
                            <div className="mhs-loan-item-card__head">
                              <div
                                className="mhs-loan-item-card__icon"
                                aria-hidden="true"
                              >
                                <LoanItemIcon itemId={item.id} />
                              </div>
                              <Badge tone={stockTone}>{stockLabel}</Badge>
                            </div>

                            <div className="mhs-loan-item-card__body">
                              <span className="mhs-loan-item-card__code">
                                {item.code}
                              </span>
                              <h3 className="mhs-loan-item-card__title">
                                {item.name}
                              </h3>
                            </div>

                            <div className="mhs-loan-item-card__meta">
                              <div className="mhs-loan-item-card__meta-row">
                                <span>Stok tersedia</span>
                                <strong>
                                  {availableOnDate} / {item.totalStock} unit
                                </strong>
                              </div>
                              <div
                                className="mhs-loan-stock-bar"
                                aria-hidden="true"
                              >
                                <div
                                  className="mhs-loan-stock-bar__fill"
                                  style={{ width: `${stockPercent}%` }}
                                />
                              </div>
                              <div className="mhs-loan-item-card__meta-row">
                                <span>Lokasi ambil</span>
                                <span>{item.location}</span>
                              </div>
                              {verifiedRole === 'pj_mahasiswa' ? (
                                <div className="mhs-loan-item-card__meta-row">
                                  <span>Batas PJ Mahasiswa</span>
                                  <strong>Maks. {maxQuantity} unit</strong>
                                </div>
                              ) : null}
                            </div>

                            {isOutOfStock ? (
                              <PillButton
                                variant="primary"
                                size="sm"
                                fullWidth
                                disabled
                              >
                                <span>Tidak Tersedia</span>
                              </PillButton>
                            ) : isSelected ? (
                              <div
                                className="mhs-loan-card-qty"
                                role="group"
                                aria-label={`Jumlah ${item.name}`}
                              >
                                <button
                                  type="button"
                                  className="mhs-loan-card-qty__btn"
                                  aria-label={`Kurangi jumlah ${item.name}`}
                                  onClick={() =>
                                    updateQuantity(item.id, quantity - 1)
                                  }
                                >
                                  <Minus
                                    size={14}
                                    strokeWidth={2.2}
                                    aria-hidden="true"
                                  />
                                </button>
                                <span
                                  className="mhs-loan-card-qty__value"
                                  aria-live="polite"
                                >
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  className="mhs-loan-card-qty__btn"
                                  aria-label={`Tambah jumlah ${item.name}`}
                                  disabled={quantity >= maxQuantity}
                                  onClick={() =>
                                    updateQuantity(item.id, quantity + 1)
                                  }
                                >
                                  <Plus
                                    size={14}
                                    strokeWidth={2.2}
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            ) : (
                              <PillButton
                                variant="primary"
                                size="sm"
                                fullWidth
                                aria-label={`Pinjam ${item.name}`}
                                onClick={() => updateQuantity(item.id, 1)}
                              >
                                <span>Pinjam Barang Tersebut</span>
                              </PillButton>
                            )}
                          </article>
                        );
                      },
                    )}
                  </div>
                )}
              </div>

              <aside
                className="ds-card mhs-basket-summary"
                aria-label="Keranjang peminjaman"
              >
                <h2 className="mhs-basket-summary__title">Keranjang</h2>
                <p className="mhs-basket-summary__subtitle">
                  {selectedLines.length} barang · {totalUnits} unit
                </p>

                <div className="mhs-basket-summary__divider" />

                <div className="mhs-basket-summary__content">
                  {hasSelectedItems ? (
                    <ul
                      className="mhs-basket-summary__items"
                      aria-label="Daftar barang di keranjang"
                    >
                      {selectedLines.map((line) => (
                        <li
                          key={line.item.id}
                          className="mhs-basket-summary__item"
                        >
                          <div
                            className={`mhs-basket-summary__thumb mhs-basket-thumb--${line.item.mediaTone}`}
                          >
                            <LoanItemIllustration
                              illustration={line.item.illustration}
                            />
                          </div>
                          <div className="mhs-basket-summary__item-body">
                            <span className="mhs-basket-summary__item-name">
                              {line.item.name}
                            </span>
                            <div className="mhs-basket-summary__item-controls">
                              <Badge tone="primary">{line.quantity} unit</Badge>
                              <button
                                type="button"
                                className="mhs-basket-summary__remove"
                                aria-label={`Hapus ${line.item.name} dari keranjang`}
                                onClick={() => updateQuantity(line.item.id, 0)}
                              >
                                <Trash2
                                  size={16}
                                  strokeWidth={1.9}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mhs-basket-summary__empty">
                      Belum ada barang di keranjang. Klik tombol Pinjam pada
                      kartu barang untuk menambahkan.
                    </p>
                  )}
                </div>

                <div className="mhs-basket-summary__footer">
                  <div className="mhs-basket-summary__divider" />

                  <dl className="mhs-basket-summary__totals">
                    <div>
                      <dt>Total Barang</dt>
                      <dd>{totalUnits} Item</dd>
                    </div>
                  </dl>

                  <PillButton
                    variant="primary"
                    size="md"
                    fullWidth
                    disabled={!hasSelectedItems || !isScheduleValid}
                    onClick={openDetail}
                  >
                    Pengajuan Barang
                  </PillButton>
                </div>
              </aside>
            </div>
          </section>
        </>
      )}

      {submissionSuccess ? (
        <LoanBasketSuccessModal
          success={submissionSuccess}
          periodeLabel={periodeLabel}
          onClose={dismissSubmissionSuccess}
        />
      ) : null}
    </div>
  );
}
