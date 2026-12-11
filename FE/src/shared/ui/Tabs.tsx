import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export type TabsProps = ComponentProps<typeof BaseTabs.Root>;

export function Tabs({ className, ...props }: TabsProps) {
  return (
    <BaseTabs.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-3', className)}
      {...props}
    />
  );
}

export type TabsListProps = ComponentProps<typeof BaseTabs.List>;

export function TabsList({ className, ...props }: TabsListProps) {
  return (
    <BaseTabs.List
      data-slot="tabs-list"
      className={cn(
        'inline-flex w-fit flex-wrap items-center gap-1 rounded-[var(--radius-md)] border border-border bg-surface-muted p-1',
        className,
      )}
      {...props}
    />
  );
}

export type TabsTriggerProps = ComponentProps<typeof BaseTabs.Tab>;

export function TabsTrigger({ className, ...props }: TabsTriggerProps) {
  return (
    <BaseTabs.Tab
      data-slot="tabs-trigger"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] px-3.5 py-2 text-[length:var(--text-body-sm-size)] font-semibold text-ink-secondary transition-all duration-150 cursor-pointer hover:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1 data-[active]:bg-surface data-[active]:text-primary data-[active]:shadow-xs disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export type TabsContentProps = ComponentProps<typeof BaseTabs.Panel>;

export function TabsContent({ className, ...props }: TabsContentProps) {
  return (
    <BaseTabs.Panel
      data-slot="tabs-content"
      className={cn('outline-none', className)}
      {...props}
    />
  );
}
