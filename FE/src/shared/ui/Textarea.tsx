import type { TextareaHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/utils';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export function Textarea({
  hasError = false,
  className,
  rows = 3,
  ...props
}: TextareaProps) {
  return (
    <textarea
      rows={rows}
      data-slot="textarea"
      aria-invalid={hasError || props['aria-invalid'] || undefined}
      className={cn(
        'ds-input min-h-24 w-full rounded-[var(--radius-sm)] border border-input bg-surface px-4 py-3 font-sans text-[length:var(--text-body-md-size)] text-ink-primary placeholder:text-ink-muted transition-colors duration-150 focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary-soft read-only:bg-surface-muted read-only:text-ink-secondary read-only:cursor-default disabled:bg-surface-muted disabled:text-ink-muted disabled:opacity-70 disabled:cursor-not-allowed',
        hasError &&
          'ds-input--error border-danger focus:border-danger focus:ring-danger-soft',
        className,
      )}
      {...props}
    />
  );
}
