const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

let accessTokenMemory: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setAccessToken(token: string | null) {
  accessTokenMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (!res.ok) {
        accessTokenMemory = null;
        return null;
      }
      const data = await res.json();
      accessTokenMemory = data.accessToken || null;
      return accessTokenMemory;
    } catch {
      accessTokenMemory = null;
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
}

export async function apiRequest<T = unknown>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, skipAuth = false, headers: customHeaders, ...rest } = options;

  const makeFetch = async (token: string | null) => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
      ...(customHeaders as Record<string, string> | undefined),
    };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (!skipAuth && token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return fetch(`${API_BASE}${endpoint}`, {
      ...rest,
      credentials: 'include',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  };

  let response = await makeFetch(accessTokenMemory);

  if (response.status === 401 && !skipAuth && !endpoint.startsWith('/api/auth/')) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await makeFetch(newToken);
    }
  }

  let payload: Record<string, unknown> = {};
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json();
  }

  if (!response.ok) {
    const message =
      typeof payload.message === 'string'
        ? payload.message
        : `Request failed with status ${response.status}`;
    throw new ApiError(response.status, message, payload.details);
  }

  return payload as T;
}
