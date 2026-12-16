import { cva } from 'class-variance-authority';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';
export type AlertVariant =
  'default' | 'info' | 'success' | 'warning' | 'destructive';

type AlertStyleKey = 'default' | AlertTone;

export const alertVariants = cva(
  'relative w-full rounded-[var(--radius-md)] border px-4 py-3 text-[length:var(--text-body-sm-size)] leading-[var(--text-body-sm-lh)] shadow-xs has-[>svg]:grid has-[>svg]:grid-cols-[1rem_1fr] has-[>svg]:gap-x-3 has-[>svg]:gap-y-1 has-[>svg]:items-start [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:shrink-0 [&>svg]:text-current has-[>svg]:[&>*:not(svg)]:col-start-2',
  {
    variants: {
      tone: {
        default:
          'border-border bg-card text-card-foreground [&_[data-slot=alert-description]]:text-ink-secondary',
        info: 'border-info/25 bg-info-soft/80 text-ink-primary [&>svg]:text-info [&_[data-slot=alert-title]]:text-info',
        success:
          'border-success/25 bg-success-soft/80 text-ink-primary [&>svg]:text-success [&_[data-slot=alert-title]]:text-success',
        warning:
          'border-warning/30 bg-warning-soft/80 text-ink-primary [&>svg]:text-warning [&_[data-slot=alert-title]]:text-warning',
        danger:
          'border-danger/25 bg-danger-soft/80 text-danger [&>svg]:text-danger [&_[data-slot=alert-title]]:text-danger [&_[data-slot=alert-description]]:text-danger/90',
      },
    },
    defaultVariants: {
      tone: 'info',
    },
  },
);

const VARIANT_TO_STYLE: Record<AlertVariant, AlertStyleKey> = {
  default: 'default',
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
  role,
  className,
  children,
  ...props
}: AlertProps) {
  const resolvedStyle: AlertStyleKey =
    tone ?? (variant ? VARIANT_TO_STYLE[variant] : 'info');

  return (
    <div
      role={role ?? (resolvedStyle === 'danger' ? 'alert' : 'status')}
      data-slot="alert"
      className={cn(alertVariants({ tone: resolvedStyle }), className)}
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
        'font-heading text-[length:var(--text-body-sm-size)] leading-snug font-semibold tracking-[-0.01em] text-ink-primary mb-0.5 flex items-center gap-1.5',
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
        'text-[length:var(--text-body-sm-size)] leading-[var(--text-body-sm-lh)] text-ink-secondary [&_p]:leading-relaxed',
        className,
      )}
      {...props}
    />
  );
}
