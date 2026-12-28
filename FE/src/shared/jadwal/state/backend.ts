export function shouldSyncWithBackend(): boolean {
  return import.meta.env.PROD || import.meta.env.MODE !== 'test';
}
