import { HelpCircle } from 'lucide-react';
import { useOnboardingTour } from './OnboardingContext';

export function OnboardingHintButton() {
  const tour = useOnboardingTour();

  if (!tour) {
    return null;
  }

  return (
    <button
      type="button"
      className="mhs-header__hint-btn"
      data-tour="header-hint"
      aria-label="Tampilkan panduan penggunaan aplikasi"
      title="Tampilkan Panduan (Show Hint)"
      onClick={() => tour.openTour()}
    >
      <HelpCircle size={16} strokeWidth={2} aria-hidden="true" />
      <span className="mhs-header__hint-label">Panduan</span>
    </button>
  );
}
