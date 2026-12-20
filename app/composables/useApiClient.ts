import type { FetchOptions } from "ofetch";
import { useRuntimeConfig, useAuth } from "#imports";

/**
 * Options accepted by {@link apiFetch}. It mirrors ofetch's FetchOptions but
 * narrows `headers` to a plain string dictionary so callers and the auth
 * header merger share a single, predictable shape.
 */
export type ApiFetchOptions = Omit<FetchOptions, "headers"> & {
  headers?: Record<string, string>;
};

type ApiRequestBody = FetchOptions["body"];

export interface ApiClient {
  get: <T = unknown>(endpoint: string, options?: ApiFetchOptions) => Promise<T>;
  post: <T = unknown>(
    endpoint: string,
    body?: ApiRequestBody,
    options?: ApiFetchOptions,
  ) => Promise<T>;
  put: <T = unknown>(
    endpoint: string,
    body?: ApiRequestBody,
    options?: ApiFetchOptions,
  ) => Promise<T>;
  patch: <T = unknown>(
    endpoint: string,
    body?: ApiRequestBody,
    options?: ApiFetchOptions,
  ) => Promise<T>;
  delete: <T = unknown>(
    endpoint: string,
    options?: ApiFetchOptions,
  ) => Promise<T>;
}

interface AuthSessionShape {
  idToken?: string;
  accessToken?: string;
  token?: string;
  userId?: string;
  id?: string;
  tipoUsuario?: string;
  role?: string;
  email?: string;
  user?: AuthSessionUserShape;
}

interface AuthSessionUserShape {
  id?: string;
  uuid?: string;
  sub?: string;
  tipoUsuario?: string;
  role?: string;
  email?: string;
  idToken?: string;
  accessToken?: string;
  token?: string;
}

let cachedAuthSession: unknown = null;

/**
 * Keeps the latest authenticated session available outside Vue/Nuxt setup
 * context (event handlers, Pinia actions, async callbacks). Without this
 * snapshot `useAuth()` can throw when called from an event callback and
 * requests would silently go out without the Bearer token.
 */
export function setAuthSessionSnapshot(session: unknown): void {
  cachedAuthSession = session ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }
  return "";
}

/**
 * Extracts authentication and identity headers from the active Nuxt session.
 * Standardizes Authorization Bearer tokens, x-user-id, x-user-role, and x-user-email.
 */
export function getAuthHeaders(
  customHeaders?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {};

  let rawSession: unknown = null;
  try {
    const auth = useAuth();
    const authRecord = isRecord(auth) ? auth : null;
    const data = authRecord?.data;
    rawSession = isRecord(data) ? data.value : null;
  } catch {
    // Graceful fallback when useAuth is not available (e.g. static tests or SSR edge cases)
  }

  if (!isRecord(rawSession)) {
    rawSession = cachedAuthSession;
  }
  const session = (isRecord(rawSession) ? rawSession : {}) as AuthSessionShape;
  const user = (
    isRecord(session.user) ? session.user : {}
  ) as AuthSessionUserShape;

  const token = pickString(
    session.idToken,
    session.accessToken,
    session.token,
    user.idToken,
    user.accessToken,
    user.token,
  );
  const userId = pickString(
    user.id,
    user.uuid,
    user.sub,
    session.userId,
    session.id,
  );
  const role = pickString(
    user.tipoUsuario,
    user.role,
    session.tipoUsuario,
    session.role,
  );
  const email = pickString(user.email, session.email);

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (userId) {
    headers["x-user-id"] = userId;
  }
  if (role) {
    headers["x-user-role"] = role;
  }
  if (email) {
    headers["x-user-email"] = email;
  }

  if (customHeaders) {
    Object.assign(headers, customHeaders);
  }

  return headers;
}

function resolveConfiguredApiBase(): string {
  let config: unknown = null;
  try {
    config = useRuntimeConfig();
  } catch {
    config = null;
  }
  const publicConfig = isRecord(config) ? config.public : undefined;
  if (!isRecord(publicConfig)) {
    return "";
  }
  return pickString(publicConfig.apiUrl, publicConfig.apiBase);
}

/**
 * Resolves a target endpoint to a full API URL.
 * Preserves absolute URLs and internal Nitro routes (/api/...).
 * Prepends runtimeConfig.public.apiUrl (or apiBase) for external backend paths
 * (/profile, /jobs, etc.). Throws if no API base URL is configured.
 */
export function resolveApiUrl(endpoint: string): string {
  if (!endpoint) {
    return "";
  }

  // Absolute URLs (http:// or https://)
  if (/^https?:\/\//i.test(endpoint)) {
    return endpoint;
  }

  // Internal Nitro server routes
  if (endpoint.startsWith("/api/") || endpoint.startsWith("/_nuxt/")) {
    return endpoint;
  }

  const baseUrl = resolveConfiguredApiBase();
  if (!baseUrl) {
    throw new Error(
      "API base URL no configurada. Define NUXT_PUBLIC_API_URL o runtimeConfig.public.apiUrl.",
    );
  }

  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

  return `${cleanBase}${cleanPath}`;
}

/**
 * Centralized API Fetch client.
 * Automatically injects authorization tokens and headers on every request.
 */
export async function apiFetch<T = unknown>(
  endpoint: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const url = resolveApiUrl(endpoint);
  const authHeaders = getAuthHeaders();

  const mergedHeaders: Record<string, string> = {
    ...authHeaders,
    ...(options.headers || {}),
  };

  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  if (
    !isFormData &&
    options.body &&
    !mergedHeaders["Content-Type"] &&
    !mergedHeaders["content-type"]
  ) {
    mergedHeaders["Content-Type"] = "application/json";
  }

  const request = $fetch as unknown as <R>(
    request: string,
    fetchOptions?: Record<string, unknown>,
  ) => Promise<R>;

  return request<T>(url, {
    ...options,
    headers: mergedHeaders,
  });
}

/**
 * Convenience methods for common HTTP verbs with automatic auth.
 */
export const apiClient: ApiClient = {
  get: <T = unknown>(endpoint: string, options?: ApiFetchOptions) =>
    apiFetch<T>(endpoint, { ...options, method: "GET" }),

  post: <T = unknown>(
    endpoint: string,
    body?: ApiRequestBody,
    options?: ApiFetchOptions,
  ) => apiFetch<T>(endpoint, { ...options, method: "POST", body }),

  put: <T = unknown>(
    endpoint: string,
    body?: ApiRequestBody,
    options?: ApiFetchOptions,
  ) => apiFetch<T>(endpoint, { ...options, method: "PUT", body }),

  patch: <T = unknown>(
    endpoint: string,
    body?: ApiRequestBody,
    options?: ApiFetchOptions,
  ) => apiFetch<T>(endpoint, { ...options, method: "PATCH", body }),

  delete: <T = unknown>(endpoint: string, options?: ApiFetchOptions) =>
    apiFetch<T>(endpoint, { ...options, method: "DELETE" }),
};

/**
 * Composable wrapper exposing the centralized API client.
 */
export function useApiClient() {
  const apiUrl = resolveConfiguredApiBase();

  return {
    apiFetch,
    apiClient,
    getAuthHeaders,
    resolveApiUrl,
    apiUrl,
  };
}
