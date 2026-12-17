export function shouldSyncWithBackend(): boolean {
  // Only fire network requests to backend when VITE_API_ORIGIN is explicitly configured in environment,
  // and keep Vitest unit/component tests deterministic even when local .env sets VITE_API_ORIGIN.
  if (import.meta.env.MODE === 'test') {
    return false;
  }
  return Boolean(import.meta.env.VITE_API_ORIGIN);
}
