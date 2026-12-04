import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// Short-lived access token and CSRF token kept strictly in JS memory (never localStorage)
let inMemoryAccessToken = null;
let inMemoryCsrfToken = null;
let refreshPromise = null;
let onSessionExpired = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setCsrfToken(token) {
  inMemoryCsrfToken = token || null;
}

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function getCsrfToken() {
  return readCookie('finpulse_csrf_token') || inMemoryCsrfToken;
}

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

/**
 * Single-flight refresh helper prevents concurrent or React StrictMode double
 * /api/auth/refresh calls from triggering false refresh-token reuse revocation.
 */
export async function refreshAuthSession() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      let csrf = getCsrfToken();
      if (!csrf) {
        const csrfRes = await axios.get(`${API_BASE_URL}/auth/csrf`, {
          withCredentials: true,
        });
        csrf = csrfRes.data?.data?.csrfToken;
        if (csrf) setCsrfToken(csrf);
      }
      const refreshRes = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          headers: csrf ? { 'X-CSRF-Token': csrf } : {},
        }
      );
      const data = refreshRes.data?.data;
      if (data?.csrfToken) setCsrfToken(data.csrfToken);
      if (data?.accessToken) setAccessToken(data.accessToken);
      return data;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  const method = (config.method || 'get').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf) {
      config.headers['X-CSRF-Token'] = csrf;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const csrfFromBody = response?.data?.data?.csrfToken;
    if (csrfFromBody) {
      setCsrfToken(csrfFromBody);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    const isAuthRefreshOrLogin =
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/register');

    if (status === 401 && !originalRequest._retry && !isAuthRefreshOrLogin) {
      originalRequest._retry = true;
      try {
        const data = await refreshAuthSession();
        if (data?.accessToken) {
          originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        setAccessToken(null);
        setCsrfToken(null);
        if (onSessionExpired) onSessionExpired();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error, fallback = 'Something went wrong') {
  return error?.response?.data?.message || error?.message || fallback;
}

export default api;
