import { callCognito } from "../../utils/cognito";
import { throwBackendProxyError } from "../../utils/proxyError";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const { accessToken } = body || {};

  if (!accessToken) {
    throw createError({
      statusCode: 400,
      statusMessage: "AccessToken de sesión requerido",
    });
  }

  try {
    const result = await callCognito("AssociateSoftwareToken", {
      AccessToken: accessToken,
    });

    return {
      success: true,
      secretCode: result.SecretCode,
    };
  } catch (error) {
    throwBackendProxyError(error, "Error al asociar token MFA en Cognito");
  }
});
