import { AlertTriangle, RotateCcw } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button, Heading, Text } from '@/shared/ui';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'Terjadi kesalahan saat memuat data',
  description = 'Silakan periksa koneksi atau coba beberapa saat lagi.',
  retryLabel = 'Coba Lagi',
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      data-slot="error-state"
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-danger/30 bg-danger-soft/50 px-6 py-8 text-center',
        className,
      )}
    >
      <div className="mb-3 inline-flex size-12 items-center justify-center rounded-[var(--radius-pill)] bg-danger-soft text-danger">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </div>
      <Heading as="h3" size="h6" className="m-0">
        {title}
      </Heading>
      {description ? (
        <Text size="sm" tone="secondary" className="mt-1.5 max-w-md">
          {description}
        </Text>
      ) : null}
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RotateCcw className="size-4" aria-hidden="true" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
