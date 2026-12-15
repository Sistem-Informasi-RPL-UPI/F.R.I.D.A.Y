import { useMemo, useState, type FormEvent } from 'react';
import {
  buildDayTimeSlots,
  getMorningMaxPos,
  getTotalPosForDay,
  timeToMinutes,
  useJadwalStore,
  type DayName,
} from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from '../../../shared/ui';

export function SettingWaktuPage() {
  const { pengaturanWaktu, updatePengaturanWaktu } = useJadwalStore();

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
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger';
    text: string;
  } | null>(null);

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

  function handleApply(e: FormEvent) {
    e.preventDefault();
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
      setFeedback({
        tone: 'danger',
        text: res.error ?? 'Gagal menyimpan pengaturan waktu.',
      });
      return;
    }
    setFeedback({
      tone: 'success',
      text: `Setting waktu diterapkan: mulai ${mulaiPagi}, ${durasiSks} menit/SKS, istirahat ${istirahatMulai}–${istirahatSelesai} (Jumat ${istirahatMulaiJumat}–${mulaiSiangJumat}). Seluruh label jam di Matriks Mind Mapping, Panel Parkir, dan Daftar Mata Kuliah telah diperbarui.`,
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

      {feedback && <Alert tone={feedback.tone}>{feedback.text}</Alert>}

      <div className="sw-layout">
        <Card className="sw-card">
          <h6 className="sw-card__title">Parameter Waktu &amp; Preset</h6>
          <form onSubmit={handleApply} className="sw-form">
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
                    onClick={() => setDurasiSks(preset)}
                  >
                    {preset}m / SKS
                  </Button>
                ))}
              </div>
            </div>

            <div className="sw-field-grid">
              <FormField id="sw-mulai-pagi" label="1. Jam Mulai (Senin–Kamis)">
                <Input
                  id="sw-mulai-pagi"
                  type="time"
                  value={mulaiPagi}
                  onChange={(e) => setMulaiPagi(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="sw-durasi" label="2. Lama Waktu Tiap SKS (menit)">
                <Input
                  id="sw-durasi"
                  type="number"
                  min={15}
                  max={120}
                  value={durasiSks}
                  onChange={(e) => setDurasiSks(Number(e.target.value))}
                  required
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
                <FormField id="sw-istirahat-mulai" label="Mulai Istirahat">
                  <Input
                    id="sw-istirahat-mulai"
                    type="time"
                    value={istirahatMulai}
                    onChange={(e) => setIstirahatMulai(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="sw-istirahat-selesai" label="Selesai Istirahat">
                  <Input
                    id="sw-istirahat-selesai"
                    type="time"
                    value={istirahatSelesai}
                    onChange={(e) => setIstirahatSelesai(e.target.value)}
                    required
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
              <FormField id="sw-pagi-jumat" label="Jam Mulai Pagi Jumat">
                <Input
                  id="sw-pagi-jumat"
                  type="time"
                  value={mulaiPagiJumat}
                  onChange={(e) => setMulaiPagiJumat(e.target.value)}
                  required
                />
              </FormField>
              <div className="sw-field-grid">
                <FormField
                  id="sw-istirahat-mulai-jumat"
                  label="Mulai Istirahat Jumat"
                >
                  <Input
                    id="sw-istirahat-mulai-jumat"
                    type="time"
                    value={istirahatMulaiJumat}
                    onChange={(e) => setIstirahatMulaiJumat(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="sw-siang-jumat" label="Selesai Istirahat Jumat">
                  <Input
                    id="sw-siang-jumat"
                    type="time"
                    value={mulaiSiangJumat}
                    onChange={(e) => setMulaiSiangJumat(e.target.value)}
                    required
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

        <Card className="sw-card">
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
