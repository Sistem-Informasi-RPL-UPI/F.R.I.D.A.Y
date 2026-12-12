import { Search, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { Input } from '@/shared/ui';

export interface SearchToolbarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  actions?: ReactNode;
  className?: string;
}

export function SearchToolbar({
  value,
  onChange,
  placeholder = 'Cari data...',
  ariaLabel = 'Pencarian',
  actions,
  className,
}: SearchToolbarProps) {
  return (
    <div
      data-slot="search-toolbar"
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="relative w-full sm:max-w-sm">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="pl-10 pr-9"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Hapus pencarian"
            className="absolute right-2.5 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted transition-colors hover:bg-primary-tint hover:text-primary focus-visible:outline-2 focus-visible:outline-ring cursor-pointer"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
