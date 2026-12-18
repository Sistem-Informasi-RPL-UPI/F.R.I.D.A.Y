import { Button } from '@/shared/ui';
import { DataFallback } from './DataFallback';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}

export function ErrorState({
  title = 'Data gagal dimuat',
  description = 'Periksa koneksi Anda atau coba lagi beberapa saat lagi.',
  retryLabel = 'Coba lagi',
  onRetry,
  isRetrying = false,
  className,
}: ErrorStateProps) {
  return (
    <DataFallback
      alert
      title={title}
      description={description}
      className={className}
    >
      {onRetry && (
        <Button
          variant="link"
          className="min-h-11 underline"
          onClick={onRetry}
          disabled={isRetrying}
          aria-busy={isRetrying || undefined}
        >
          {isRetrying ? 'Memuat ulang…' : retryLabel}
        </Button>
      )}
    </DataFallback>
  );
}
