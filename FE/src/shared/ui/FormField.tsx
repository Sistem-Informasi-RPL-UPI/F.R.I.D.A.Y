import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { Input, type InputProps } from './Input';
import { Label } from './Label';

export { Input, type InputProps };

export interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  error,
  hint,
  required,
  className,
  children,
}: FormFieldProps) {
  const hasRequiredMarker = required || label.endsWith(' *');
  const labelText = label.endsWith(' *') ? label.slice(0, -2) : label;

  return (
    <div
      data-slot="form-field"
      className={cn('ds-field flex flex-col gap-2', className)}
    >
      <Label
        className="ds-field__label"
        htmlFor={id}
        required={hasRequiredMarker}
      >
        {labelText}
      </Label>
      {children}
      {hint && !error ? (
        <span className="text-[length:var(--text-caption-size)] text-ink-muted">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span
          className="ds-field__error text-[length:var(--text-body-sm-size)] text-danger"
          role="alert"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}
