import { Menu as BaseMenu } from '@base-ui/react/menu';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export const DropdownMenu = BaseMenu.Root;
export const DropdownMenuTrigger = BaseMenu.Trigger;
export const DropdownMenuGroup = BaseMenu.Group;

export type DropdownMenuContentProps = ComponentProps<typeof BaseMenu.Popup> & {
  side?: ComponentProps<typeof BaseMenu.Positioner>['side'];
  align?: ComponentProps<typeof BaseMenu.Positioner>['align'];
  sideOffset?: number;
};

export function DropdownMenuContent({
  className,
  children,
  side = 'bottom',
  align = 'start',
  sideOffset = 6,
  ...props
}: DropdownMenuContentProps) {
  return (
    <BaseMenu.Portal>
      <BaseMenu.Positioner
        side={side}
        align={align}
        sideOffset={sideOffset}
        className="z-50"
      >
        <BaseMenu.Popup
          data-slot="dropdown-menu-content"
          className={cn(
            'min-w-48 rounded-[var(--radius-md)] border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none transition-all duration-150 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0',
            className,
          )}
          {...props}
        >
          {children}
        </BaseMenu.Popup>
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  );
}

export type DropdownMenuItemProps = ComponentProps<typeof BaseMenu.Item> & {
  variant?: 'default' | 'destructive';
};

export function DropdownMenuItem({
  variant = 'default',
  className,
  ...props
}: DropdownMenuItemProps) {
  return (
    <BaseMenu.Item
      data-slot="dropdown-menu-item"
      className={cn(
        'flex w-full cursor-pointer select-none items-center gap-2 rounded-[var(--radius-sm)] px-3 py-2 text-[length:var(--text-body-sm-size)] font-medium text-ink-primary outline-none transition-colors data-[highlighted]:bg-primary-tint data-[highlighted]:text-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        variant === 'destructive' &&
          'text-danger data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger',
        className,
      )}
      {...props}
    />
  );
}

export type DropdownMenuLabelProps = ComponentProps<typeof BaseMenu.GroupLabel>;

export function DropdownMenuLabel({
  className,
  ...props
}: DropdownMenuLabelProps) {
  return (
    <BaseMenu.GroupLabel
      data-slot="dropdown-menu-label"
      className={cn(
        'px-3 py-1.5 text-[length:var(--text-caption-size)] font-bold uppercase tracking-wider text-ink-muted',
        className,
      )}
      {...props}
    />
  );
}

export type DropdownMenuSeparatorProps = ComponentProps<
  typeof BaseMenu.Separator
>;

export function DropdownMenuSeparator({
  className,
  ...props
}: DropdownMenuSeparatorProps) {
  return (
    <BaseMenu.Separator
      data-slot="dropdown-menu-separator"
      className={cn('my-1 h-px bg-border', className)}
      {...props}
    />
  );
}
