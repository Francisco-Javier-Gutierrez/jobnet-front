import { H3Event, getHeader, createError } from "h3";
import { getServerSession } from "#auth";

export interface AccountSessionUser {
  id?: string;
  tipoUsuario?: string;
  email?: string;
  isLinkedAccount?: boolean;
  isFederated?: boolean;
  [key: string]: unknown;
}

interface AccountSessionShape {
  idToken?: string;
  accessToken?: string;
  user?: AccountSessionUser;
}

export interface AuthenticatedAccountContext {
  config: ReturnType<typeof useRuntimeConfig>;
  user: AccountSessionUser;
  userId: string;
  bearerToken: string;
  headers: Record<string, string>;
}

export interface DeleteAccountRequirements {
  requiresPassword: boolean;
  isFederated: boolean;
  isLinkedAccount: boolean;
}

export async function getAuthenticatedAccountContext(
  event: H3Event,
): Promise<AuthenticatedAccountContext> {
  const config = useRuntimeConfig();
  const session = (await getServerSession(
    event,
  )) as unknown as AccountSessionShape | null;

  const user: AccountSessionUser = session?.user || {};
  const userId = user.id ? String(user.id) : "";
  const idToken = session?.idToken ? String(session.idToken) : "";
  const accessToken = session?.accessToken ? String(session.accessToken) : "";
  const headerAuth = getHeader(event, "authorization") || "";
  const bearerToken = idToken
    ? `Bearer ${idToken}`
    : accessToken
      ? `Bearer ${accessToken}`
      : headerAuth;

  if (!userId || !bearerToken) {
    throw createError({
      statusCode: 401,
      statusMessage: "Sesión no válida o expirada para gestionar tu cuenta.",
    });
  }

  const headers: Record<string, string> = {
    Authorization: bearerToken,
    "x-user-id": userId,
  };
  if (user?.tipoUsuario) {
    headers["x-user-role"] = String(user.tipoUsuario);
  }
  if (user?.email) {
    headers["x-user-email"] = String(user.email);
  }

  return {
    config,
    user,
    userId,
    bearerToken,
    headers,
  };
}

export async function resolveDeleteRequirements(
  ctx: AuthenticatedAccountContext,
): Promise<DeleteAccountRequirements> {
  try {
    const res = await $fetch<DeleteAccountRequirements>(
      `${ctx.config.public.apiUrl}/profile/${encodeURIComponent(ctx.userId)}/delete-requirements`,
      { headers: ctx.headers },
    );
    if (typeof res?.requiresPassword === "boolean") {
      return {
        requiresPassword: res.requiresPassword,
        isFederated: Boolean(res.isFederated),
        isLinkedAccount: Boolean(res.isLinkedAccount),
      };
    }
  } catch {
    // Fallback to DynamoDB profile + session flags if endpoint is unavailable
  }

  const profile = await $fetch<Record<string, unknown> | null>(
    `${ctx.config.public.apiUrl}/profile/${encodeURIComponent(ctx.userId)}`,
    { headers: ctx.headers },
  ).catch(() => null);

  const role = String(
    profile?.tipoUsuario || ctx.user?.tipoUsuario || "",
  ).toUpperCase();
  const isPrivilegedOrOrg =
    role === "ORGANIZACION" || role === "ADMIN" || role === "MODERATOR";
  const isLinkedAccount = Boolean(
    ctx.user?.isLinkedAccount ||
    profile?.origenRegistro === "LINKED_GOOGLE" ||
    profile?.linkedGoogleSub,
  );
  const isFederated = Boolean(
    ctx.user?.isFederated ||
    profile?.isFederated ||
    profile?.origenRegistro === "GOOGLE_OAUTH" ||
    ctx.userId.toLowerCase().startsWith("google_"),
  );
  const isStrictlyGoogle =
    isFederated &&
    !isLinkedAccount &&
    !isPrivilegedOrOrg &&
    profile?.origenRegistro !== "DIRECTO";

  return {
    requiresPassword: !isStrictlyGoogle,
    isFederated,
    isLinkedAccount,
  };
}
