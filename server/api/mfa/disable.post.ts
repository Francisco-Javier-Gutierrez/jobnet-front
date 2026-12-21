import { defineEventHandler } from "h3";
import { getServerSession } from "#auth";
import { callCognito } from "../../utils/cognito";
import { throwBackendProxyError } from "../../utils/proxyError";
import { resolveMfaSession } from "../../utils/mfa";

export default defineEventHandler(async (event) => {
  const { accessToken } = resolveMfaSession(await getServerSession(event));

  try {
    // Disable software token MFA preference in Cognito
    await callCognito("SetUserMFAPreference", {
      AccessToken: accessToken,
      SoftwareTokenMfaSettings: {
        Enabled: false,
        PreferredMfa: false,
      },
    });

    return {
      success: true,
    };
  } catch (error) {
    throwBackendProxyError(error, "Error al desactivar MFA en Cognito");
  }
});
