import { ChevronRight, Home } from 'lucide-react';

export type OrgRoomBreadcrumbStep = 1 | 2 | 3 | 4;

export interface OrgRoomBreadcrumbProps {
  activeStep: OrgRoomBreadcrumbStep;
  canGoStep2: boolean;
  canGoStep3: boolean;
  onNavigateStep: (step: 1 | 2 | 3) => void;
}

export function OrgRoomBreadcrumb({
  activeStep,
  canGoStep2,
  canGoStep3,
  onNavigateStep,
}: OrgRoomBreadcrumbProps) {
  function renderStep(
    stepNum: OrgRoomBreadcrumbStep,
    label: string,
    canNavigate: boolean,
    withHomeIcon = false,
  ) {
    const isActive = activeStep === stepNum;
    const icon = withHomeIcon ? (
      <Home size={14} strokeWidth={2} aria-hidden="true" />
    ) : null;

    if (isActive) {
      return (
        <span
          className="org-crumb__item org-crumb__item--active"
          aria-current="step"
        >
          {icon}
          <span>{label}</span>
        </span>
      );
    }

    if (canNavigate && stepNum !== 4) {
      return (
        <button
          type="button"
          className="org-crumb__item org-crumb__btn"
          onClick={() => onNavigateStep(stepNum)}
        >
          {icon}
          <span>{label}</span>
        </button>
      );
    }

    return (
      <span className="org-crumb__item">
        {icon}
        <span>{label}</span>
      </span>
    );
  }

  const sep = (
    <ChevronRight
      size={14}
      strokeWidth={2}
      className="org-crumb__sep"
      aria-hidden="true"
    />
  );

  return (
    <nav className="org-crumb" aria-label="Tahapan pemilihan ruangan organisasi">
      {renderStep(1, 'Pilih Gedung', activeStep > 1, true)}
      {sep}
      {renderStep(2, 'Lantai & Ruangan', canGoStep2)}
      {sep}
      {renderStep(3, 'Jadwal Ruangan', canGoStep3)}
      {sep}
      {renderStep(4, 'Ajukan Peminjaman', false)}
    </nav>
  );
}
