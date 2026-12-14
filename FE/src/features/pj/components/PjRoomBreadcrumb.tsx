import clsx from 'clsx';
import { Check, ChevronRight } from 'lucide-react';

export type PjRoomBreadcrumbStep = 1 | 2 | 3 | 4;

export interface PjRoomBreadcrumbProps {
  activeStep: PjRoomBreadcrumbStep;
  canGoStep2: boolean;
  canGoStep3: boolean;
  onNavigateStep: (step: 1 | 2 | 3) => void;
}

export function PjRoomBreadcrumb({
  activeStep,
  canGoStep2,
  canGoStep3,
  onNavigateStep,
}: PjRoomBreadcrumbProps) {
  const isStage1Active = activeStep === 1 || activeStep === 2;
  const isStage1Done = activeStep > 2;
  const isStage2Active = activeStep === 3;
  const isStage2Done = activeStep > 3;
  const isStage3Active = activeStep === 4;

  function renderNumber(num: number, isActive: boolean, isDone: boolean) {
    return (
      <span
        className={clsx(
          'pj-crumb__circle',
          isActive && 'pj-crumb__circle--active',
          isDone && 'pj-crumb__circle--done',
        )}
        aria-hidden="true"
      >
        {isDone ? <Check size={16} strokeWidth={2.5} /> : num}
      </span>
    );
  }

  return (
    <nav className="pj-crumb" aria-label="Tahapan pemilihan ruangan PJ">
      {/* Stage 1: Pilih Ruangan (Pilih Gedung > Lantai & Ruangan) */}
      <div
        className={clsx(
          'pj-crumb__stage',
          isStage1Active && 'pj-crumb__stage--active',
        )}
        data-completed={isStage1Done || undefined}
        aria-current={isStage1Active ? 'step' : undefined}
      >
        {renderNumber(1, isStage1Active, isStage1Done)}
        <div className="pj-crumb__stage-body">
          <span
            className={clsx(
              'pj-crumb__stage-title',
              isStage1Active && 'pj-crumb__stage-title--active',
            )}
          >
            Pilih Ruangan
          </span>
          <div className="pj-crumb__sub">
            {activeStep > 1 ? (
              <button
                type="button"
                className="pj-crumb__sub-btn"
                onClick={() => onNavigateStep(1)}
              >
                Pilih Gedung
              </button>
            ) : (
              <span className="pj-crumb__sub-label pj-crumb__sub-label--active">
                Pilih Gedung
              </span>
            )}
            <ChevronRight
              size={12}
              className="pj-crumb__sub-sep"
              aria-hidden="true"
            />
            {canGoStep2 && activeStep !== 2 ? (
              <button
                type="button"
                className="pj-crumb__sub-btn"
                onClick={() => onNavigateStep(2)}
              >
                Lantai &amp; Ruangan
              </button>
            ) : (
              <span
                className={clsx(
                  'pj-crumb__sub-label',
                  activeStep === 2 && 'pj-crumb__sub-label--active',
                )}
              >
                Lantai &amp; Ruangan
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Stage 2: Jadwal Ruangan */}
      {canGoStep3 && !isStage2Active ? (
        <button
          type="button"
          className="pj-crumb__stage pj-crumb__stage--btn"
          data-completed={isStage2Done || undefined}
          onClick={() => onNavigateStep(3)}
        >
          {renderNumber(2, false, isStage2Done)}
          <div className="pj-crumb__stage-body">
            <span className="pj-crumb__stage-title">Jadwal Ruangan</span>
            <span className="pj-crumb__desc">
              Lihat slot &amp; timeline ruangan
            </span>
          </div>
        </button>
      ) : (
        <div
          className={clsx(
            'pj-crumb__stage',
            isStage2Active && 'pj-crumb__stage--active',
            !isStage2Active && !isStage2Done && 'pj-crumb__stage--upcoming',
          )}
          data-completed={isStage2Done || undefined}
          aria-current={isStage2Active ? 'step' : undefined}
        >
          {renderNumber(2, isStage2Active, isStage2Done)}
          <div className="pj-crumb__stage-body">
            <span
              className={clsx(
                'pj-crumb__stage-title',
                isStage2Active && 'pj-crumb__stage-title--active',
              )}
            >
              Jadwal Ruangan
            </span>
            <span className="pj-crumb__desc">
              Lihat slot &amp; timeline ruangan
            </span>
          </div>
        </div>
      )}

      {/* Stage 3: Ajukan Perubahan */}
      <div
        className={clsx(
          'pj-crumb__stage',
          isStage3Active && 'pj-crumb__stage--active',
          !isStage3Active && 'pj-crumb__stage--upcoming',
        )}
        aria-current={isStage3Active ? 'step' : undefined}
      >
        {renderNumber(3, isStage3Active, false)}
        <div className="pj-crumb__stage-body">
          <span
            className={clsx(
              'pj-crumb__stage-title',
              isStage3Active && 'pj-crumb__stage-title--active',
            )}
          >
            Ajukan Perubahan
          </span>
          <span className="pj-crumb__desc">
            Atur waktu &amp; terapkan jadwal
          </span>
        </div>
      </div>
    </nav>
  );
}
