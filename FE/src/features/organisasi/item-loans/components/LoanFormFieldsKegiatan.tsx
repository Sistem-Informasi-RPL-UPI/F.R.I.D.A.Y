import { FormField, Input, TimePicker } from '@/shared/ui';
import type { LoanFormFieldsProps } from './LoanFormFieldsKuliah';

export function LoanFormFieldsKegiatan({
  values,
  errors,
  onUpdateField,
}: LoanFormFieldsProps) {
  return (
    <>
      <FormField
        id="loan-nama-organisasi"
        label="Nama Organisasi (HIMA / BEM / UKM) *"
        error={errors.namaOrganisasi}
      >
        <Input
          id="loan-nama-organisasi"
          placeholder="Contoh: HIMARPL"
          value={values.namaOrganisasi}
          hasError={Boolean(errors.namaOrganisasi)}
          onChange={(e) => onUpdateField('namaOrganisasi', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-nama-kegiatan"
        label="Nama Kegiatan *"
        error={errors.namaKegiatan}
      >
        <Input
          id="loan-nama-kegiatan"
          placeholder="Contoh: Seminar Nasional Teknologi"
          value={values.namaKegiatan}
          hasError={Boolean(errors.namaKegiatan)}
          onChange={(e) => onUpdateField('namaKegiatan', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-lokasi-kegiatan"
        label="Lokasi Kegiatan *"
        error={errors.lokasiKegiatan}
      >
        <Input
          id="loan-lokasi-kegiatan"
          placeholder="Contoh: Aula Barat UPI Cibiru"
          value={values.lokasiKegiatan}
          hasError={Boolean(errors.lokasiKegiatan)}
          onChange={(e) => onUpdateField('lokasiKegiatan', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-nomor-surat"
        label="Nomor Surat / Proposal Kegiatan *"
        error={errors.nomorSurat}
      >
        <Input
          id="loan-nomor-surat"
          placeholder="Contoh: 031/SU/HIMARPL/VI/2025"
          value={values.nomorSurat}
          hasError={Boolean(errors.nomorSurat)}
          onChange={(e) => onUpdateField('nomorSurat', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-tanggal-pinjam"
        label="Tanggal Mulai Kegiatan *"
        error={errors.tanggalPinjam}
      >
        <Input
          id="loan-tanggal-pinjam"
          type="date"
          value={values.tanggalPinjam}
          hasError={Boolean(errors.tanggalPinjam)}
          onChange={(e) => onUpdateField('tanggalPinjam', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-jam-mulai"
        label="Jam Mulai *"
        error={errors.jamMulai}
      >
        <TimePicker
          id="loan-jam-mulai"
          ariaLabel="Jam Mulai *"
          value={values.jamMulai}
          minuteStep={5}
          hasError={Boolean(errors.jamMulai)}
          onChange={(val) => onUpdateField('jamMulai', val)}
        />
      </FormField>

      <FormField
        id="loan-tanggal-kembali"
        label="Tanggal Pengembalian *"
        error={errors.tanggalKembali}
      >
        <Input
          id="loan-tanggal-kembali"
          type="date"
          value={values.tanggalKembali}
          hasError={Boolean(errors.tanggalKembali)}
          onChange={(e) => onUpdateField('tanggalKembali', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-jam-selesai"
        label="Jam Pengembalian *"
        error={errors.jamSelesai}
      >
        <TimePicker
          id="loan-jam-selesai"
          ariaLabel="Jam Pengembalian *"
          value={values.jamSelesai}
          minuteStep={5}
          hasError={Boolean(errors.jamSelesai)}
          onChange={(val) => onUpdateField('jamSelesai', val)}
        />
      </FormField>
    </>
  );
}
