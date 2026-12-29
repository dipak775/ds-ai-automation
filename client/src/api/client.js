export const ADMIN_TOKEN_KEY = 'ds_admin_token';
export const ADMIN_USER_KEY = 'ds_admin_user';
export const ADMIN_AUTH_EVENT = 'ds-admin-auth-change';
export const API_URL = String(import.meta.env?.VITE_API_URL || '/api').replace(/\/+$/, '');

export function getToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setSession(session) {
  const safeUser = {
    id: session.user?.id,
    name: session.user?.name || '',
    email: session.user?.email || '',
    role: session.user?.role || ''
  };
  localStorage.setItem(ADMIN_TOKEN_KEY, session.token);
  localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(safeUser));
  notifyAuthChange();
}

export function clearSession() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
  // Remove keys used by older releases so stale sessions cannot survive an upgrade.
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  notifyAuthChange();
}

export function getUser() {
  const user = localStorage.getItem(ADMIN_USER_KEY);
  if (!user) return null;
  try {
    return JSON.parse(user);
  } catch {
    clearSession();
    return null;
  }
}

export async function api(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const body = await response.json().catch(() => null);
  const data = body || {};

  if (response.status === 401 && options.auth !== false) {
    clearSession();
    throw new ApiError(data.message || 'Your session has expired. Please sign in again.', 401, data);
  }

  if (!response.ok) {
    throw new ApiError(data.message || 'Request failed', response.status, data);
  }

  // A wrong API address can answer 200 with a web page. That is a failure, not a success.
  if (!body || typeof body !== 'object') {
    throw new ApiError('The server did not send a valid reply. Check VITE_API_URL.', response.status);
  }

  return data;
}

export function subscribeToAuthChange(callback) {
  window.addEventListener(ADMIN_AUTH_EVENT, callback);
  return () => window.removeEventListener(ADMIN_AUTH_EVENT, callback);
}

function notifyAuthChange() {
  window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
}

export class ApiError extends Error {
  constructor(message, status, data = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}
