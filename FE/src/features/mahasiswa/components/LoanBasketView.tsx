import { Alert, Badge, Button, Card } from '../../../shared/ui';
import { useLoanBasket } from '../hooks/useLoanBasket';
import { LoanBasketDetailModal } from './LoanBasketDetailModal';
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
    pageFeedback,
    updateQuantity,
    removeItem,
    changeTanggalPinjam,
    openDetail,
    closeDetail,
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
          Pilih tanggal untuk mengecek ketersediaan barang dan atur peminjaman
          harian Anda.
        </p>
      </header>

      {pageFeedback ? (
        <Alert tone={pageFeedback.tone} className="mhs-basket-feedback">
          {pageFeedback.message}
        </Alert>
      ) : null}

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

      <div className="mhs-basket-layout">
        <div className="mhs-basket-main">
          <div className="mhs-basket-main__head">
            <h2 className="mhs-basket-main__title">Barang pilihan</h2>
            <div className="mhs-basket-main__meta">
              <Badge tone="secondary">
                Ketersediaan: {formatTanggal(tanggalPinjam)}
              </Badge>
              <Badge tone="primary">{selectedLines.length} barang</Badge>
            </div>
          </div>

          {isBasketEmpty ? (
            <Card className="mhs-basket-empty">
              <div className="mhs-basket-empty__icon" aria-hidden="true">
                <i className="bi bi-basket3" />
              </div>
              <h3>Keranjang masih kosong</h3>
              <p>
                Tambahkan barang dari katalog untuk mulai mengajukan peminjaman.
              </p>
            </Card>
          ) : (
            <div className="mhs-basket-list">
              {lines.map(({ item, quantity, availableOnDate, maxQuantity }) => {
                const isAvailable = availableOnDate > 0;
                return (
                  <article key={item.id} className="ds-card mhs-basket-item">
                    <div
                      className={`mhs-basket-thumb mhs-basket-thumb--${item.mediaTone}`}
                    >
                      <LoanItemIllustration illustration={item.illustration} />
                    </div>

                    <div className="mhs-basket-item__body">
                      <span className="mhs-basket-item__category">
                        {item.categoryLabel}
                      </span>
                      <h3 className="mhs-basket-item__title">{item.name}</h3>
                      <p className="mhs-basket-item__meta">{item.subtitle}</p>
                      <Badge
                        tone={isAvailable ? 'success' : 'danger'}
                        className="mhs-basket-status"
                      >
                        <span
                          className="mhs-basket-status__dot"
                          aria-hidden="true"
                        />
                        {isAvailable
                          ? `Tersedia · ${availableOnDate}/${item.totalStock} unit`
                          : `Habis pada tanggal ini · 0/${item.totalStock} unit`}
                      </Badge>
                      <span className="mhs-basket-item__code">{item.code}</span>
                    </div>

                    <div className="mhs-basket-item__side">
                      <button
                        type="button"
                        className="mhs-basket-remove"
                        onClick={() => removeItem(item.id)}
                      >
                        Hapus
                      </button>

                      <div className="mhs-basket-qty-wrap">
                        <div
                          className="mhs-basket-qty"
                          role="group"
                          aria-label={`Jumlah ${item.name}`}
                        >
                          <button
                            type="button"
                            className="mhs-basket-qty__btn"
                            aria-label={`Kurangi jumlah ${item.name}`}
                            disabled={quantity <= 0}
                            onClick={() =>
                              updateQuantity(item.id, quantity - 1)
                            }
                          >
                            <i className="bi bi-dash-lg" aria-hidden="true" />
                          </button>
                          <span
                            className="mhs-basket-qty__value"
                            aria-live="polite"
                          >
                            {quantity}
                          </span>
                          <button
                            type="button"
                            className="mhs-basket-qty__btn"
                            aria-label={`Tambah jumlah ${item.name}`}
                            disabled={quantity >= maxQuantity}
                            onClick={() =>
                              updateQuantity(item.id, quantity + 1)
                            }
                          >
                            <i className="bi bi-plus-lg" aria-hidden="true" />
                          </button>
                        </div>
                        <span className="mhs-basket-qty__unit">
                          {quantity} unit · maks. {maxQuantity}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <Alert tone="info" className="mhs-basket-note" role="note">
            <span className="mhs-basket-note__icon" aria-hidden="true">
              <i className="bi bi-info-lg" />
            </span>
            <div>
              <p>
                Barang di keranjang belum dipesan. Ketersediaan dicek sesuai
                tanggal yang dipilih.
              </p>
              <p>
                Batas pengembalian peminjaman kuliah adalah pada hari yang sama.
              </p>
            </div>
          </Alert>
        </div>

        <aside
          className="ds-card mhs-basket-summary"
          aria-label="Ringkasan peminjaman"
        >
          <h2 className="mhs-basket-summary__title">Ringkasan peminjaman</h2>
          <p className="mhs-basket-summary__subtitle">
            {selectedLines.length} barang · {totalUnits} unit
          </p>

          <div className="mhs-basket-summary__divider" />

          <div className="mhs-basket-summary__section">
            <span className="mhs-basket-summary__label">JADWAL PEMINJAMAN</span>

            <label
              className="mhs-basket-summary__field-label"
              htmlFor="basket-tanggal-pinjam"
            >
              Tanggal pinjam
            </label>
            <div className="mhs-basket-date">
              <i
                className="bi bi-calendar3 mhs-basket-date__icon"
                aria-hidden="true"
              />
              <span className="mhs-basket-date__value">
                {formatTanggal(tanggalPinjam)}
              </span>
              <input
                id="basket-tanggal-pinjam"
                type="date"
                className="mhs-basket-date__input"
                value={tanggalPinjam}
                onClick={(event) => {
                  try {
                    event.currentTarget.showPicker?.();
                  } catch {
                    // Abaikan bila browser menolak programmatic picker
                  }
                }}
                onChange={(event) => changeTanggalPinjam(event.target.value)}
              />
              <i
                className="bi bi-chevron-down mhs-basket-date__chevron"
                aria-hidden="true"
              />
            </div>

            <span className="mhs-basket-summary__field-label">
              Batas pengembalian
            </span>
            <div
              className="mhs-basket-date mhs-basket-date--readonly"
              aria-label="Batas pengembalian hari yang sama"
            >
              <i
                className="bi bi-calendar-check mhs-basket-date__icon"
                aria-hidden="true"
              />
              <span className="mhs-basket-date__value">
                {isScheduleValid
                  ? `${formatTanggal(tanggalPinjam)} · Hari yang sama`
                  : 'Pilih tanggal pinjam'}
              </span>
            </div>

            <Alert
              tone={isScheduleValid ? 'warning' : 'danger'}
              className="mhs-basket-duration"
            >
              <i className="bi bi-clock-history" aria-hidden="true" />
              <span>
                {isScheduleValid
                  ? `Batas pengembalian: hari yang sama (${formatTanggal(tanggalPinjam)})`
                  : 'Tanggal pinjam belum valid'}
              </span>
            </Alert>
          </div>

          <div className="mhs-basket-summary__divider" />

          <dl className="mhs-basket-summary__totals">
            <div>
              <dt>Total barang</dt>
              <dd>{totalUnits} unit</dd>
            </div>
            <div>
              <dt>Biaya peminjaman</dt>
              <dd>Rp 0</dd>
            </div>
          </dl>
          <p className="mhs-basket-summary__fine">
            Peminjaman barang tidak dikenakan biaya.
          </p>

          <Button
            variant="primary"
            size="md"
            className="mhs-basket-summary__btn"
            disabled={!hasSelectedItems || !isScheduleValid}
            onClick={openDetail}
          >
            Lanjut ke detail peminjaman
          </Button>

          <p className="mhs-basket-summary__verify">
            <i className="bi bi-check-lg" aria-hidden="true" />
            Jadwal akan diverifikasi oleh admin.
          </p>
        </aside>
      </div>

      <p className="mhs-basket-footer">
        Pusat Sarana &amp; Prasarana · Butuh bantuan?{' '}
        <button
          type="button"
          className="mhs-basket-footer__link"
          onClick={() =>
            alert('Hubungi admin fasilitas di helpdesk@rpl.upi.edu.')
          }
        >
          Hubungi admin fasilitas.
        </button>
      </p>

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
    </div>
  );
}
