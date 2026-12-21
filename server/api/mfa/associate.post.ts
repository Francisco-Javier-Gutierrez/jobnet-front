import { createError, defineEventHandler } from "h3";
import { getServerSession } from "#auth";
import { callCognito } from "../../utils/cognito";
import { throwBackendProxyError } from "../../utils/proxyError";
import { resolveMfaSession } from "../../utils/mfa";

export default defineEventHandler(async (event) => {
  const { accessToken } = resolveMfaSession(await getServerSession(event));

  try {
    const result = await callCognito("AssociateSoftwareToken", {
      AccessToken: accessToken,
    });

    if (!result.SecretCode) {
      throw createError({
        statusCode: 502,
        statusMessage: "Cognito no devolvió un secreto TOTP válido.",
      });
    }

    return {
      success: true,
      secretCode: result.SecretCode,
    };
  } catch (error) {
    throwBackendProxyError(error, "Error al asociar token MFA en Cognito");
  }
});
