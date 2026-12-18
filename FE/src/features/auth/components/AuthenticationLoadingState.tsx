import { Loader2, WifiOff } from 'lucide-react';
import { PageFallback } from '../../../shared/components';

export function AuthenticationLoadingState({
  paused,
  embedded,
}: {
  paused: boolean;
  embedded: boolean;
}) {
  if (paused) {
    return (
      <PageFallback
        embedded={embedded}
        icon={WifiOff}
        title="Tidak ada koneksi internet"
        description="SIPPP akan melanjutkan pemeriksaan sesi secara otomatis saat Anda kembali terhubung."
      />
    );
  }

  const Container = embedded ? 'section' : 'main';
  return (
    <Container className="page-fallback">
      <div
        role="status"
        className="flex flex-col items-center gap-3 text-ink-secondary"
      >
        <Loader2
          size={32}
          className="text-primary motion-safe:animate-spin"
          aria-hidden="true"
        />
        Memeriksa sesi Anda…
      </div>
    </Container>
  );
}
