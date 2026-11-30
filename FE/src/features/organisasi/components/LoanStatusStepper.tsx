import clsx from 'clsx';
import { AlertTriangle, Check, Clock, XCircle } from 'lucide-react';
import type { RoomLoanItem } from '../api/organisasiApi';
import { getRoomLoanStepperSteps } from '../utils/roomLoanHelpers';

export function LoanStatusStepper({ loan }: { loan: RoomLoanItem }) {
  const steps = getRoomLoanStepperSteps(loan);

  return (
    <div
      className="org-stepper"
      role="list"
      aria-label="Tahapan status peminjaman ruangan"
    >
      {steps.map((step, index) => (
        <div
          key={step.key}
          role="listitem"
          className={clsx(
            'org-stepper__step',
            step.state !== 'upcoming' && `org-stepper__step--${step.state}`,
          )}
        >
          <span className="org-stepper__dot" aria-hidden="true">
            {step.state === 'done' ? (
              <Check size={14} strokeWidth={2.5} />
            ) : step.state === 'warning' ? (
              <AlertTriangle size={13} strokeWidth={2.3} />
            ) : step.state === 'danger' ? (
              <XCircle size={14} strokeWidth={2.3} />
            ) : step.state === 'active' ? (
              <Clock size={13} strokeWidth={2.3} />
            ) : (
              index + 1
            )}
          </span>
          <span className="org-stepper__label">{step.label}</span>
        </div>
      ))}
    </div>
  );
}
