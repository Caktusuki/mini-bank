"use client";

/**
 * VaultLite client API layer — rewired to call Azure Functions.
 *
 * The base URL comes from NEXT_PUBLIC_API_BASE_URL. When empty (local dev),
 * calls go to the same-origin Next.js API routes. When set (production on
 * Azure), calls go to the deployed Function App, e.g.
 *   https://<func-app>.azurewebsites.net/api
 *
 * Auth uses custom JWT bearer tokens (stored in localStorage) instead of the
 * previous HMAC-signed httpOnly cookies. Every authenticated request sends
 * `Authorization: Bearer <token>`.
 */

const RAW_API_BASE_URL =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_BASE_URL
    ? process.env.NEXT_PUBLIC_API_BASE_URL.replace(/\/+$/, "")
    : "";

const API_BASE_URL = RAW_API_BASE_URL.replace(/\/api$/, "");

const TOKEN_KEY = "vaultlite_jwt";

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

/* ---------- Token storage (client-side JWT) ---------- */

export function setAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

/* ---------- Authenticated fetch wrapper ---------- */

interface FetchOptions extends RequestInit {
  requireAuth?: boolean;
}

export async function apiFetch(
  path: string,
  options: FetchOptions = {}
): Promise<Response> {
  const { requireAuth = true, headers = {}, ...rest } = options;

  const finalHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(headers as Record<string, string>),
  };

  if (requireAuth) {
    const token = getAuthToken();
    if (token) {
      finalHeaders["Authorization"] = `Bearer ${token}`;
    }
  }

  const res = await fetch(apiUrl(path), {
    ...rest,
    headers: finalHeaders,
  });

  // 401 means token expired/invalid — clear it so the UI can redirect to login
  if (res.status === 401) {
    setAuthToken(null);
  }

  return res;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function apiJson<T = any>(
  path: string,
  options: FetchOptions = {}
): Promise<T> {
  const res = await apiFetch(path, options);
  if (!res.ok) {
    let message = "Request failed";
    try {
      const body = await res.json();
      message = body.error || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (res.status === 204) return null as unknown as T;
  return res.json();
}

export async function apiFormData(
  path: string,
  formData: FormData,
  options: FetchOptions = {}
): Promise<Response> {
  const { requireAuth = true, headers = {}, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };
  if (requireAuth) {
    const token = getAuthToken();
    if (token) {
      finalHeaders["Authorization"] = `Bearer ${token}`;
    }
  }
  // Note: do NOT set Content-Type for FormData — browser sets boundary
  return fetch(apiUrl(path), {
    ...rest,
    headers: finalHeaders,
    body: formData,
  });
}
