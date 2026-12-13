import clsx from 'clsx';
import { Check, ChevronRight, Home } from 'lucide-react';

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
  function renderStep(
    stepNum: PjRoomBreadcrumbStep,
    label: string,
    canNavigate: boolean,
    withHomeIcon = false,
  ) {
    const isActive = activeStep === stepNum;
    const isCompleted = activeStep > stepNum;
    const stepBadge = (
      <span
        className={clsx(
          'pj-crumb__num',
          isActive && 'pj-crumb__num--active',
          isCompleted && 'pj-crumb__num--done',
        )}
        aria-hidden="true"
      >
        {isCompleted ? (
          <Check size={11} strokeWidth={2.75} />
        ) : withHomeIcon ? (
          <Home size={11} strokeWidth={2.2} />
        ) : (
          stepNum
        )}
      </span>
    );

    if (isActive) {
      return (
        <span
          className="pj-crumb__item pj-crumb__item--active"
          aria-current="step"
        >
          {stepBadge}
          <span>{label}</span>
        </span>
      );
    }

    if (canNavigate && stepNum !== 4) {
      return (
        <button
          type="button"
          className="pj-crumb__item pj-crumb__btn"
          onClick={() => onNavigateStep(stepNum)}
        >
          {stepBadge}
          <span>{label}</span>
        </button>
      );
    }

    return (
      <span className="pj-crumb__item pj-crumb__item--upcoming">
        {stepBadge}
        <span>{label}</span>
      </span>
    );
  }

  const sep = (
    <ChevronRight
      size={14}
      strokeWidth={2}
      className="pj-crumb__sep"
      aria-hidden="true"
    />
  );

  return (
    <nav className="pj-crumb" aria-label="Tahapan pemilihan ruangan PJ">
      {renderStep(1, 'Pilih Gedung', activeStep > 1, true)}
      {sep}
      {renderStep(2, 'Lantai & Ruangan', canGoStep2)}
      {sep}
      {renderStep(3, 'Jadwal Ruangan', canGoStep3)}
      {sep}
      {renderStep(4, 'Ajukan Perubahan', false)}
    </nav>
  );
}
