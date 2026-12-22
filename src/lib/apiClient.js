import { isSupabaseConfigured, supabase } from './supabaseClient';

const SPRING_API_URL = (import.meta.env.VITE_SPRING_API_URL || '').trim().replace(/\/+$/, '');

export const isSpringBootConfigured = Boolean(SPRING_API_URL);

/**
 * Authenticated fetch wrapper for the Spring Boot backend.
 * Automatically attaches the current Supabase JWT as a Bearer token.
 */
export async function apiFetch(path, options = {}) {
  if (!SPRING_API_URL) {
    throw new Error('VITE_SPRING_API_URL is not configured.');
  }

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const url = `${SPRING_API_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  const contentType = response.headers.get('content-type') || '';
  return contentType.includes('application/json') ? response.json() : response.text();
}
