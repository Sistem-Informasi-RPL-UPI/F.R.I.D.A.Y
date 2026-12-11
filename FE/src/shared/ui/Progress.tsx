import { Progress as BaseProgress } from '@base-ui/react/progress';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export interface ProgressProps extends Omit<
  ComponentProps<typeof BaseProgress.Root>,
  'value'
> {
  value: number | null;
  max?: number;
  label?: string;
  showValue?: boolean;
}

export function Progress({
  value,
  max = 100,
  label,
  showValue = false,
  className,
  ...props
}: ProgressProps) {
  return (
    <BaseProgress.Root
      value={value}
      max={max}
      data-slot="progress"
      className={cn('flex w-full flex-col gap-1.5', className)}
      {...props}
    >
      {(label || showValue) && (
        <div className="flex items-center justify-between gap-2 text-[length:var(--text-body-sm-size)]">
          {label ? (
            <BaseProgress.Label className="font-semibold text-ink-primary">
              {label}
            </BaseProgress.Label>
          ) : (
            <span />
          )}
          {showValue ? (
            <BaseProgress.Value className="font-mono font-semibold text-ink-secondary tabular-nums" />
          ) : null}
        </div>
      )}
      <BaseProgress.Track className="h-2.5 w-full overflow-hidden rounded-[var(--radius-pill)] bg-primary-soft">
        <BaseProgress.Indicator className="h-full rounded-[var(--radius-pill)] bg-primary transition-all duration-200" />
      </BaseProgress.Track>
    </BaseProgress.Root>
  );
}
