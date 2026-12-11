import { Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { Heading, Text } from '@/shared/ui';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-border-strong bg-surface-muted px-6 py-10 text-center',
        className,
      )}
    >
      <div className="mb-3 inline-flex size-12 items-center justify-center rounded-[var(--radius-pill)] bg-primary-soft text-primary">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <Heading as="h3" size="h6" className="m-0">
        {title}
      </Heading>
      {description ? (
        <Text size="sm" tone="secondary" className="mt-1.5 max-w-md">
          {description}
        </Text>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
