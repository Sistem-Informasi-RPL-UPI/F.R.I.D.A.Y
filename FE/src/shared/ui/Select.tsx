import { Select as BaseSelect } from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export const Select = BaseSelect.Root;
export const SelectGroup = BaseSelect.Group;

export type SelectTriggerProps = ComponentProps<typeof BaseSelect.Trigger>;

export function SelectTrigger({
  className,
  children,
  ...props
}: SelectTriggerProps) {
  return (
    <BaseSelect.Trigger
      data-slot="select-trigger"
      className={cn(
        'group flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-input bg-surface px-4 py-2.5 text-left font-sans text-[length:var(--text-body-md-size)] text-ink-primary transition-colors duration-150 cursor-pointer hover:border-primary hover:bg-primary-tint/40 focus-visible:outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary-soft data-[popup-open]:border-primary data-[popup-open]:ring-3 data-[popup-open]:ring-primary-soft disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted disabled:opacity-70',
        className,
      )}
      {...props}
    >
      {children}
      <BaseSelect.Icon className="shrink-0 text-ink-muted transition-transform duration-150 group-hover:text-primary group-data-[popup-open]:rotate-180 group-data-[popup-open]:text-primary">
        <ChevronDown className="size-4" aria-hidden="true" />
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  );
}

export type SelectValueProps = ComponentProps<typeof BaseSelect.Value>;

export function SelectValue({ className, ...props }: SelectValueProps) {
  return (
    <BaseSelect.Value
      data-slot="select-value"
      className={cn('truncate data-[placeholder]:text-ink-muted', className)}
      {...props}
    />
  );
}

export type SelectContentProps = ComponentProps<typeof BaseSelect.Popup> & {
  sideOffset?: number;
};

export function SelectContent({
  className,
  children,
  sideOffset = 6,
  ...props
}: SelectContentProps) {
  return (
    <BaseSelect.Portal>
      <BaseSelect.Positioner sideOffset={sideOffset} className="z-[70]">
        <BaseSelect.Popup
          data-slot="select-content"
          className={cn(
            'min-w-[var(--anchor-width)] max-h-72 overflow-y-auto rounded-[var(--radius-md)] border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none',
            className,
          )}
          {...props}
        >
          <BaseSelect.List className="flex flex-col gap-0.5">
            {children}
          </BaseSelect.List>
        </BaseSelect.Popup>
      </BaseSelect.Positioner>
    </BaseSelect.Portal>
  );
}

export type SelectItemProps = ComponentProps<typeof BaseSelect.Item>;

export function SelectItem({ className, children, ...props }: SelectItemProps) {
  return (
    <BaseSelect.Item
      data-slot="select-item"
      className={cn(
        'relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-[var(--radius-sm)] px-3 py-2 text-[length:var(--text-body-sm-size)] text-ink-primary outline-none transition-colors data-[highlighted]:bg-primary-tint data-[highlighted]:text-primary data-[selected]:bg-primary-soft data-[selected]:font-semibold data-[selected]:text-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <BaseSelect.ItemText>{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator className="inline-flex items-center text-primary">
        <Check className="size-4" aria-hidden="true" />
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
}

export type SelectLabelProps = ComponentProps<typeof BaseSelect.GroupLabel>;

export function SelectLabel({ className, ...props }: SelectLabelProps) {
  return (
    <BaseSelect.GroupLabel
      data-slot="select-label"
      className={cn(
        'px-3 py-1.5 text-[length:var(--text-caption-size)] font-bold uppercase tracking-wider text-ink-muted',
        className,
      )}
      {...props}
    />
  );
}

export type SelectSeparatorProps = ComponentProps<typeof BaseSelect.Separator>;

export function SelectSeparator({ className, ...props }: SelectSeparatorProps) {
  return (
    <BaseSelect.Separator
      data-slot="select-separator"
      className={cn('my-1 h-px bg-border', className)}
      {...props}
    />
  );
}
