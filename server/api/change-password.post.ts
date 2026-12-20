import {
  throwBackendProxyError,
  getErrorCode,
  getErrorStatus,
  getErrorDebugMessage,
} from "../utils/proxyError";
import { defineEventHandler, readBody, createError } from "h3";
import { getServerSession } from "#auth";
import {
  getCognitoConfig,
  calculateSecretHash,
  callCognito,
} from "../utils/cognito";
import {
  getAuthenticatedAccountContext,
  resolveDeleteRequirements,
} from "../utils/accountDeleteAuth";

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) as {
    oldPassword?: string;
    newPassword?: string;
    accessToken?: string;
  };
  const { oldPassword, newPassword } = body || {};

  if (!oldPassword || !newPassword) {
    throw createError({
      statusCode: 400,
      statusMessage: "La contraseña actual y la nueva son requeridas.",
    });
  }

  const session = (await getServerSession(event).catch(() => null)) as {
    accessToken?: string;
    user?: { isFederated?: boolean; email?: string | null };
  } | null;
  const sessionUser = session?.user;
  let tokenToUse = String(
    session?.accessToken || body?.accessToken || "",
  ).trim();

  if (sessionUser?.isFederated) {
    const ctx = await getAuthenticatedAccountContext(event);
    const reqs = await resolveDeleteRequirements(ctx);

    if (!reqs.requiresPassword) {
      throw createError({
        statusCode: 403,
        statusMessage:
          "Tu cuenta opera exclusivamente con Google y no tiene contraseña local en JobNet.",
      });
    }

    const email = String(sessionUser?.email || "").trim();
    if (!email) {
      throw createError({
        statusCode: 400,
        statusMessage:
          "No se pudo identificar el correo de tu cuenta vinculada.",
      });
    }

    const { clientId, clientSecret } = getCognitoConfig();
    const authParams: Record<string, string> = {
      USERNAME: email,
      PASSWORD: oldPassword,
    };
    if (clientSecret) {
      authParams.SECRET_HASH = calculateSecretHash(
        email,
        clientId,
        clientSecret,
      );
    }

    let authRes: Awaited<ReturnType<typeof callCognito>> | undefined;
    try {
      authRes = await callCognito("InitiateAuth", {
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: clientId,
        AuthParameters: authParams,
      });
    } catch (authErr) {
      const code = getErrorCode(authErr);
      throw createError({
        statusCode: code.includes("NotAuthorized")
          ? 401
          : getErrorStatus(authErr) || 401,
        statusMessage: code.includes("NotAuthorized")
          ? "La contraseña actual es incorrecta."
          : getErrorDebugMessage(authErr),
      });
    }

    if (authRes?.ChallengeName) {
      throw createError({
        statusCode: 409,
        statusMessage:
          "Tu cuenta nativa tiene MFA activo. Por favor inicia sesión con tu correo y contraseña para actualizarla.",
      });
    }

    tokenToUse = String(
      authRes?.AuthenticationResult?.AccessToken || "",
    ).trim();
  }

  if (!tokenToUse) {
    throw createError({
      statusCode: 401,
      statusMessage: "No estás autenticado o falta el token de acceso.",
    });
  }

  try {
    await callCognito("ChangePassword", {
      PreviousPassword: oldPassword,
      ProposedPassword: newPassword,
      AccessToken: tokenToUse,
    });

    return {
      success: true,
      message: "Contraseña actualizada exitosamente.",
    };
  } catch (error) {
    throwBackendProxyError(error, "Error al cambiar la contraseña en Cognito");
  }
});
