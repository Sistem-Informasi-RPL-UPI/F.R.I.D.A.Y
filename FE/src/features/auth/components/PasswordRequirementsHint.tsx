import { Check, Circle, X } from 'lucide-react';
import { evaluatePasswordRequirements } from '../data/passwordValidation';

export interface PasswordRequirementsHintProps {
  password: string;
  showValidationState: boolean;
}

export function PasswordRequirementsHint({
  password,
  showValidationState,
}: PasswordRequirementsHintProps) {
  const requirements = evaluatePasswordRequirements(password);

  return (
    <ul
      className="mt-1 flex flex-col gap-1 text-[length:var(--text-caption-size)]"
      aria-label="Syarat kata sandi"
    >
      {requirements.map(({ id, label, met }) => {
        const state = showValidationState
          ? met
            ? 'valid'
            : 'invalid'
          : 'idle';
        const colorClass =
          state === 'valid'
            ? 'font-medium text-success'
            : state === 'invalid'
              ? 'font-medium text-danger'
              : 'text-ink-muted';

        return (
          <li
            key={id}
            data-state={state}
            className={`flex items-center gap-1.5 ${colorClass}`}
          >
            {state === 'valid' ? (
              <Check size={14} className="shrink-0" aria-hidden="true" />
            ) : state === 'invalid' ? (
              <X size={14} className="shrink-0" aria-hidden="true" />
            ) : (
              <Circle size={13} className="shrink-0" aria-hidden="true" />
            )}
            <span>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
