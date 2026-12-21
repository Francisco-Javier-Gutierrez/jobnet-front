import { defineEventHandler, readBody, createError } from "h3";
import { getServerSession } from "#auth";
import { callCognito } from "../../utils/cognito";
import { throwBackendProxyError, getErrorCode } from "../../utils/proxyError";
import {
  getAuthenticatedAccountContext,
  resolveDeleteRequirements,
} from "../../utils/accountDeleteAuth";

export default defineEventHandler(async (event) => {
  const ctx = await getAuthenticatedAccountContext(event);
  const body = (await readBody(event).catch(() => ({}))) as {
    password?: string;
    mfaCode?: string;
  };
  const password = body?.password ? String(body.password) : "";
  const mfaCode = body?.mfaCode ? String(body.mfaCode) : "";

  const requirements = await resolveDeleteRequirements(ctx);

  if (requirements.requiresPassword && !password.trim()) {
    throw createError({
      statusCode: 400,
      statusMessage:
        "Por seguridad, debes ingresar tu contraseña actual de JobNet para eliminar tu cuenta.",
    });
  }

  const session = (await getServerSession(event)) as {
    accessToken?: string;
  } | null;
  const accessToken = session?.accessToken ? String(session.accessToken) : "";

  try {
    // Password + MFA validation is delegated to the backend so both checks are
    // performed against Cognito with the same account-deletion policy.
    const response = await $fetch<Record<string, unknown>>(
      `${ctx.config.public.apiUrl}/profile/${encodeURIComponent(ctx.userId)}`,
      {
        method: "DELETE",
        headers: ctx.headers,
        body: {
          ...(password.trim() ? { password } : {}),
          ...(mfaCode.trim() ? { mfaCode } : {}),
        },
      },
    );

    if (accessToken) {
      try {
        await callCognito("DeleteUser", { AccessToken: accessToken });
      } catch (cognitoError) {
        const code = getErrorCode(cognitoError);
        if (!code.includes("UserNotFound") && !code.includes("NotAuthorized")) {
          console.warn("Non-fatal Cognito DeleteUser fallback:", code);
        }
      }
    }

    return response;
  } catch (error) {
    throwBackendProxyError(error, "Error al eliminar la cuenta.");
  }
});
