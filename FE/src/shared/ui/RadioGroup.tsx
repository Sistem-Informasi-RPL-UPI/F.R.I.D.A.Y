import { Radio as BaseRadio } from '@base-ui/react/radio';
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export type RadioGroupProps = ComponentProps<typeof BaseRadioGroup>;

export function RadioGroup({ className, ...props }: RadioGroupProps) {
  return (
    <BaseRadioGroup
      data-slot="radio-group"
      className={cn('grid gap-3', className)}
      {...props}
    />
  );
}

export type RadioGroupItemProps = ComponentProps<typeof BaseRadio.Root>;

export function RadioGroupItem({ className, ...props }: RadioGroupItemProps) {
  return (
    <BaseRadio.Root
      data-slot="radio-group-item"
      className={cn(
        'inline-flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-pill)] border border-border-strong bg-surface text-primary shadow-xs transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 data-[checked]:border-primary disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <BaseRadio.Indicator className="flex items-center justify-center">
        <span className="size-2.5 rounded-[var(--radius-pill)] bg-primary" />
      </BaseRadio.Indicator>
    </BaseRadio.Root>
  );
}
