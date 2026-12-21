import type { H3Event } from "h3";
import { createError } from "h3";
import { getServerSession } from "#auth";

interface BackendSessionShape {
  idToken?: string;
  accessToken?: string;
  user?: {
    id?: string;
    tipoUsuario?: string;
    role?: string;
    email?: string | null;
    name?: string | null;
  };
}

export interface BackendAuthContext {
  headers: Record<string, string>;
  userId: string;
  role: string;
  isAuthenticated: boolean;
}

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return "";
}

/**
 * Resolves backend auth headers exclusively from the server-side NextAuth
 * session. Client-supplied Authorization or x-user-* headers are never trusted,
 * because they could be forged to impersonate another user or role.
 */
export async function getBackendAuthContext(
  event: H3Event,
): Promise<BackendAuthContext> {
  const headers: Record<string, string> = {};
  if (!event) {
    return { headers, userId: "", role: "", isAuthenticated: false };
  }

  let session: BackendSessionShape | null = null;
  try {
    session = (await getServerSession(
      event,
    )) as unknown as BackendSessionShape | null;
  } catch {
    session = null;
  }

  const user = session?.user || {};
  const sessionToken = pickString(session?.idToken, session?.accessToken);
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }

  const userId = pickString(user.id);
  const role = pickString(user.tipoUsuario, user.role).toUpperCase();
  const email = pickString(user.email);
  const name = pickString(user.name);

  if (userId) headers["x-user-id"] = userId;
  if (role) headers["x-user-role"] = role;
  if (email) headers["x-user-email"] = email;
  if (name) headers["x-user-name"] = name;

  return {
    headers,
    userId,
    role,
    isAuthenticated: Boolean(sessionToken && userId),
  };
}

/**
 * Builds the auth headers forwarded from Nuxt server proxy routes to the
 * backend. The browser authenticates against same-origin routes with the
 * HttpOnly NextAuth session cookie, while the backend expects the Cognito
 * JWT in `Authorization: Bearer <token>`.
 */
export async function getBackendAuthHeaders(
  event: H3Event,
): Promise<Record<string, string>> {
  const { headers } = await getBackendAuthContext(event);
  return headers;
}

/**
 * Same as {@link getBackendAuthContext} but rejects unauthenticated requests
 * with a 401 before any backend mutation is attempted.
 */
export async function requireBackendAuthContext(
  event: H3Event,
): Promise<BackendAuthContext> {
  const ctx = await getBackendAuthContext(event);
  if (!ctx.isAuthenticated) {
    throw createError({
      statusCode: 401,
      statusMessage: "Sesión no válida o expirada.",
    });
  }
  return ctx;
}
