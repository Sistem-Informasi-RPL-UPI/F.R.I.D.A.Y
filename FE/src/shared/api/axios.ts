import axios from 'axios';

const configuredApiOrigin =
  import.meta.env.VITE_API_ORIGIN ||
  (typeof window === 'undefined'
    ? 'http://localhost:8000'
    : window.location.origin);
const parsedApiOrigin = new URL(configuredApiOrigin);

if (
  !['http:', 'https:'].includes(parsedApiOrigin.protocol) ||
  parsedApiOrigin.pathname !== '/'
) {
  throw new Error(
    'VITE_API_ORIGIN must be a trusted HTTP(S) origin without a path.',
  );
}

export const API_ORIGIN = parsedApiOrigin.origin;

export const apiClient = axios.create({
  baseURL: API_ORIGIN,
  headers: { Accept: 'application/json' },
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  timeout: 15_000,
});
