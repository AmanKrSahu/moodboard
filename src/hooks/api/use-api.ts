'use client';

import { useQuery, type QueryKey, type UseQueryOptions } from '@tanstack/react-query';

export interface ApiResponse<TData = unknown> {
  success: boolean;
  data?: TData;
  error?: string;
}

type QueryParams = Record<string, string | number | boolean | undefined | null>;

function buildApiUrl(baseUrl: string, params?: QueryParams): string {
  if (!params) return baseUrl;

  const url = new URL(
    baseUrl,
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
  );

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  return `${url.pathname}${url.search}`;
}

export async function apiClient<TData = unknown>(
  url: string,
  init?: RequestInit
): Promise<ApiResponse<TData>> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  const body: ApiResponse<TData> = await response.json().catch(() => ({
    success: false,
    error: 'Failed to parse server response',
  }));

  if (!response.ok || !body.success) {
    throw new Error(body.error || `Request failed with status ${response.status}`);
  }

  return body;
}

export function useApiQuery<TData = unknown, TError = Error>(
  queryKey: QueryKey,
  url: string,
  params?: QueryParams,
  options?: Omit<
    UseQueryOptions<ApiResponse<TData>, TError, ApiResponse<TData>>,
    'queryKey' | 'queryFn'
  >
) {
  const fullUrl = buildApiUrl(url, params);

  return useQuery<ApiResponse<TData>, TError>({
    queryKey: params ? [...queryKey, params] : queryKey,
    queryFn: () => apiClient<TData>(fullUrl, { method: 'GET' }),
    ...options,
  });
}
