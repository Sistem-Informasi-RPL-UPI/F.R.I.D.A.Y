import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ALL_DAYS,
  getDosenDayTimeWindow,
  timeToMinutes,
  useJadwalStore,
  WORK_DAYS,
  type DailyTimeWindow,
  type DayName,
  type Dosen,
} from '../../../shared/jadwal';
import { isValidTimeHHMM } from '../../../shared/lib/validation';
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  TimePicker,
} from '../../../shared/ui';

type FilterMode = 'ALL' | 'CUSTOM' | 'FLEXIBLE' | 'LUAR';

function createDefaultDaySchedules(): Record<DayName, DailyTimeWindow> {
  return {
    SENIN: { startTime: '07:00', endTime: '18:00' },
    SELASA: { startTime: '07:00', endTime: '18:00' },
    RABU: { startTime: '07:00', endTime: '18:00' },
    KAMIS: { startTime: '07:00', endTime: '18:00' },
    JUMAT: { startTime: '07:00', endTime: '18:00' },
  };
}

export function KetersediaanDosenPage() {
  const { dosenList, updateKetersediaanDosen } = useJadwalStore();

  const [filterMode, setFilterMode] = useState<FilterMode>('ALL');
  const [hideWithoutCourses, setHideWithoutCourses] = useState<boolean>(true);
  const [search, setSearch] = useState('');

  const [activeDosen, setActiveDosen] = useState<Dosen | null>(null);
  const [selectedDays, setSelectedDays] = useState<DayName[]>([...WORK_DAYS]);
  const [daySchedules, setDaySchedules] = useState<
    Record<DayName, DailyTimeWindow>
  >(createDefaultDaySchedules);
  const [daysError, setDaysError] = useState<string | null>(null);
  const [dayTimeErrors, setDayTimeErrors] = useState<
    Partial<Record<DayName, string>>
  >({});

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dosenList.filter((d) => {
      if (hideWithoutCourses && d.jumlahMk === 0) return false;
      if (filterMode === 'CUSTOM' && !d.ketersediaan.isCustom) return false;
      if (filterMode === 'FLEXIBLE' && d.ketersediaan.isCustom) return false;
      if (filterMode === 'LUAR' && d.status !== 'Dosen Luar') return false;
      if (!q) return true;
      const mkMatch = d.mataKuliah.some(
        (mk) =>
          mk.kode.toLowerCase().includes(q) ||
          mk.nama.toLowerCase().includes(q),
      );
      return (
        d.kode.toLowerCase().includes(q) ||
        d.nama.toLowerCase().includes(q) ||
        mkMatch
      );
    });
  }, [dosenList, filterMode, hideWithoutCourses, search]);

  function openModal(d: Dosen) {
    setActiveDosen(d);
    setSelectedDays([...d.ketersediaan.hari]);
    const nextSchedules = createDefaultDaySchedules();
    for (const day of ALL_DAYS) {
      nextSchedules[day] = getDosenDayTimeWindow(d.ketersediaan, day);
    }
    setDaySchedules(nextSchedules);
    setDaysError(null);
    setDayTimeErrors({});
  }

  function toggleDay(day: DayName) {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
    setDaysError(null);
  }

  function applyPresetToAllActiveDays(start: string, end: string) {
    setDaySchedules((prev) => {
      const next = { ...prev };
      const targets = selectedDays.length > 0 ? selectedDays : [...ALL_DAYS];
      for (const day of targets) {
        next[day] = { startTime: start, endTime: end };
      }
      return next;
    });
    setDayTimeErrors({});
  }

  function updateDayTime(
    day: DayName,
    field: 'startTime' | 'endTime',
    value: string,
  ) {
    setDaySchedules((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value,
      },
    }));
    setDayTimeErrors((prev) => {
      if (!prev[day]) return prev;
      const next = { ...prev };
      delete next[day];
      return next;
    });
  }

  function setDayPreset(day: DayName, start: string, end: string) {
    setDaySchedules((prev) => ({
      ...prev,
      [day]: { startTime: start, endTime: end },
    }));
    setDayTimeErrors((prev) => {
      if (!prev[day]) return prev;
      const next = { ...prev };
      delete next[day];
      return next;
    });
  }

  function handleSaveModal() {
    if (!activeDosen) return;
    if (selectedDays.length === 0) {
      setDaysError('Pilih minimal 1 hari mengajar.');
      return;
    }

    const orderedDays = ALL_DAYS.filter((day) => selectedDays.includes(day));
    const nextTimeErrors: Partial<Record<DayName, string>> = {};

    for (const day of orderedDays) {
      const { startTime, endTime } = daySchedules[day];
      if (!isValidTimeHHMM(startTime) || !isValidTimeHHMM(endTime)) {
        nextTimeErrors[day] = 'Format jam tidak valid (gunakan HH:MM).';
        continue;
      }
      const startMin = timeToMinutes(startTime);
      const endMin = timeToMinutes(endTime);
      if (startMin < 420 || endMin > 1080) {
        nextTimeErrors[day] =
          'Rentang jam mengajar harus berada di dalam jam operasional 07:00–18:00.';
      } else if (endMin - startMin < 30) {
        nextTimeErrors[day] =
          'Jam selesai harus lebih besar minimal 30 menit dari jam mulai.';
      }
    }

    if (Object.keys(nextTimeErrors).length > 0) {
      setDayTimeErrors(nextTimeErrors);
      return;
    }

    const jamPerHari: Partial<Record<DayName, DailyTimeWindow>> = {};
    for (const day of orderedDays) {
      jamPerHari[day] = daySchedules[day];
    }
    const res = updateKetersediaanDosen(activeDosen.kode, {
      hari: orderedDays,
      jamPerHari,
    });
    if (!res.ok) {
      toast.error('Pengaturan Waktu Tidak Valid', {
        description: res.error ?? 'Pengaturan waktu tidak valid.',
      });
      return;
    }
    toast.success('Ketersediaan Dosen Disimpan', {
      description: `Ketersediaan mengajar ${activeDosen.kode} (${activeDosen.nama}) berhasil disimpan.`,
    });
    setActiveDosen(null);
  }

  function handleResetFlexible() {
    if (!activeDosen) return;
    updateKetersediaanDosen(activeDosen.kode, { reset: true });
    toast.info('Ketersediaan Direset', {
      description: `Jadwal mengajar ${activeDosen.kode} (${activeDosen.nama}) direset ke Bebas Fleksibel (Senin–Jumat 07:00–18:00).`,
    });
    setActiveDosen(null);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <Badge tone="primary">Data Dosen • 6.3</Badge>
          <h4 style={{ marginTop: '0.35rem', marginBottom: '0.25rem' }}>
            Ketersediaan Dosen
          </h4>
          <p style={{ color: 'var(--color-ink-secondary)', margin: 0 }}>
            Atur preferensi hari dan rentang jam mengajar dosen yang wajib
            dipatuhi Generator dan validasi Matriks.
          </p>
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: 'var(--text-body-sm-size)',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={hideWithoutCourses}
            onChange={(e) => setHideWithoutCourses(e.target.checked)}
          />
          Sembunyikan dosen tanpa MK
        </label>
      </header>

      <Card>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <Button
              size="sm"
              variant={filterMode === 'ALL' ? 'primary' : 'outline'}
              onClick={() => setFilterMode('ALL')}
            >
              Semua Dosen
            </Button>
            <Button
              size="sm"
              variant={filterMode === 'CUSTOM' ? 'primary' : 'outline'}
              onClick={() => setFilterMode('CUSTOM')}
            >
              Punya Jadwal Khusus
            </Button>
            <Button
              size="sm"
              variant={filterMode === 'FLEXIBLE' ? 'primary' : 'outline'}
              onClick={() => setFilterMode('FLEXIBLE')}
            >
              Bebas Fleksibel
            </Button>
            <Button
              size="sm"
              variant={filterMode === 'LUAR' ? 'primary' : 'outline'}
              onClick={() => setFilterMode('LUAR')}
            >
              Dosen Luar
            </Button>
          </div>

          <div style={{ minWidth: '260px' }}>
            <Input
              aria-label="Cari dosen atau MK"
              placeholder="Cari kode, nama dosen, atau MK..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </Card>

      <div className="ds-grid">
        {filteredList.length === 0 ? (
          <div className="ds-col-12">
            <Card>
              <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                Tidak ada dosen yang cocok dengan filter saat ini.
              </p>
            </Card>
          </div>
        ) : (
          filteredList.map((d) => (
            <div key={d.kode} className="ds-col-6">
              <Card>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                    marginBottom: '0.75rem',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <strong>{d.kode}</strong>
                      <Badge
                        tone={
                          d.status === 'Dosen Tetap' ? 'primary' : 'secondary'
                        }
                      >
                        {d.status}
                      </Badge>
                      <Badge
                        tone={d.ketersediaan.isCustom ? 'accent' : 'success'}
                      >
                        {d.ketersediaan.isCustom
                          ? 'Jadwal Khusus'
                          : 'Bebas Fleksibel'}
                      </Badge>
                    </div>
                    <h6 style={{ margin: '0.35rem 0 0' }}>{d.nama}</h6>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openModal(d)}
                  >
                    Atur Hari &amp; Jam
                  </Button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: '1rem',
                    fontSize: 'var(--text-body-sm-size)',
                    color: 'var(--color-ink-secondary)',
                    marginBottom: '0.5rem',
                  }}
                >
                  <span>
                    Total SKS: <strong>{d.totalSks} SKS</strong>
                  </span>
                  <span>
                    Jumlah Kelas: <strong>{d.jumlahMk} Kelas</strong>
                  </span>
                </div>

                <div
                  style={{
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-surface-muted)',
                    border: '1px solid var(--color-border)',
                    fontSize: 'var(--text-body-sm-size)',
                  }}
                >
                  {(() => {
                    const windows = d.ketersediaan.hari.map((day) => ({
                      day,
                      ...getDosenDayTimeWindow(d.ketersediaan, day),
                    }));
                    const first = windows[0];
                    const allSame =
                      first &&
                      windows.every(
                        (w) =>
                          w.startTime === first.startTime &&
                          w.endTime === first.endTime,
                      );
                    if (allSame) {
                      return (
                        <>
                          <div>
                            <strong>Hari:</strong>{' '}
                            {d.ketersediaan.hari.join(', ')}
                          </div>
                          <div>
                            <strong>Rentang Jam:</strong> {first.startTime} –{' '}
                            {first.endTime}
                          </div>
                        </>
                      );
                    }
                    return (
                      <div>
                        <strong>Jadwal Per Hari:</strong>
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '0.35rem',
                            marginTop: '0.3rem',
                          }}
                        >
                          {windows.map((w) => (
                            <span
                              key={w.day}
                              style={{
                                fontSize: '0.75rem',
                                padding: '2px 7px',
                                borderRadius: '4px',
                                backgroundColor: 'var(--color-surface)',
                                border: '1px solid var(--color-border)',
                              }}
                            >
                              <strong>{w.day}:</strong> {w.startTime}–
                              {w.endTime}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </Card>
            </div>
          ))
        )}
      </div>

      {/* FR-K4: Modal Pengaturan Ketersediaan Dosen */}
      <Dialog
        open={activeDosen !== null}
        onOpenChange={(open) => {
          if (!open) setActiveDosen(null);
        }}
      >
        {activeDosen ? (
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>
                Atur Ketersediaan — {activeDosen.kode} ({activeDosen.nama})
              </DialogTitle>
            </DialogHeader>

            <div style={{ marginBottom: '1rem' }}>
              <div
                className="ds-field__label"
                style={{ marginBottom: '0.5rem' }}
              >
                Hari yang Diizinkan (Preset &amp; Pilihan)
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  marginBottom: '0.5rem',
                }}
              >
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedDays([...WORK_DAYS]);
                    setDaysError(null);
                  }}
                >
                  Senin–Jumat
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedDays(['SENIN', 'RABU', 'JUMAT']);
                    setDaysError(null);
                  }}
                >
                  Senin, Rabu, Jumat
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedDays(['SELASA', 'KAMIS']);
                    setDaysError(null);
                  }}
                >
                  Selasa &amp; Kamis
                </Button>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {ALL_DAYS.map((day) => {
                  const active = selectedDays.includes(day);
                  return (
                    <Button
                      key={day}
                      size="sm"
                      variant={active ? 'primary' : 'outline'}
                      onClick={() => toggleDay(day)}
                    >
                      {day}
                    </Button>
                  );
                })}
              </div>
              {daysError ? (
                <span
                  className="ds-field__error"
                  role="alert"
                  style={{ display: 'block', marginTop: '0.4rem' }}
                >
                  {daysError}
                </span>
              ) : null}
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <div
                className="ds-field__label"
                style={{ marginBottom: '0.5rem' }}
              >
                Terapkan Cepat ke Semua Hari Aktif
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  marginBottom: '0.75rem',
                }}
              >
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => applyPresetToAllActiveDays('07:00', '18:00')}
                >
                  Semua Jam (07:00–18:00)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => applyPresetToAllActiveDays('07:00', '12:00')}
                >
                  Pagi Saja (07:00–12:00)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => applyPresetToAllActiveDays('13:00', '18:00')}
                >
                  Siang/Sore (13:00–18:00)
                </Button>
              </div>

              <div
                className="ds-field__label"
                style={{ marginBottom: '0.5rem' }}
              >
                Jam Mengajar Per Hari
              </div>
              {selectedDays.length === 0 ? (
                <div
                  style={{
                    fontSize: 'var(--text-body-sm-size)',
                    color: 'var(--color-ink-muted)',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px dashed var(--color-border-strong)',
                  }}
                >
                  Pilih minimal satu hari di atas untuk mengatur jam mengajar.
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    maxHeight: '260px',
                    overflowY: 'auto',
                    paddingRight: '0.25rem',
                  }}
                >
                  {ALL_DAYS.filter((day) => selectedDays.includes(day)).map(
                    (day) => {
                      const dw = daySchedules[day];
                      const timeError = dayTimeErrors[day];
                      return (
                        <div
                          key={day}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.35rem',
                            padding: '0.5rem 0.65rem',
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--color-surface-muted)',
                            border: timeError
                              ? '1px solid var(--color-danger)'
                              : '1px solid var(--color-border)',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '0.5rem',
                            }}
                          >
                            <strong
                              style={{ minWidth: '72px', fontSize: '0.85rem' }}
                            >
                              {day}
                            </strong>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                flex: '1 1 220px',
                              }}
                            >
                              <TimePicker
                                id={`dosen-start-time-${day.toLowerCase()}`}
                                ariaLabel={`Jam mulai ${day}`}
                                value={dw.startTime}
                                minuteStep={5}
                                hasError={Boolean(timeError)}
                                onChange={(val) =>
                                  updateDayTime(day, 'startTime', val)
                                }
                              />
                              <span style={{ color: 'var(--color-ink-muted)' }}>
                                –
                              </span>
                              <TimePicker
                                id={`dosen-end-time-${day.toLowerCase()}`}
                                ariaLabel={`Jam selesai ${day}`}
                                value={dw.endTime}
                                minuteStep={5}
                                hasError={Boolean(timeError)}
                                onChange={(val) =>
                                  updateDayTime(day, 'endTime', val)
                                }
                              />
                            </div>
                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setDayPreset(day, '07:00', '12:00')
                                }
                              >
                                Pagi
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setDayPreset(day, '13:00', '18:00')
                                }
                              >
                                Siang
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setDayPreset(day, '07:00', '18:00')
                                }
                              >
                                Penuh
                              </Button>
                            </div>
                          </div>
                          {timeError ? (
                            <span className="ds-field__error" role="alert">
                              {timeError}
                            </span>
                          ) : null}
                        </div>
                      );
                    },
                  )}
                </div>
              )}
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <div
                className="ds-field__label"
                style={{ marginBottom: '0.35rem' }}
              >
                Daftar Mata Kuliah yang Diampu ({activeDosen.jumlahMk} MK •{' '}
                {activeDosen.totalSks} SKS)
              </div>
              {activeDosen.mataKuliah.length === 0 ? (
                <div
                  style={{
                    fontSize: 'var(--text-body-sm-size)',
                    color: 'var(--color-ink-muted)',
                  }}
                >
                  Belum mengampu mata kuliah pada semester ini.
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                  }}
                >
                  {activeDosen.mataKuliah.map((mk) => (
                    <Badge key={mk.id} tone="secondary">
                      {mk.prodi} {mk.semester}
                      {mk.kelas} • {mk.kode} ({mk.sks} SKS)
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <Button variant="outline" onClick={handleResetFlexible}>
                Reset ke Fleksibel
              </Button>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button variant="outline" onClick={() => setActiveDosen(null)}>
                  Batal
                </Button>
                <Button variant="primary" onClick={handleSaveModal}>
                  Selesai &amp; Simpan
                </Button>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
