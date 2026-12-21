import { defineEventHandler, readBody, createError } from "h3";
import { getServerSession } from "#auth";
import {
  getCognitoConfig,
  calculateSecretHash,
  callCognito,
} from "../../utils/cognito";
import { throwBackendProxyError, getErrorCode } from "../../utils/proxyError";
import {
  getAuthenticatedAccountContext,
  resolveDeleteRequirements,
} from "../../utils/accountDeleteAuth";

export default defineEventHandler(async (event) => {
  const ctx = await getAuthenticatedAccountContext(event);
  const body = (await readBody(event).catch(() => ({}))) as {
    password?: string;
  };
  const password = body?.password ? String(body.password) : "";

  const requirements = await resolveDeleteRequirements(ctx);

  if (requirements.requiresPassword) {
    if (!password.trim()) {
      throw createError({
        statusCode: 400,
        statusMessage:
          "Por seguridad, debes ingresar tu contraseña actual de JobNet para eliminar tu cuenta.",
      });
    }

    const verifyEmail = String(ctx.user?.email || "").trim();
    if (!verifyEmail) {
      throw createError({
        statusCode: 400,
        statusMessage:
          "No se pudo verificar el correo de la cuenta para validar tu contraseña.",
      });
    }

    const { clientId, clientSecret } = getCognitoConfig();
    const authParams: Record<string, string> = {
      USERNAME: verifyEmail,
      PASSWORD: password,
    };
    if (clientSecret) {
      authParams.SECRET_HASH = calculateSecretHash(
        verifyEmail,
        clientId,
        clientSecret,
      );
    }

    try {
      const authRes = await callCognito("InitiateAuth", {
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: clientId,
        AuthParameters: authParams,
      });

      // Only a completed AuthenticationResult proves knowledge of the password.
      // A ChallengeName response (e.g. MFA) is NOT password verification.
      if (!authRes?.AuthenticationResult) {
        throw new Error("Unexpected Cognito response");
      }
    } catch (authError) {
      const errCode = getErrorCode(authError);
      if (
        errCode.includes("NotAuthorized") ||
        errCode.includes("UserNotFound") ||
        errCode.includes("InvalidPassword") ||
        errCode.includes("PasswordResetRequired")
      ) {
        throw createError({
          statusCode: 401,
          statusMessage:
            "La contraseña ingresada es incorrecta. Verifica tus credenciales para eliminar tu cuenta.",
        });
      }
      throw createError({
        statusCode: 401,
        statusMessage:
          "No se pudo verificar tu contraseña actual en JobNet. Inténtalo de nuevo.",
      });
    }
  }

  const session = (await getServerSession(event)) as {
    accessToken?: string;
  } | null;
  const accessToken = session?.accessToken ? String(session.accessToken) : "";

  try {
    const response = await $fetch<Record<string, unknown>>(
      `${ctx.config.public.apiUrl}/profile/${encodeURIComponent(ctx.userId)}`,
      {
        method: "DELETE",
        headers: ctx.headers,
        body: password.trim() ? { password } : undefined,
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
