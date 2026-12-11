import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Skeleton, Text } from '@/shared/ui';

export interface LoadingStateProps {
  variant?: 'skeleton' | 'spinner';
  rows?: number;
  label?: string;
  className?: string;
}

export function LoadingState({
  variant = 'skeleton',
  rows = 3,
  label = 'Memuat data...',
  className,
}: LoadingStateProps) {
  if (variant === 'spinner') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-slot="loading-state"
        className={cn(
          'flex items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-border bg-surface p-8',
          className,
        )}
      >
        <Loader2
          className="size-5 animate-spin text-primary"
          aria-hidden="true"
        />
        <Text size="sm" tone="secondary" className="m-0 font-medium">
          {label}
        </Text>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      data-slot="loading-state"
      className={cn(
        'flex flex-col gap-3 rounded-[var(--radius-lg)] border border-border bg-surface p-6',
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <Skeleton className="h-5 w-1/3" />
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn('h-4', index === rows - 1 ? 'w-3/4' : 'w-full')}
        />
      ))}
    </div>
  );
}
