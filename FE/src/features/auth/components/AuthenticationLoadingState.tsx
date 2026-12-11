import { Loader2 } from 'lucide-react';

export function AuthenticationLoadingState() {
  return (
    <main
      className="auth-loading"
      role="status"
      aria-live="polite"
      aria-label="Memuat"
    >
      <Loader2
        size={32}
        strokeWidth={2.25}
        className="auth-loading__spinner"
        aria-hidden="true"
      />
    </main>
  );
}
