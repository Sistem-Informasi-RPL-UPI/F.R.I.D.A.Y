import { FormField, Input, TimePicker } from '@/shared/ui';
import type {
  LoanFormErrors,
  LoanFormValues,
} from '@/shared/item-loans/demoData';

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
        <Input id="loan-prodi" value={values.prodi} readOnly />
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
        id="loan-jam-selesai"
        label="Jam Selesai (Pengembalian Hari Sama) *"
        error={errors.jamSelesai}
      >
        <TimePicker
          id="loan-jam-selesai"
          ariaLabel="Jam Selesai (Pengembalian Hari Sama) *"
          value={values.jamSelesai}
          minuteStep={5}
          hasError={Boolean(errors.jamSelesai)}
          onChange={(val) => onUpdateField('jamSelesai', val)}
        />
      </FormField>
    </>
  );
}
