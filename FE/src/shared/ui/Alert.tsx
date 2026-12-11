import { cva } from 'class-variance-authority';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';
export type AlertVariant =
  'default' | 'info' | 'success' | 'warning' | 'destructive';

const alertVariants = cva(
  'ds-alert rounded-[var(--radius-md)] border border-border border-l-4 p-4 text-[length:var(--text-body-md-size)] text-ink-primary shadow-sm',
  {
    variants: {
      tone: {
        info: 'ds-alert--info border-l-info bg-info-soft',
        success: 'ds-alert--success border-l-success bg-success-soft',
        warning: 'ds-alert--warning border-l-warning bg-warning-soft',
        danger: 'ds-alert--danger border-l-danger bg-danger-soft',
      },
    },
    defaultVariants: {
      tone: 'info',
    },
  },
);

const VARIANT_TO_TONE: Record<AlertVariant, AlertTone> = {
  default: 'info',
  info: 'info',
  success: 'success',
  warning: 'warning',
  destructive: 'danger',
};

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  tone?: AlertTone;
  variant?: AlertVariant;
  children: ReactNode;
}

export function Alert({
  tone,
  variant,
  className,
  children,
  ...props
}: AlertProps) {
  const resolvedTone = tone ?? (variant ? VARIANT_TO_TONE[variant] : 'info');

  return (
    <div
      role="status"
      data-slot="alert"
      className={cn(alertVariants({ tone: resolvedTone }), className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function AlertTitle({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        'font-heading text-[length:var(--text-body-md-size)] font-bold text-ink-primary mb-1',
        className,
      )}
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'text-[length:var(--text-body-sm-size)] text-ink-secondary',
        className,
      )}
      {...props}
    />
  );
}
