import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '../config/env';
import { storage } from '../store/storage';
import type { ApiEnvelope } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }

  get isNetwork() {
    return this.status === 0;
  }

  /** First validation message for a field, for inline form errors. */
  field(name: string) {
    return this.errors?.[name]?.[0];
  }
}

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'Accept-Language': 'ar' },
});

http.interceptors.request.use(async (config) => {
  const token = await storage.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

function toApiError(err: unknown): ApiError {
  const e = err as AxiosError<ApiEnvelope<unknown>>;
  if (!e.response) {
    return new ApiError('لا يوجد اتصال بالإنترنت أو الخادم غير متاح', 0, 'network');
  }
  const body = e.response.data;
  return new ApiError(body?.message ?? 'حدث خطأ غير متوقع', e.response.status, body?.error_code, body?.errors);
}

/** Calls the API and unwraps the { success, message, data } envelope. */
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const res = await http.request<ApiEnvelope<T>>(config);
    return res.data.data;
  } catch (err) {
    const apiErr = toApiError(err);
    if (apiErr.status === 401 && config.url !== '/auth/login') onUnauthorized?.();
    throw apiErr;
  }
}

export const api = {
  get: <T>(url: string, params?: object) => request<T>({ method: 'GET', url, params }),
  post: <T>(url: string, data?: unknown) => request<T>({ method: 'POST', url, data }),
  put: <T>(url: string, data?: unknown) => request<T>({ method: 'PUT', url, data }),
  delete: <T>(url: string) => request<T>({ method: 'DELETE', url }),
};
