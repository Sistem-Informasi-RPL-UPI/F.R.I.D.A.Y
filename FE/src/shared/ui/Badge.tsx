import { cva } from 'class-variance-authority';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export type BadgeTone =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'teal'
  | 'outline';

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'success'
  | 'warning'
  | 'info';

const badgeVariants = cva(
  'ds-badge inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] px-3 py-1 text-[length:var(--text-body-sm-size)] font-semibold leading-tight',
  {
    variants: {
      tone: {
        primary: 'ds-badge--primary bg-primary-soft text-primary',
        secondary: 'ds-badge--secondary bg-secondary-soft text-info',
        accent:
          'ds-badge--accent bg-[color-mix(in_srgb,var(--color-accent)_42%,var(--color-accent-soft))] text-warning border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)]',
        success: 'ds-badge--success bg-success-soft text-success',
        warning: 'ds-badge--accent bg-warning-soft text-warning',
        danger: 'ds-badge--danger bg-danger-soft text-danger',
        info: 'ds-badge--secondary bg-info-soft text-info',
        teal: 'ds-badge--teal bg-[var(--color-online-teal-soft)] text-[var(--color-online-teal)]',
        outline: 'border border-border-strong bg-surface text-ink-secondary',
      },
    },
    defaultVariants: {
      tone: 'primary',
    },
  },
);

const VARIANT_TO_TONE: Record<BadgeVariant, BadgeTone> = {
  default: 'primary',
  secondary: 'secondary',
  destructive: 'danger',
  outline: 'outline',
  success: 'success',
  warning: 'warning',
  info: 'info',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  variant?: BadgeVariant;
  children: ReactNode;
}

export function Badge({
  tone,
  variant,
  className,
  children,
  ...props
}: BadgeProps) {
  const resolvedTone = tone ?? (variant ? VARIANT_TO_TONE[variant] : 'primary');

  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ tone: resolvedTone }), className)}
      {...props}
    >
      {children}
    </span>
  );
}
