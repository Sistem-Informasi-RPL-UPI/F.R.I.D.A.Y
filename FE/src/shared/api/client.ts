import axios, { type AxiosRequestConfig } from 'axios';
import { API_ORIGIN, apiClient } from './axios';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors?: Record<string, string[]>;
  readonly retryAfter?: number;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code = 'api_error',
    errors?: Record<string, string[]>,
    retryAfterOrDetails?: number | Record<string, unknown>,
    detailsOrRetryAfter?: Record<string, unknown> | number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
    if (typeof retryAfterOrDetails === 'number') {
      this.retryAfter = retryAfterOrDetails;
      this.details =
        typeof detailsOrRetryAfter === 'object'
          ? detailsOrRetryAfter
          : undefined;
    } else {
      this.details = retryAfterOrDetails;
      this.retryAfter =
        typeof detailsOrRetryAfter === 'number'
          ? detailsOrRetryAfter
          : undefined;
    }
  }
}

function getXsrfToken(): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const match = /(?:^|;\s*)XSRF-TOKEN=([^;]+)/.exec(document.cookie);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function ensureCsrfCookie(): Promise<void> {
  await apiClient.get('/sanctum/csrf-cookie');
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const data = options.body
    ? options.body instanceof FormData
      ? options.body
      : JSON.parse(options.body as string)
    : undefined;
  const headerEntries = new Headers(options.headers);
  const config: AxiosRequestConfig = {
    url: path,
    method: options.method ?? 'GET',
    data,
    headers: Object.fromEntries(headerEntries.entries()),
    signal: options.signal ?? undefined,
  };

  try {
    const response = await apiClient.request<T>(config);

    return response.status === 204 ? (undefined as T) : response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const payload = error.response?.data;
      const body =
        typeof payload === 'object' && payload !== null
          ? (payload as {
              message?: string;
              code?: string;
              errors?: Record<string, string[]>;
              details?: Record<string, unknown>;
            })
          : {};
      const retryHeader = error.response?.headers?.['retry-after'];
      const parsedRetryAfter =
        typeof retryHeader === 'string' && /^\d+$/.test(retryHeader.trim())
          ? Number.parseInt(retryHeader.trim(), 10)
          : undefined;
      throw new ApiError(
        body.message ?? 'Tidak dapat terhubung ke layanan.',
        error.response?.status ?? 0,
        body.code ?? 'service_unavailable',
        body.errors,
        parsedRetryAfter,
        body.details,
      );
    }
    throw error;
  }
}

export async function apiDownloadBlob(path: string): Promise<{
  blob: Blob;
  filename: string;
  contentType: string;
}> {
  const headers = new Headers();
  headers.set(
    'Accept',
    'application/pdf,image/jpeg,image/png,application/json',
  );

  const xsrf = getXsrfToken();
  if (xsrf) {
    headers.set('X-XSRF-TOKEN', xsrf);
  }

  const response = await fetch(`${API_ORIGIN}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers,
  });

  if (!response.ok) {
    const contentType = response.headers.get('content-type') ?? '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json() : await response.text();
    const err =
      isJson && typeof payload === 'object' && payload !== null
        ? (payload as {
            message?: string;
            code?: string;
            errors?: Record<string, string[]>;
            details?: Record<string, unknown>;
          })
        : {};
    throw new ApiError(
      err.message ?? `Gagal mengunduh dokumen (${response.status})`,
      response.status,
      err.code ?? 'HTTP_ERROR',
      err.errors,
      err.details,
    );
  }

  const contentType =
    response.headers.get('content-type') ?? 'application/octet-stream';
  const disposition = response.headers.get('content-disposition') ?? '';
  const filenameMatch = /filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i.exec(
    disposition,
  );
  const filename = filenameMatch
    ? decodeURIComponent(filenameMatch[1])
    : 'dokumen';
  const blob = await response.blob();

  return { blob, filename, contentType };
}

export function getApiOrigin(): string {
  return API_ORIGIN;
}

export function shouldUseBackendApi(): boolean {
  // An omitted origin means same-origin, including behind a reverse proxy.
  return (
    import.meta.env.PROD ||
    import.meta.env.MODE !== 'test' ||
    Boolean(import.meta.env.VITE_API_ORIGIN)
  );
}
