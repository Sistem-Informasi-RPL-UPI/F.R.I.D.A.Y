import { Badge, Button, Card } from '../../../shared/ui';
import { useLoanBasket } from '../hooks/useLoanBasket';
import { LoanBasketDetailModal } from './LoanBasketDetailModal';
import { LoanBasketSuccessModal } from './LoanBasketSuccessModal';
import { LoanItemIllustration } from './LoanItemIllustration';

const STEP_LIST = [
  {
    number: 1,
    title: 'Pilih barang',
    subtitle: 'Sedang dipilih',
  },
  {
    number: 2,
    title: 'Detail peminjaman',
    subtitle: 'Jadwal & keperluan',
  },
  {
    number: 3,
    title: 'Konfirmasi',
    subtitle: 'Kirim permintaan',
  },
];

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

export function LoanBasketView() {
  const {
    lines,
    selectedLines,
    totalUnits,
    tanggalPinjam,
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
  } = useLoanBasket();

  const periodeLabel = isScheduleValid
    ? `${formatTanggal(tanggalPinjam)} (Hari yang sama)`
    : 'Tanggal belum dipilih';
  const isBasketEmpty = lines.length === 0;
  const hasSelectedItems = selectedLines.length > 0;

  return (
    <div className="mhs-basket-page">
      <header className="mhs-basket-heading">
        <span className="mhs-basket-eyebrow">PEMINJAMAN BARANG</span>
        <h1 className="mhs-basket-title">Keranjang peminjaman</h1>
        <p className="mhs-basket-subtitle">
          Pilih barang kebutuhan kuliah yang ingin Anda pinjam hari ini.
        </p>
      </header>

      <ol
        className="ds-card mhs-basket-stepper"
        aria-label="Langkah peminjaman"
      >
        {STEP_LIST.map((step, index) => {
          const isActive = step.number === 1;
          return (
            <li
              key={step.number}
              className={`mhs-basket-stepper__step ${
                isActive ? 'mhs-basket-stepper__step--active' : ''
              }`}
            >
              <span
                className="mhs-basket-stepper__number"
                aria-current={isActive ? 'step' : undefined}
              >
                {step.number}
              </span>
              <span className="mhs-basket-stepper__text">
                <span className="mhs-basket-stepper__title">{step.title}</span>
                <span className="mhs-basket-stepper__subtitle">
                  {step.subtitle}
                </span>
              </span>
              {index < STEP_LIST.length - 1 ? (
                <span
                  className="mhs-basket-stepper__connector"
                  aria-hidden="true"
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      <section className="mhs-basket-section" aria-label="Pilih barang">
        <div className="mhs-basket-main__head">
          <h2 className="mhs-basket-main__title">Barang pilihan</h2>
        </div>

        <div className="mhs-basket-layout">
          <div className="mhs-basket-main">
            {isBasketEmpty ? (
              <Card className="mhs-basket-empty">
                <div className="mhs-basket-empty__icon" aria-hidden="true">
                  <i className="bi bi-basket3" />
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
                        ? Math.round((availableOnDate / item.totalStock) * 100)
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
                            <i className={item.iconClass} />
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
                          <div className="mhs-loan-item-card__meta-row">
                            <span>Batas PJ Mahasiswa</span>
                            <strong>Maks. {maxQuantity} unit</strong>
                          </div>
                        </div>

                        {isOutOfStock ? (
                          <Button
                            variant="primary"
                            size="sm"
                            className="mhs-loan-item-card__btn"
                            disabled
                          >
                            <span>Tidak Tersedia</span>
                          </Button>
                        ) : isSelected ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="mhs-loan-item-card__btn"
                            disabled
                          >
                            <i className="bi bi-check2" aria-hidden="true" />
                            <span>Sudah di Keranjang</span>
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            className="mhs-loan-item-card__btn"
                            aria-label={`Pinjam ${item.name}`}
                            onClick={() => updateQuantity(item.id, 1)}
                          >
                            <span>Pinjam Barang Tersebut</span>
                            <i
                              
                              aria-hidden="true"
                            />
                          </Button>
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
                    <li key={line.item.id} className="mhs-basket-summary__item">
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
                            <i className="bi bi-trash3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mhs-basket-summary__empty">
                  Belum ada barang di keranjang. Klik tombol Pinjam pada kartu
                  barang untuk menambahkan.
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

              <Button
                variant="primary"
                size="md"
                className="mhs-basket-summary__btn"
                disabled={!hasSelectedItems || !isScheduleValid}
                onClick={openDetail}
              >
                <i className="bi bi-send-fill" aria-hidden="true" />
                Lanjut ke Formulir
                <i className="bi bi-arrow-right" aria-hidden="true" />
              </Button>
            </div>
          </aside>
        </div>
      </section>

      {isDetailOpen ? (
        <LoanBasketDetailModal
          lines={selectedLines}
          totalUnits={totalUnits}
          periodeLabel={periodeLabel}
          values={detailValues}
          errors={errors}
          modalError={modalError}
          onClose={closeDetail}
          onSubmit={handleSubmit}
          onUpdateField={updateDetailField}
        />
      ) : null}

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
