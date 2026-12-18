import { CloudOff, RefreshCw, ServerCrash } from 'lucide-react';
import { ApiError } from '../../../shared/api/client';
import { PageFallback } from '../../../shared/components';
import { Button } from '../../../shared/ui';

interface SessionErrorStateProps {
  error: unknown;
  embedded: boolean;
  onRetry: () => void;
  isFetching: boolean;
}

export function SessionErrorState({
  error,
  embedded,
  onRetry,
  isFetching,
}: SessionErrorStateProps) {
  const hasResponse = error instanceof ApiError && error.status > 0;

  return (
    <PageFallback
      embedded={embedded}
      icon={hasResponse ? ServerCrash : CloudOff}
      title={
        hasResponse ? 'Sesi belum dapat diperiksa' : 'Gagal terhubung ke server'
      }
      description={
        hasResponse
          ? 'SIPPP belum dapat memuat informasi akun Anda. Tunggu sebentar, lalu coba lagi.'
          : 'Periksa koneksi internet Anda, lalu coba lagi untuk melanjutkan ke SIPPP.'
      }
    >
      <Button onClick={onRetry} isLoading={isFetching}>
        {!isFetching && <RefreshCw size={18} aria-hidden="true" />}
        {isFetching ? 'Memeriksa sesi…' : 'Coba lagi'}
      </Button>
    </PageFallback>
  );
}
