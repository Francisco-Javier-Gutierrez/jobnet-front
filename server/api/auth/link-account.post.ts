import { createError } from "h3";
import {
  getCognitoConfig,
  calculateSecretHash,
  callCognito,
} from "../../utils/cognito";
import { verifyLinkAccountToken } from "../../utils/linkAccountToken";
import { throwBackendProxyError } from "../../utils/proxyError";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const { email, password, googleSub, token } = body || {};

  if (!email || !password || !googleSub) {
    throw createError({
      statusCode: 400,
      statusMessage:
        "Faltan datos obligatorios para vincular la cuenta (email, contraseña o identificador de Google).",
    });
  }

  if (
    typeof token !== "string" ||
    !verifyLinkAccountToken(String(email), String(googleSub), token)
  ) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "La solicitud de vinculación no es válida o expiró. Inicia sesión nuevamente con Google para continuar.",
    });
  }

  const { clientId, clientSecret } = getCognitoConfig();

  // 1. Validar la contraseña existente mediante InitiateAuth (USER_PASSWORD_AUTH)
  const authParams: Record<string, string> = {
    USERNAME: String(email),
    PASSWORD: String(password),
  };

  if (clientSecret) {
    authParams.SECRET_HASH = calculateSecretHash(
      String(email),
      clientId,
      clientSecret,
    );
  }

  let authResult: Awaited<
    ReturnType<typeof callCognito>
  >["AuthenticationResult"];
  try {
    const res = await callCognito("InitiateAuth", {
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: clientId,
      AuthParameters: authParams,
    });
    authResult = res.AuthenticationResult;
  } catch {
    throw createError({
      statusCode: 401,
      statusMessage:
        "La contraseña ingresada es incorrecta. Por favor verifique sus credenciales para autorizar la vinculación.",
      data: { code: "InvalidPasswordForLinking" },
    });
  }

  const idToken = authResult?.IdToken || "";
  if (!idToken) {
    throw createError({
      statusCode: 401,
      statusMessage:
        "No se pudo completar la autenticación nativa para vincular las cuentas. Si la cuenta tiene MFA, inicia sesión con tu correo y contraseña e inténtalo de nuevo.",
    });
  }

  // 2. Extraer el UUID nativo y el correo desde el IdToken verificado por Cognito
  let nativeUserId = "";
  let tokenEmail = "";
  try {
    const payloadBase64 = idToken.split(".")[1] || "";
    const payload = JSON.parse(
      Buffer.from(payloadBase64, "base64").toString("ascii"),
    );
    nativeUserId = typeof payload.sub === "string" ? payload.sub : "";
    tokenEmail = typeof payload.email === "string" ? payload.email : "";
  } catch {
    // Se rechaza abajo si no se pudo verificar la identidad
  }

  if (
    !nativeUserId ||
    tokenEmail.toLowerCase() !== String(email).trim().toLowerCase()
  ) {
    throw createError({
      statusCode: 401,
      statusMessage:
        "No se pudo verificar la identidad de la cuenta nativa para vincularla con Google.",
    });
  }

  const config = useRuntimeConfig();

  // 3. Actualizar el perfil en DynamoDB registrando la vinculación con Google
  let updatedProfile: Record<string, unknown>;
  try {
    updatedProfile = await $fetch<Record<string, unknown>>(
      `${config.public.apiUrl}/profile/${encodeURIComponent(nativeUserId)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "x-user-id": nativeUserId,
          "x-user-role": "CANDIDATO",
        },
        body: {
          isFederated: true,
          linkedGoogleSub: String(googleSub),
          origenRegistro: "LINKED_GOOGLE",
          fechaVinculacion: new Date().toISOString(),
        },
      },
    );
  } catch (error) {
    throwBackendProxyError(
      error,
      "No se pudo guardar la vinculación de la cuenta. Inténtalo de nuevo.",
    );
  }

  if (!updatedProfile || typeof updatedProfile !== "object") {
    throw createError({
      statusCode: 502,
      statusMessage:
        "No se pudo confirmar la vinculación de la cuenta. Inténtalo de nuevo.",
    });
  }

  return {
    success: true,
    message: "Cuenta de Google vinculada exitosamente con tu cuenta de JobNet.",
    nativeUserId,
    profile: updatedProfile,
  };
});
