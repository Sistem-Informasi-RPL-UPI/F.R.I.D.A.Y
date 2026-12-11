import type { FormEvent } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import {
  Alert,
  Badge,
  Card,
  DatePicker,
  FormField,
  Input,
  PillButton,
  TimePicker,
} from '../../../shared/ui';
import type {
  BorrowerType,
  VerifiedBorrowerUser,
} from '../data/peminjamanBarang';
import {
  MAX_BASKET_NOTES_LENGTH,
  type BasketDetailErrors,
  type BasketDetailValues,
  type BasketLine,
} from '../hooks/useLoanBasket';
import { LoanItemIllustration } from './LoanItemIllustration';

function formatDocumentSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface LoanBasketDetailModalProps {
  verifiedRole: BorrowerType;
  activeUser: VerifiedBorrowerUser;
  lines: readonly BasketLine[];
  totalUnits: number;
  minDate: string;
  periodeLabel: string;
  values: BasketDetailValues;
  errors: BasketDetailErrors;
  modalError: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onUpdateField: <K extends keyof BasketDetailValues>(
    field: K,
    value: BasketDetailValues[K],
  ) => void;
}

export function LoanBasketDetailModal({
  verifiedRole,
  activeUser,
  lines,
  totalUnits,
  minDate,
  periodeLabel,
  values,
  errors,
  modalError,
  onSubmit,
  onUpdateField,
}: LoanBasketDetailModalProps) {
  const isPjMahasiswa = verifiedRole === 'pj_mahasiswa';
  const organizationName = activeUser.organizationName ?? 'HIMARPL';

  return (
    <section
      className="mhs-basket-detail-page"
      aria-labelledby="basket-detail-title"
    >
      <header className="mhs-basket-heading">
        <h1 id="basket-detail-title" className="mhs-basket-title">
          Detail Peminjaman
        </h1>
        <p className="mhs-basket-subtitle">
          {isPjMahasiswa
            ? 'Lengkapi jadwal dan keperluan kuliah sebelum mengirim permintaan.'
            : 'Lengkapi jadwal dan keperluan kegiatan organisasi sebelum mengirim permintaan.'}
        </p>
      </header>

      <div className="mhs-basket-layout">
        <Card className="mhs-basket-detail-card">
          {modalError ? (
            <Alert tone="danger" className="mhs-basket-modal__alert">
              {modalError}
            </Alert>
          ) : null}

          <form onSubmit={onSubmit} noValidate>
            <div className="mhs-basket-modal__grid">
              <div className="mhs-basket-modal__span-2">
                {isPjMahasiswa ? (
                  <FormField id="basket-nama" label="Nama Lengkap">
                    <Input id="basket-nama" value={activeUser.name} readOnly />
                  </FormField>
                ) : (
                  <FormField
                    id="basket-penanggung-jawab"
                    label="Nama Penanggung Jawab *"
                    error={errors.penanggungJawab}
                  >
                    <Input
                      id="basket-penanggung-jawab"
                      placeholder="Contoh: Naufal Pratama"
                      value={values.penanggungJawab}
                      hasError={Boolean(errors.penanggungJawab)}
                      onChange={(event) =>
                        onUpdateField('penanggungJawab', event.target.value)
                      }
                    />
                  </FormField>
                )}
              </div>

              {isPjMahasiswa ? (
                <FormField id="basket-nim" label="NIM">
                  <Input id="basket-nim" value={activeUser.nim} readOnly />
                </FormField>
              ) : (
                <FormField
                  id="basket-nim"
                  label="NIM *"
                  error={errors.nimPenanggungJawab}
                >
                  <Input
                    id="basket-nim"
                    placeholder="Contoh: 2201089"
                    value={values.nimPenanggungJawab}
                    hasError={Boolean(errors.nimPenanggungJawab)}
                    onChange={(event) =>
                      onUpdateField('nimPenanggungJawab', event.target.value)
                    }
                  />
                </FormField>
              )}

              {isPjMahasiswa ? (
                <FormField id="basket-prodi" label="Program Studi">
                  <Input
                    id="basket-prodi"
                    value={activeUser.prodi ?? 'RPL'}
                    readOnly
                  />
                </FormField>
              ) : (
                <FormField id="basket-organisasi" label="Nama Organisasi">
                  <Input
                    id="basket-organisasi"
                    value={organizationName}
                    readOnly
                  />
                </FormField>
              )}

              {isPjMahasiswa ? (
                <>
                  <FormField
                    id="basket-kelas"
                    label="Kelas / Angkatan *"
                    error={errors.kelas}
                  >
                    <Input
                      id="basket-kelas"
                      placeholder="Contoh: 4A"
                      value={values.kelas}
                      hasError={Boolean(errors.kelas)}
                      onChange={(event) =>
                        onUpdateField('kelas', event.target.value)
                      }
                    />
                  </FormField>

                  <FormField
                    id="basket-ruangan"
                    label="Ruangan Kuliah *"
                    error={errors.ruangan}
                  >
                    <Input
                      id="basket-ruangan"
                      placeholder="Contoh: Lab Multimedia (R.12)"
                      value={values.ruangan}
                      hasError={Boolean(errors.ruangan)}
                      onChange={(event) =>
                        onUpdateField('ruangan', event.target.value)
                      }
                    />
                  </FormField>
                </>
              ) : (
                <>
                  <FormField
                    id="basket-contact-phone"
                    label="No. HP / WhatsApp *"
                    error={errors.contactPhone}
                  >
                    <Input
                      id="basket-contact-phone"
                      type="tel"
                      placeholder="Contoh: 081234567890"
                      value={values.contactPhone}
                      hasError={Boolean(errors.contactPhone)}
                      onChange={(event) =>
                        onUpdateField('contactPhone', event.target.value)
                      }
                    />
                  </FormField>

                  <FormField
                    id="basket-nama-kegiatan"
                    label="Nama Kegiatan *"
                    error={errors.namaKegiatan}
                  >
                    <Input
                      id="basket-nama-kegiatan"
                      placeholder="Contoh: Seminar Nasional Teknologi"
                      value={values.namaKegiatan}
                      hasError={Boolean(errors.namaKegiatan)}
                      onChange={(event) =>
                        onUpdateField('namaKegiatan', event.target.value)
                      }
                    />
                  </FormField>

                  <FormField
                    id="basket-lokasi-kegiatan"
                    label="Lokasi Kegiatan *"
                    error={errors.lokasiKegiatan}
                  >
                    <Input
                      id="basket-lokasi-kegiatan"
                      placeholder="Contoh: Aula Barat UPI Cibiru"
                      value={values.lokasiKegiatan}
                      hasError={Boolean(errors.lokasiKegiatan)}
                      onChange={(event) =>
                        onUpdateField('lokasiKegiatan', event.target.value)
                      }
                    />
                  </FormField>

                  <FormField
                    id="basket-nomor-surat"
                    label="Nomor Surat / Proposal Kegiatan *"
                    error={errors.nomorSurat}
                  >
                    <Input
                      id="basket-nomor-surat"
                      placeholder="Contoh: 031/SU/HIMARPL/VI/2025"
                      value={values.nomorSurat}
                      hasError={Boolean(errors.nomorSurat)}
                      onChange={(event) =>
                        onUpdateField('nomorSurat', event.target.value)
                      }
                    />
                  </FormField>

                  <FormField
                    id="basket-tanggal-pinjam"
                    label="Tanggal Mulai Kegiatan *"
                    error={errors.tanggalPinjam}
                  >
                    <DatePicker
                      id="basket-tanggal-pinjam"
                      value={values.tanggalPinjam}
                      minDate={minDate}
                      hasError={Boolean(errors.tanggalPinjam)}
                      onChange={(value) =>
                        onUpdateField('tanggalPinjam', value)
                      }
                    />
                  </FormField>

                  <FormField
                    id="basket-tanggal-kembali"
                    label="Tanggal Pengembalian *"
                    error={errors.tanggalKembali}
                  >
                    <DatePicker
                      id="basket-tanggal-kembali"
                      value={values.tanggalKembali}
                      minDate={values.tanggalPinjam || minDate}
                      hasError={Boolean(errors.tanggalKembali)}
                      onChange={(value) =>
                        onUpdateField('tanggalKembali', value)
                      }
                    />
                  </FormField>
                </>
              )}

              <FormField
                id="basket-jam-mulai"
                label="Jam Mulai *"
                error={errors.jamMulai}
              >
                <TimePicker
                  id="basket-jam-mulai"
                  value={values.jamMulai}
                  hasError={Boolean(errors.jamMulai)}
                  onChange={(value) => onUpdateField('jamMulai', value)}
                />
              </FormField>

              <FormField
                id="basket-jam-selesai"
                label="Jam Selesai *"
                error={errors.jamSelesai}
              >
                <TimePicker
                  id="basket-jam-selesai"
                  value={values.jamSelesai}
                  hasError={Boolean(errors.jamSelesai)}
                  onChange={(value) => onUpdateField('jamSelesai', value)}
                />
              </FormField>

              {!isPjMahasiswa ? (
                <div className="mhs-basket-modal__span-2">
                  <FormField
                    id="basket-dokumen-surat"
                    label="Dokumen Surat Peminjaman *"
                    error={errors.dokumenSurat}
                  >
                    <div className="mhs-basket-upload">
                      <input
                        id="basket-dokumen-surat"
                        type="file"
                        accept=".pdf,application/pdf"
                        className="mhs-basket-upload__input"
                        onChange={(event) => {
                          const file = event.target.files?.[0] ?? null;
                          onUpdateField('dokumenSurat', file);
                          event.target.value = '';
                        }}
                      />

                      {values.dokumenSurat ? (
                        <div className="mhs-basket-upload__file">
                          <div className="mhs-basket-upload__file-info">
                            <span
                              className="mhs-basket-upload__icon"
                              aria-hidden="true"
                            >
                              <FileText size={18} strokeWidth={1.9} />
                            </span>
                            <div>
                              <span className="mhs-basket-upload__file-name">
                                {values.dokumenSurat.name}
                              </span>
                              <span className="mhs-basket-upload__file-size">
                                {formatDocumentSize(values.dokumenSurat.size)}
                              </span>
                            </div>
                          </div>
                          <div className="mhs-basket-upload__file-actions">
                            <label
                              htmlFor="basket-dokumen-surat"
                              className="mhs-basket-upload__change"
                            >
                              Ganti
                            </label>
                            <button
                              type="button"
                              className="mhs-basket-upload__remove"
                              aria-label="Hapus dokumen surat peminjaman"
                              onClick={() =>
                                onUpdateField('dokumenSurat', null)
                              }
                            >
                              <X size={16} strokeWidth={2} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label
                          htmlFor="basket-dokumen-surat"
                          className={`mhs-basket-upload__dropzone ${
                            errors.dokumenSurat
                              ? 'mhs-basket-upload__dropzone--error'
                              : ''
                          }`.trim()}
                        >
                          <span
                            className="mhs-basket-upload__icon"
                            aria-hidden="true"
                          >
                            <Upload size={18} strokeWidth={1.9} />
                          </span>
                          <span className="mhs-basket-upload__text">
                            Unggah dokumen surat peminjaman
                          </span>
                          <span className="mhs-basket-upload__hint">
                            Format PDF (maks. 5 MB)
                          </span>
                        </label>
                      )}
                    </div>
                  </FormField>
                </div>
              ) : null}

              <div className="mhs-basket-modal__span-2">
                <FormField
                  id="basket-notes"
                  label="Catatan Tambahan (Opsional)"
                  error={errors.notes}
                >
                  <textarea
                    id="basket-notes"
                    rows={4}
                    maxLength={MAX_BASKET_NOTES_LENGTH}
                    className="ds-input mhs-basket-modal__textarea"
                    placeholder="Contoh: Mohon sertakan tas penyimpanan dan kabel daya."
                    value={values.notes}
                    onChange={(event) =>
                      onUpdateField('notes', event.target.value)
                    }
                  />
                  <div
                    className={`mhs-basket-modal__counter ${
                      values.notes.length >= MAX_BASKET_NOTES_LENGTH
                        ? 'mhs-basket-modal__counter--limit'
                        : ''
                    }`.trim()}
                  >
                    {values.notes.length} / {MAX_BASKET_NOTES_LENGTH} karakter
                  </div>
                </FormField>
              </div>
            </div>

            <div className="mhs-basket-modal__actions">
              <PillButton type="submit" variant="primary">
                Kirim Permintaan
              </PillButton>
            </div>
          </form>
        </Card>

        <aside
          className="ds-card mhs-basket-detail-summary"
          aria-label="Ringkasan pengajuan"
        >
          <h2 className="mhs-basket-summary__title">Ringkasan Pengajuan</h2>
          <p className="mhs-basket-summary__subtitle">
            {lines.length} barang · {totalUnits} unit · {periodeLabel}
          </p>

          <div className="mhs-basket-summary__divider" />

          <ul
            className="mhs-basket-summary__items"
            aria-label="Barang yang diajukan"
          >
            {lines.map((line) => (
              <li key={line.item.id} className="mhs-basket-summary__item">
                <div
                  className={`mhs-basket-summary__thumb mhs-basket-thumb--${line.item.mediaTone}`}
                >
                  <LoanItemIllustration illustration={line.item.illustration} />
                </div>
                <div className="mhs-basket-summary__item-body">
                  <span className="mhs-basket-summary__item-name">
                    {line.item.name}
                  </span>
                  <div className="mhs-basket-summary__item-controls">
                    <Badge tone="primary">{line.quantity} unit</Badge>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mhs-basket-summary__divider" />

          <dl className="mhs-basket-detail-meta">
            <div>
              <dt>Tanggal</dt>
              <dd>{periodeLabel}</dd>
            </div>
            <div>
              <dt>{isPjMahasiswa ? 'Peminjam' : 'Penanggung Jawab'}</dt>
              <dd>
                {isPjMahasiswa
                  ? `${activeUser.name} (${activeUser.nim})`
                  : values.penanggungJawab.trim()
                    ? values.nimPenanggungJawab.trim()
                      ? `${values.penanggungJawab.trim()} (${values.nimPenanggungJawab.trim()})`
                      : values.penanggungJawab.trim()
                    : 'Belum diisi'}
              </dd>
            </div>
            <div>
              <dt>{isPjMahasiswa ? 'Program Studi' : 'Organisasi'}</dt>
              <dd>
                {isPjMahasiswa ? (activeUser.prodi ?? 'RPL') : organizationName}
              </dd>
            </div>
            <div>
              <dt>Total Barang</dt>
              <dd>{totalUnits} Item</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
