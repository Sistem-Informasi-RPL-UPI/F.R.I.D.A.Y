import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { Badge, Button } from '@/shared/ui';

export interface FilterToolbarProps {
  children: ReactNode;
  activeCount?: number;
  onReset?: () => void;
  resetLabel?: string;
  className?: string;
}

export function FilterToolbar({
  children,
  activeCount,
  onReset,
  resetLabel = 'Reset Filter',
  className,
}: FilterToolbarProps) {
  return (
    <div
      data-slot="filter-toolbar"
      className={cn(
        'flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface-muted px-4 py-3',
        className,
      )}
    >
      <div className="inline-flex items-center gap-1.5 text-[length:var(--text-body-sm-size)] font-semibold text-ink-secondary">
        <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
        <span>Filter</span>
        {activeCount && activeCount > 0 ? (
          <Badge
            tone="primary"
            className="px-2 py-0.5 text-[length:var(--text-caption-size)]"
          >
            {activeCount}
          </Badge>
        ) : null}
      </div>

      <div className="flex flex-1 flex-wrap items-center gap-2.5">
        {children}
      </div>

      {onReset ? (
        <Button type="button" variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw className="size-3.5" aria-hidden="true" />
          {resetLabel}
        </Button>
      ) : null}
    </div>
  );
}
