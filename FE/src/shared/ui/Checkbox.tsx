import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { Check, Minus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export type CheckboxProps = ComponentProps<typeof BaseCheckbox.Root>;

export function Checkbox({
  className,
  indeterminate,
  ...props
}: CheckboxProps) {
  return (
    <BaseCheckbox.Root
      data-slot="checkbox"
      indeterminate={indeterminate}
      className={cn(
        'peer inline-flex size-5 shrink-0 items-center justify-center rounded-[6px] border border-border-strong bg-surface text-ink-inverse shadow-xs transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 data-[checked]:border-primary data-[checked]:bg-primary data-[indeterminate]:border-primary data-[indeterminate]:bg-primary disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <BaseCheckbox.Indicator className="flex items-center justify-center text-current">
        {indeterminate ? (
          <Minus className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
        )}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}
