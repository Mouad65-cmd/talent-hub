export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'CANDIDATE' | 'RECRUITER' | 'MANAGER' | 'AGENCY' | 'TENANT_ADMIN' | 'SERVICE_ADMIN';
  tenant: {
    id: string;
    name: string;
    slug: string;
    type: string;
    plan: string;
  };
}

const TOKEN_KEY = 'talenthub_access_token';
const REFRESH_KEY = 'talenthub_refresh_token';
const USER_KEY = 'talenthub_user';

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    if (typeof window.localStorage?.getItem === 'function') {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getAccessToken(): string | null {
  return getSafeStorage()?.getItem(TOKEN_KEY) ?? null;
}

export function getRefreshToken(): string | null {
  return getSafeStorage()?.getItem(REFRESH_KEY) ?? null;
}

export function getStoredUser(): SessionUser | null {
  const raw = getSafeStorage()?.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function saveAuthSession(accessToken: string, refreshToken: string, user: SessionUser): void {
  const storage = getSafeStorage();
  if (!storage) return;
  storage.setItem(TOKEN_KEY, accessToken);
  storage.setItem(REFRESH_KEY, refreshToken);
  storage.setItem(USER_KEY, JSON.stringify(user));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('talenthub-auth-change'));
  }
}

export function clearAuthSession(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  storage.removeItem(TOKEN_KEY);
  storage.removeItem(REFRESH_KEY);
  storage.removeItem(USER_KEY);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('talenthub-auth-change'));
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        clearAuthSession();
        return null;
      }
      const data = (await res.json()) as { accessToken?: string };
      if (data.accessToken) {
        getSafeStorage()?.setItem(TOKEN_KEY, data.accessToken);
        return data.accessToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { clientTenantId?: string } = {},
): Promise<T> {
  const makeFetch = async (bearerToken: string | null) => {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (bearerToken) {
      headers['Authorization'] = `Bearer ${bearerToken}`;
    }
    if (options.clientTenantId) {
      headers['x-client-tenant-id'] = options.clientTenantId;
    }

    return fetch(`/api/v1${path}`, {
      ...options,
      headers,
    });
  };

  const token = getAccessToken();
  let res = await makeFetch(token);

  if (res.status === 401 && token && !path.startsWith('/auth/')) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      res = await makeFetch(newToken);
    }
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || errBody.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}
