import type { LabelHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  children: ReactNode;
}

export function Label({
  required = false,
  className,
  children,
  ...props
}: LabelProps) {
  return (
    <label
      data-slot="label"
      className={cn(
        'text-[length:var(--text-body-sm-size)] font-semibold text-ink-primary select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className,
      )}
      {...props}
    >
      {children}
      {required ? (
        <>
          {' '}
          <span className="ds-field__required text-danger">*</span>
        </>
      ) : null}
    </label>
  );
}
