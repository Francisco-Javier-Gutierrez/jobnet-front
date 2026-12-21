import { createError } from "h3";

interface MfaSessionShape {
  accessToken?: string;
  user?: {
    id?: string;
    isFederated?: boolean;
    provider?: string;
  };
}

export interface MfaSessionContext {
  accessToken: string;
  userId: string;
}

function isFederatedMfaSession(session: MfaSessionShape | null): boolean {
  const user = session?.user || {};
  const userId = typeof user.id === "string" ? user.id.trim() : "";
  return Boolean(
    user.isFederated ||
    user.provider === "cognito" ||
    userId.toLowerCase().startsWith("google_"),
  );
}

/**
 * Resolves the Cognito access token exclusively from the server-side NextAuth
 * session. Client-supplied tokens are never accepted for MFA operations.
 */
export function resolveMfaSession(rawSession: unknown): MfaSessionContext {
  const session =
    rawSession && typeof rawSession === "object"
      ? (rawSession as MfaSessionShape)
      : null;
  const user = session?.user || {};
  const userId = typeof user.id === "string" ? user.id.trim() : "";
  const accessToken =
    typeof session?.accessToken === "string" ? session.accessToken.trim() : "";

  if (!userId || !accessToken) {
    throw createError({
      statusCode: 401,
      statusMessage:
        "Sesión no válida o expirada para gestionar MFA. Vuelve a iniciar sesión.",
    });
  }

  if (isFederatedMfaSession(session)) {
    throw createError({
      statusCode: 400,
      statusMessage:
        "Las cuentas de Google administran su MFA directamente en Google.",
    });
  }

  return { accessToken, userId };
}

export function parseMfaCode(raw: unknown): string {
  const code = typeof raw === "string" ? raw.trim() : "";
  if (!/^\d{6}$/.test(code)) {
    throw createError({
      statusCode: 400,
      statusMessage: "El código MFA debe tener 6 dígitos.",
    });
  }
  return code;
}
