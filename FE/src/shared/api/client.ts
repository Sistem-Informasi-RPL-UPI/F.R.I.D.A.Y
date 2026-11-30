import axios, { type AxiosRequestConfig } from 'axios';
import { API_ORIGIN, apiClient } from './axios';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors?: Record<string, string[]>;
  readonly retryAfter?: number;

  constructor(
    message: string,
    status: number,
    code = 'api_error',
    errors?: Record<string, string[]>,
    retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.retryAfter = retryAfter;
  }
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
      );
    }
    throw error;
  }
}

export function getApiOrigin(): string {
  return API_ORIGIN;
}
