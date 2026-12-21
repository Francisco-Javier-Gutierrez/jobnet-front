import { getErrorStatus, throwBackendProxyError } from "../../utils/proxyError";
import {
  getCognitoConfig,
  calculateSecretHash,
  callCognito,
} from "../../utils/cognito";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const { email } = body;

  if (!email) {
    throw createError({
      statusCode: 400,
      statusMessage: "Email es obligatorio",
    });
  }

  const { clientId, clientSecret } = getCognitoConfig();

  const forgotParams: Record<string, unknown> = {
    ClientId: clientId,
    Username: email,
  };

  if (clientSecret) {
    forgotParams.SecretHash = calculateSecretHash(
      email,
      clientId,
      clientSecret,
    );
  }

  try {
    await callCognito("ForgotPassword", forgotParams);
    return {
      success: true,
      message: "Código de restablecimiento enviado",
    };
  } catch (error) {
    // Standard de la industria: si el usuario se registró únicamente con Google OAuth,
    // orientarlo a que su acceso es a través de Google y no tiene contraseña tradicional.
    try {
      const config = useRuntimeConfig();
      const profiles = await $fetch<Array<Record<string, unknown>>>(
        `${config.public.apiUrl}/profiles/lookup`,
        {
          method: "POST",
          body: { email },
        },
      ).catch(() => [] as Array<Record<string, unknown>>);
      const matching = profiles.filter(
        (p) =>
          typeof p.email === "string" &&
          p.email.toLowerCase() === email.toLowerCase(),
      );
      const isOnlyGoogle =
        matching.length > 0 &&
        matching.every((p) => p.origenRegistro === "GOOGLE_OAUTH") &&
        !matching.some(
          (p) => p.origenRegistro === "LINKED_GOOGLE" || p.linkedGoogleSub,
        );

      if (isOnlyGoogle) {
        throw createError({
          statusCode: 400,
          statusMessage:
            "Esta cuenta fue creada mediante Google Sign-In y no utiliza una contraseña independiente. Por favor, inicia sesión directamente con el botón de Google.",
          data: { code: "FederatedUserAccount", isFederated: true },
        });
      }
    } catch (err) {
      if (getErrorStatus(err)) throw err;
    }

    throwBackendProxyError(
      error,
      "Error al solicitar el restablecimiento de contraseña",
    );
  }
});
