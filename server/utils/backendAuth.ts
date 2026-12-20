import type { H3Event } from "h3";
import { getHeader } from "h3";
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

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return "";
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
  const headers: Record<string, string> = {};
  if (!event) return headers;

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
  const incomingAuth = pickString(getHeader(event, "authorization"));
  const bearer = sessionToken ? `Bearer ${sessionToken}` : incomingAuth;

  if (bearer) {
    headers.Authorization = bearer;
  }

  const userId = pickString(
    user.id,
    getHeader(event, "x-user-id"),
    getHeader(event, "user-id"),
  );
  const role = pickString(
    user.tipoUsuario,
    user.role,
    getHeader(event, "x-user-role"),
    getHeader(event, "x-user-type"),
  );
  const email = pickString(user.email, getHeader(event, "x-user-email"));
  const name = pickString(user.name, getHeader(event, "x-user-name"));

  if (userId) headers["x-user-id"] = userId;
  if (role) headers["x-user-role"] = role.toUpperCase();
  if (email) headers["x-user-email"] = email;
  if (name) headers["x-user-name"] = name;

  return headers;
}
