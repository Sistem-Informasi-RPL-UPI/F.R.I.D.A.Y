import type { HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/utils';

export type SkeletonProps = HTMLAttributes<HTMLDivElement>;

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-[var(--radius-sm)] bg-primary-soft/60',
        className,
      )}
      {...props}
    />
  );
}
