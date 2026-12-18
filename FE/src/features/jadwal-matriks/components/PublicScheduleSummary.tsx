import { ErrorState } from '@/shared/components';
import { Moon } from 'lucide-react';
import { Badge } from '../../../shared/ui';

export function PublicScheduleSummary({
  roomCount,
  courseCount,
  kbkScheduledCount,
  loadError,
  onRetry,
}: {
  roomCount: number;
  courseCount: number;
  kbkScheduledCount: number;
  loadError: string | null;
  onRetry: () => void;
}) {
  return (
    <>
      <section className="mx-card mx-header-card pub-peta-hero">
        <div className="mx-header-card__top">
          <div className="mx-header-card__info">
            <h1 className="mx-header-card__title">
              Peta Jadwal Perkuliahan &amp; Ruangan
            </h1>
            <p className="mx-header-card__desc">
              Pantau jadwal perkuliahan rutin, perpindahan ruang sementara,
              pengajuan menunggu ACC, dan acara Ormawa UPI Kampus Cibiru. Klik
              kartu jadwal untuk melihat detail lengkap.
            </p>
          </div>

          <div className="mx-header-card__primary-actions">
            <Badge tone="info">{roomCount} Ruangan</Badge>
            <Badge tone="primary">{courseCount} MK Terjadwal</Badge>
            {kbkScheduledCount > 0 ? (
              <button
                type="button"
                className="mx-chip-btn mx-chip-btn--kbk"
                onClick={() =>
                  document
                    .getElementById('pub-kbk-malam-section')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              >
                <Moon size={14} strokeWidth={2} aria-hidden="true" />
                <span>KBK Malam ({kbkScheduledCount})</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {loadError ? (
        <ErrorState
          title="Peta jadwal terbaru gagal dimuat"
          description={loadError}
          onRetry={onRetry}
        />
      ) : null}
    </>
  );
}
