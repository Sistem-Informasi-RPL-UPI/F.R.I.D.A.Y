import { FormField, Input } from '../../../shared/ui';
import {
  PRODI_OPTIONS,
  type LoanFormErrors,
  type LoanFormValues,
} from '../data/peminjamanBarang';

export interface LoanFormFieldsProps {
  values: LoanFormValues;
  errors: LoanFormErrors;
  onUpdateField: <K extends keyof LoanFormValues>(
    field: K,
    value: LoanFormValues[K],
  ) => void;
}

export function LoanFormFieldsKuliah({
  values,
  errors,
  onUpdateField,
}: LoanFormFieldsProps) {
  return (
    <>
      <FormField id="loan-prodi" label="Program Studi *" error={errors.prodi}>
        <select
          id="loan-prodi"
          className={`ds-select ${errors.prodi ? 'ds-input--error' : ''}`}
          value={values.prodi}
          onChange={(e) => onUpdateField('prodi', e.target.value)}
        >
          {PRODI_OPTIONS.map((prodi) => (
            <option key={prodi} value={prodi}>
              {prodi}
            </option>
          ))}
        </select>
      </FormField>

      <FormField
        id="loan-kelas"
        label="Kelas / Angkatan *"
        error={errors.kelas}
      >
        <Input
          id="loan-kelas"
          placeholder="Contoh: 4A"
          value={values.kelas}
          hasError={Boolean(errors.kelas)}
          onChange={(e) => onUpdateField('kelas', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-mata-kuliah"
        label="Mata Kuliah *"
        error={errors.mataKuliah}
      >
        <Input
          id="loan-mata-kuliah"
          placeholder="Contoh: Pemrograman Web"
          value={values.mataKuliah}
          hasError={Boolean(errors.mataKuliah)}
          onChange={(e) => onUpdateField('mataKuliah', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-dosen"
        label="Dosen Pengampu *"
        error={errors.dosenPengampu}
      >
        <Input
          id="loan-dosen"
          placeholder="Contoh: Dr. Raden Budiarto"
          value={values.dosenPengampu}
          hasError={Boolean(errors.dosenPengampu)}
          onChange={(e) => onUpdateField('dosenPengampu', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-ruangan"
        label="Ruangan Kuliah *"
        error={errors.ruangan}
      >
        <Input
          id="loan-ruangan"
          placeholder="Contoh: R.204 / Lab RPL 1"
          value={values.ruangan}
          hasError={Boolean(errors.ruangan)}
          onChange={(e) => onUpdateField('ruangan', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-tanggal-pinjam"
        label="Tanggal Kuliah *"
        error={errors.tanggalPinjam}
      >
        <Input
          id="loan-tanggal-pinjam"
          type="date"
          value={values.tanggalPinjam}
          hasError={Boolean(errors.tanggalPinjam)}
          onChange={(e) => {
            onUpdateField('tanggalPinjam', e.target.value);
            onUpdateField('tanggalKembali', e.target.value);
          }}
        />
      </FormField>

      <FormField
        id="loan-jam-mulai"
        label="Jam Mulai *"
        error={errors.jamMulai}
      >
        <Input
          id="loan-jam-mulai"
          type="time"
          value={values.jamMulai}
          hasError={Boolean(errors.jamMulai)}
          onChange={(e) => onUpdateField('jamMulai', e.target.value)}
        />
      </FormField>

      <FormField
        id="loan-jam-selesai"
        label="Jam Selesai (Pengembalian Hari Sama) *"
        error={errors.jamSelesai}
      >
        <Input
          id="loan-jam-selesai"
          type="time"
          value={values.jamSelesai}
          hasError={Boolean(errors.jamSelesai)}
          onChange={(e) => onUpdateField('jamSelesai', e.target.value)}
        />
      </FormField>
    </>
  );
}
