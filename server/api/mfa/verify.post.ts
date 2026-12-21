import { createError, defineEventHandler, readBody } from "h3";
import { getServerSession } from "#auth";
import { callCognito } from "../../utils/cognito";
import { throwBackendProxyError } from "../../utils/proxyError";
import { parseMfaCode, resolveMfaSession } from "../../utils/mfa";

export default defineEventHandler(async (event) => {
  const { accessToken } = resolveMfaSession(await getServerSession(event));
  const body = (await readBody(event).catch(() => ({}))) as {
    userCode?: unknown;
  };
  const userCode = parseMfaCode(body?.userCode);

  try {
    // Step 1: Verify the software token with Cognito
    const verifyResult = await callCognito("VerifySoftwareToken", {
      AccessToken: accessToken,
      UserCode: userCode,
      FriendlyDeviceName: "JobNetAuthenticatorApp",
    });

    if (verifyResult.Status !== "SUCCESS") {
      throw createError({
        statusCode: 400,
        statusMessage: "El código de verificación ingresado no es válido",
      });
    }

    // Step 2: Enable software token MFA preference for this user in Cognito
    await callCognito("SetUserMFAPreference", {
      AccessToken: accessToken,
      SoftwareTokenMfaSettings: {
        Enabled: true,
        PreferredMfa: true,
      },
    });

    return {
      success: true,
      status: verifyResult.Status,
    };
  } catch (error) {
    throwBackendProxyError(
      error,
      "Error al verificar y activar MFA en Cognito",
    );
  }
});
