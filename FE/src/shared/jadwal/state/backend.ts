export function shouldSyncWithBackend(): boolean {
  // Production can use the same-origin API proxy. Local development can run offline.
  if (import.meta.env.MODE === 'test') {
    return false;
  }
  return import.meta.env.PROD || Boolean(import.meta.env.VITE_API_ORIGIN);
}
