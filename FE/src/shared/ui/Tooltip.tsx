import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export function TooltipProvider({
  delay = 200,
  ...props
}: ComponentProps<typeof BaseTooltip.Provider>) {
  return <BaseTooltip.Provider delay={delay} {...props} />;
}

export const Tooltip = BaseTooltip.Root;
export const TooltipTrigger = BaseTooltip.Trigger;

export type TooltipContentProps = ComponentProps<typeof BaseTooltip.Popup> & {
  side?: ComponentProps<typeof BaseTooltip.Positioner>['side'];
  align?: ComponentProps<typeof BaseTooltip.Positioner>['align'];
  sideOffset?: number;
};

export function TooltipContent({
  className,
  children,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  ...props
}: TooltipContentProps) {
  return (
    <BaseTooltip.Portal>
      <BaseTooltip.Positioner
        side={side}
        align={align}
        sideOffset={sideOffset}
        className="z-50"
      >
        <BaseTooltip.Popup
          data-slot="tooltip-content"
          className={cn(
            'max-w-xs rounded-[var(--radius-sm)] bg-ink-primary px-3 py-1.5 text-[length:var(--text-caption-size)] font-medium text-ink-inverse shadow-md outline-none transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
            className,
          )}
          {...props}
        >
          {children}
        </BaseTooltip.Popup>
      </BaseTooltip.Positioner>
    </BaseTooltip.Portal>
  );
}
