import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  buildDayTimeSlots,
  getMorningMaxPos,
  getTotalPosForDay,
  timeToMinutes,
  useJadwalTime,
  type DayName,
} from '../../../shared/jadwal';
import { isValidTimeHHMM } from '../../../shared/lib/validation';
import {
  Badge,
  Button,
  Card,
  FormField,
  Input,
  TimePicker,
} from '../../../shared/ui';

export function SettingWaktuPage() {
  const { pengaturanWaktu, updatePengaturanWaktu } = useJadwalTime();

  const [durasiSks, setDurasiSks] = useState<number>(pengaturanWaktu.durasiSks);
  const [mulaiPagi, setMulaiPagi] = useState<string>(pengaturanWaktu.mulaiPagi);
  const [istirahatMulai, setIstirahatMulai] = useState<string>(
    pengaturanWaktu.istirahatMulai ?? '12:00',
  );
  const [istirahatSelesai, setIstirahatSelesai] = useState<string>(
    pengaturanWaktu.istirahatSelesai ?? '13:00',
  );
  const [mulaiPagiJumat, setMulaiPagiJumat] = useState<string>(
    pengaturanWaktu.mulaiPagiJumat,
  );
  const [istirahatMulaiJumat, setIstirahatMulaiJumat] = useState<string>(
    pengaturanWaktu.istirahatMulaiJumat ?? '12:00',
  );
  const [mulaiSiangJumat, setMulaiSiangJumat] = useState<string>(
    pengaturanWaktu.mulaiSiangJumat,
  );
  const [previewDay, setPreviewDay] = useState<DayName>('SENIN');
  const [fieldErrors, setFieldErrors] = useState<
    Partial<
      Record<
        | 'mulaiPagi'
        | 'durasiSks'
        | 'istirahatMulai'
        | 'istirahatSelesai'
        | 'mulaiPagiJumat'
        | 'istirahatMulaiJumat'
        | 'mulaiSiangJumat',
        string
      >
    >
  >({});

  const regularBreakDuration = Math.max(
    0,
    timeToMinutes(istirahatSelesai) - timeToMinutes(istirahatMulai),
  );
  const fridayBreakDuration = Math.max(
    0,
    timeToMinutes(mulaiSiangJumat) - timeToMinutes(istirahatMulaiJumat),
  );

  const draftSettings = useMemo(
    () => ({
      durasiSks: Math.max(15, Math.min(120, durasiSks || 50)),
      mulaiPagi,
      istirahat: Math.max(15, regularBreakDuration || 60),
      istirahatMulai,
      istirahatSelesai,
      mulaiPagiJumat,
      istirahatMulaiJumat,
      mulaiSiangJumat,
    }),
    [
      durasiSks,
      istirahatMulai,
      istirahatMulaiJumat,
      istirahatSelesai,
      mulaiPagi,
      mulaiPagiJumat,
      mulaiSiangJumat,
      regularBreakDuration,
    ],
  );

  const previewSlots = useMemo(
    () => buildDayTimeSlots(previewDay, draftSettings),
    [draftSettings, previewDay],
  );

  const morningPosCount = useMemo(
    () => getMorningMaxPos(previewDay, draftSettings),
    [draftSettings, previewDay],
  );
  const previewTotalPos = getTotalPosForDay(previewDay);

  function validateTimeFields() {
    const errors: Partial<
      Record<
        | 'mulaiPagi'
        | 'durasiSks'
        | 'istirahatMulai'
        | 'istirahatSelesai'
        | 'mulaiPagiJumat'
        | 'istirahatMulaiJumat'
        | 'mulaiSiangJumat',
        string
      >
    > = {};

    if (!Number.isInteger(durasiSks) || durasiSks < 15 || durasiSks > 120) {
      errors.durasiSks = 'Durasi SKS harus berupa angka bulat 15–120 menit.';
    }

    if (!isValidTimeHHMM(mulaiPagi)) {
      errors.mulaiPagi = 'Format jam mulai harus HH:MM.';
    } else {
      const m = timeToMinutes(mulaiPagi);
      if (m < 300 || m > 720) {
        errors.mulaiPagi = 'Jam mulai pagi harus antara 05:00 dan 12:00.';
      }
    }

    if (!isValidTimeHHMM(istirahatMulai)) {
      errors.istirahatMulai = 'Format jam mulai istirahat harus HH:MM.';
    } else if (
      isValidTimeHHMM(mulaiPagi) &&
      timeToMinutes(istirahatMulai) <= timeToMinutes(mulaiPagi)
    ) {
      errors.istirahatMulai = 'Mulai istirahat harus setelah jam mulai pagi.';
    }

    if (!isValidTimeHHMM(istirahatSelesai)) {
      errors.istirahatSelesai = 'Format jam selesai istirahat harus HH:MM.';
    } else if (
      isValidTimeHHMM(istirahatMulai) &&
      timeToMinutes(istirahatSelesai) - timeToMinutes(istirahatMulai) < 15
    ) {
      errors.istirahatSelesai =
        'Selesai istirahat minimal 15 menit setelah mulai istirahat.';
    }

    if (!isValidTimeHHMM(mulaiPagiJumat)) {
      errors.mulaiPagiJumat = 'Format jam mulai pagi Jumat harus HH:MM.';
    } else {
      const m = timeToMinutes(mulaiPagiJumat);
      if (m < 300 || m > 720) {
        errors.mulaiPagiJumat =
          'Jam mulai pagi Jumat harus antara 05:00 dan 12:00.';
      }
    }

    if (!isValidTimeHHMM(istirahatMulaiJumat)) {
      errors.istirahatMulaiJumat =
        'Format jam mulai istirahat Jumat harus HH:MM.';
    } else if (
      isValidTimeHHMM(mulaiPagiJumat) &&
      timeToMinutes(istirahatMulaiJumat) <= timeToMinutes(mulaiPagiJumat)
    ) {
      errors.istirahatMulaiJumat =
        'Mulai istirahat Jumat harus setelah jam mulai pagi Jumat.';
    }

    if (!isValidTimeHHMM(mulaiSiangJumat)) {
      errors.mulaiSiangJumat =
        'Format jam selesai istirahat Jumat harus HH:MM.';
    } else if (
      isValidTimeHHMM(istirahatMulaiJumat) &&
      timeToMinutes(mulaiSiangJumat) - timeToMinutes(istirahatMulaiJumat) < 15
    ) {
      errors.mulaiSiangJumat =
        'Selesai istirahat Jumat minimal 15 menit setelah mulai istirahat Jumat.';
    }

    return errors;
  }

  function handleApply(e: FormEvent) {
    e.preventDefault();
    const nextErrors = validateTimeFields();
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});
    const res = updatePengaturanWaktu({
      durasiSks,
      mulaiPagi,
      istirahat: Math.max(15, regularBreakDuration || 60),
      istirahatMulai,
      istirahatSelesai,
      mulaiPagiJumat,
      istirahatMulaiJumat,
      mulaiSiangJumat,
    });
    if (!res.ok) {
      toast.error('Gagal Menyimpan Pengaturan', {
        description: res.error ?? 'Gagal menyimpan pengaturan waktu.',
      });
      return;
    }
    toast.success('Pengaturan Waktu Diterapkan', {
      description: `Mulai ${mulaiPagi}, ${durasiSks} menit/SKS, istirahat ${istirahatMulai}–${istirahatSelesai} (Jumat ${istirahatMulaiJumat}–${mulaiSiangJumat}). Seluruh label jam di Matriks Mind Mapping, Panel Parkir, dan Daftar Mata Kuliah telah diperbarui.`,
    });
  }

  return (
    <div className="sw-page">
      <header className="sw-header">
        <Badge tone="primary">Pengaturan • 6.8</Badge>
        <h4 className="sw-header__title">Setting Waktu Perkuliahan</h4>
        <p className="sw-header__desc">
          Konfigurasi jam mulai perkuliahan, lama waktu tiap SKS (15–120m), dan
          rentang jam istirahat (mulai sampai selesai).
        </p>
      </header>

      <div className="sw-layout">
        <Card className="sw-card" data-tour="waktu-params">
          <h6 className="sw-card__title">Parameter Waktu &amp; Preset</h6>
          <form onSubmit={handleApply} className="sw-form" noValidate>
            <div>
              <div
                className="ds-field__label"
                style={{ marginBottom: '0.45rem' }}
              >
                Preset Lama Waktu Tiap SKS (FR-T1)
              </div>
              <div className="sw-presets">
                {[50, 45, 40, 60].map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={durasiSks === preset ? 'primary' : 'outline'}
                    onClick={() => {
                      setDurasiSks(preset);
                      setFieldErrors((prev) => ({
                        ...prev,
                        durasiSks: undefined,
                      }));
                    }}
                  >
                    {preset}m / SKS
                  </Button>
                ))}
              </div>
            </div>

            <div className="sw-field-grid">
              <FormField
                id="sw-mulai-pagi"
                label="1. Jam Mulai (Senin–Kamis)"
                error={fieldErrors.mulaiPagi}
              >
                <TimePicker
                  id="sw-mulai-pagi"
                  ariaLabel="1. Jam Mulai (Senin–Kamis)"
                  value={mulaiPagi}
                  minuteStep={5}
                  hasError={Boolean(fieldErrors.mulaiPagi)}
                  onChange={(val) => {
                    setMulaiPagi(val);
                    setFieldErrors((prev) => ({
                      ...prev,
                      mulaiPagi: undefined,
                    }));
                  }}
                />
              </FormField>
              <FormField
                id="sw-durasi"
                label="2. Lama Waktu Tiap SKS (menit)"
                error={fieldErrors.durasiSks}
              >
                <Input
                  id="sw-durasi"
                  type="number"
                  min={15}
                  max={120}
                  value={durasiSks}
                  hasError={Boolean(fieldErrors.durasiSks)}
                  onChange={(e) => {
                    setDurasiSks(Number(e.target.value));
                    setFieldErrors((prev) => ({
                      ...prev,
                      durasiSks: undefined,
                    }));
                  }}
                  onBlur={() => {
                    if (
                      !Number.isInteger(durasiSks) ||
                      durasiSks < 15 ||
                      durasiSks > 120
                    ) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        durasiSks:
                          'Durasi SKS harus berupa angka bulat 15–120 menit.',
                      }));
                    }
                  }}
                />
              </FormField>
            </div>

            <div className="sw-section-box">
              <div className="sw-section-box__header">
                <strong className="sw-section-box__title">
                  3. Jam Istirahat (Senin–Kamis)
                </strong>
                <Badge tone="accent">{regularBreakDuration} menit</Badge>
              </div>
              <div className="sw-field-grid">
                <FormField
                  id="sw-istirahat-mulai"
                  label="Mulai Istirahat"
                  error={fieldErrors.istirahatMulai}
                >
                  <TimePicker
                    id="sw-istirahat-mulai"
                    ariaLabel="Mulai Istirahat"
                    value={istirahatMulai}
                    minuteStep={5}
                    hasError={Boolean(fieldErrors.istirahatMulai)}
                    onChange={(val) => {
                      setIstirahatMulai(val);
                      setFieldErrors((prev) => ({
                        ...prev,
                        istirahatMulai: undefined,
                      }));
                    }}
                  />
                </FormField>
                <FormField
                  id="sw-istirahat-selesai"
                  label="Selesai Istirahat"
                  error={fieldErrors.istirahatSelesai}
                >
                  <TimePicker
                    id="sw-istirahat-selesai"
                    ariaLabel="Selesai Istirahat"
                    value={istirahatSelesai}
                    minuteStep={5}
                    hasError={Boolean(fieldErrors.istirahatSelesai)}
                    onChange={(val) => {
                      setIstirahatSelesai(val);
                      setFieldErrors((prev) => ({
                        ...prev,
                        istirahatSelesai: undefined,
                      }));
                    }}
                  />
                </FormField>
              </div>
            </div>

            <div className="sw-section-box">
              <div className="sw-section-box__header">
                <strong className="sw-section-box__title">
                  Pengaturan Khusus Hari Jumat (Sholat Jumat)
                </strong>
                <Badge tone="accent">{fridayBreakDuration} menit</Badge>
              </div>
              <FormField
                id="sw-pagi-jumat"
                label="Jam Mulai Pagi Jumat"
                error={fieldErrors.mulaiPagiJumat}
              >
                <TimePicker
                  id="sw-pagi-jumat"
                  ariaLabel="Jam Mulai Pagi Jumat"
                  value={mulaiPagiJumat}
                  minuteStep={5}
                  hasError={Boolean(fieldErrors.mulaiPagiJumat)}
                  onChange={(val) => {
                    setMulaiPagiJumat(val);
                    setFieldErrors((prev) => ({
                      ...prev,
                      mulaiPagiJumat: undefined,
                    }));
                  }}
                />
              </FormField>
              <div className="sw-field-grid">
                <FormField
                  id="sw-istirahat-mulai-jumat"
                  label="Mulai Istirahat Jumat"
                  error={fieldErrors.istirahatMulaiJumat}
                >
                  <TimePicker
                    id="sw-istirahat-mulai-jumat"
                    ariaLabel="Mulai Istirahat Jumat"
                    value={istirahatMulaiJumat}
                    minuteStep={5}
                    hasError={Boolean(fieldErrors.istirahatMulaiJumat)}
                    onChange={(val) => {
                      setIstirahatMulaiJumat(val);
                      setFieldErrors((prev) => ({
                        ...prev,
                        istirahatMulaiJumat: undefined,
                      }));
                    }}
                  />
                </FormField>
                <FormField
                  id="sw-siang-jumat"
                  label="Selesai Istirahat Jumat"
                  error={fieldErrors.mulaiSiangJumat}
                >
                  <TimePicker
                    id="sw-siang-jumat"
                    ariaLabel="Selesai Istirahat Jumat"
                    value={mulaiSiangJumat}
                    minuteStep={5}
                    hasError={Boolean(fieldErrors.mulaiSiangJumat)}
                    onChange={(val) => {
                      setMulaiSiangJumat(val);
                      setFieldErrors((prev) => ({
                        ...prev,
                        mulaiSiangJumat: undefined,
                      }));
                    }}
                  />
                </FormField>
              </div>
            </div>

            <div className="sw-summary-note">
              Total <strong>{previewTotalPos} Pos</strong>: sesi pagi Pos 1–
              {morningPosCount} dan sesi siang Pos {morningPosCount + 1}–
              {previewTotalPos} pada pratinjau hari{' '}
              <strong>{previewDay}</strong>.
            </div>

            <Button type="submit" variant="primary" className="sw-submit-btn">
              Terapkan &amp; Hitung Ulang Semua Slot Waktu
            </Button>
          </form>
        </Card>

        <Card className="sw-card" data-tour="waktu-preview">
          <div className="sw-preview-header">
            <h6 className="sw-card__title" style={{ margin: 0 }}>
              Pratinjau Kalkulasi Pos Waktu
            </h6>
            <div className="sw-preview-tabs">
              <Button
                size="sm"
                variant={previewDay === 'SENIN' ? 'primary' : 'outline'}
                onClick={() => setPreviewDay('SENIN')}
              >
                Senin–Kamis
              </Button>
              <Button
                size="sm"
                variant={previewDay === 'JUMAT' ? 'primary' : 'outline'}
                onClick={() => setPreviewDay('JUMAT')}
              >
                Khusus Jumat
              </Button>
            </div>
          </div>

          <div className="ds-table-wrap sw-preview-table-wrap">
            <table className="ds-table sw-preview-table">
              <thead>
                <tr>
                  <th>Pos</th>
                  <th>Sesi</th>
                  <th>Rentang Jam</th>
                </tr>
              </thead>
              <tbody>
                {previewSlots.map((s, idx) => (
                  <tr
                    key={idx}
                    className={s.isBreak ? 'sw-preview-row--break' : undefined}
                  >
                    <td className="sw-preview-cell--pos">
                      {s.isBreak ? '-' : `Pos ${s.pos}`}
                    </td>
                    <td>
                      {s.isBreak ? (
                        <Badge tone="accent">ISTIRAHAT</Badge>
                      ) : s.session === 'pagi' ? (
                        <Badge tone="primary">Sesi Pagi</Badge>
                      ) : (
                        <Badge tone="secondary">Sesi Siang/Sore</Badge>
                      )}
                    </td>
                    <td className="sw-preview-cell--time">
                      <strong>{s.label}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
