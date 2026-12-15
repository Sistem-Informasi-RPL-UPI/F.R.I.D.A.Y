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
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        return (
          <div
            key={step.key}
            role="listitem"
            className={clsx(
              'org-stepper__step',
              step.state !== 'upcoming' && `org-stepper__step--${step.state}`,
            )}
          >
            <div className="org-stepper__track">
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
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={clsx(
                    'org-stepper__line',
                    step.state === 'done' && 'org-stepper__line--done',
                  )}
                />
              )}
            </div>
            <span className="org-stepper__label">{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}
