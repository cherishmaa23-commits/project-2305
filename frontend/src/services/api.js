import { APP_CONFIG } from '../configuration/config.js';

const TOKEN_KEY = 'aegis_grid_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${APP_CONFIG.apiBaseUrl}${path}`, {
      ...options,
      headers,
    });
  } catch (err) {
    throw new Error(
      `Unable to reach coordination backend (${err.message}). Verify the API server is running or check VITE_API_URL.`
    );
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    const msg = data?.error || data?.message || `Request failed with HTTP ${response.status}`;
    throw new Error(msg);
  }

  return data;
}
