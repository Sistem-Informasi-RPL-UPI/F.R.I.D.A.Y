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
          Pilih barang kebutuhan kuliah yang ingin Anda pinjam hari ini.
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
                Barang di keranjang belum dipesan sebelum permintaan dikirim.
              </p>
              <p>
                Batas pengembalian peminjaman kuliah adalah pada hari yang sama.
              </p>
            </div>
          </Alert>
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

          {hasSelectedItems ? (
            <ul
              className="mhs-basket-summary__items"
              aria-label="Daftar barang di keranjang"
            >
              {selectedLines.map((line) => (
                <li key={line.item.id} className="mhs-basket-summary__item">
                  <span className="mhs-basket-summary__item-name">
                    {line.item.name}
                  </span>
                  <div className="mhs-basket-summary__item-actions">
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
                </li>
              ))}
            </ul>
          ) : (
            <p className="mhs-basket-summary__empty">
              Belum ada barang di keranjang. Klik tombol + pada daftar barang
              untuk menambahkan.
            </p>
          )}

          <div className="mhs-basket-summary__divider" />

          <dl className="mhs-basket-summary__totals">
            <div>
              <dt>Total barang</dt>
              <dd>{totalUnits} unit</dd>
            </div>
          </dl>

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
