import type { ReactNode } from 'react';
import { DataFallback } from '../error-state/DataFallback';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <DataFallback title={title} description={description} className={className}>
      {action}
    </DataFallback>
  );
}
