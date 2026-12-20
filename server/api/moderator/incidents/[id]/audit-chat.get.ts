import { createError } from "h3";
import { getErrorDebugMessage } from "../../../../utils/proxyError";
import { getBackendAuthHeaders } from "../../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const incidentId = getRouterParam(event, "id");
  const config = useRuntimeConfig();
  const headers = await getBackendAuthHeaders(event);
  const userRoleHeader = (headers["x-user-role"] || "").toUpperCase();

  // Role verification: ONLY MODERATOR or ADMIN allowed
  if (
    userRoleHeader !== "MODERATOR" &&
    userRoleHeader !== "MODERADOR" &&
    userRoleHeader !== "ADMIN"
  ) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "Acceso denegado: Acceso a historial de auditoría exclusivo para Moderadores.",
    });
  }

  // Try calling backend API
  try {
    const backendData = await $fetch<{
      success?: boolean;
      messages?: unknown[];
    }>(`${config.public.apiUrl}/moderator/incidents/${incidentId}/audit-chat`, {
      method: "GET",
      headers,
    });

    if (backendData?.success && Array.isArray(backendData?.messages)) {
      return backendData;
    }
  } catch (err) {
    console.warn(
      `Could not fetch audit-chat for incident ${incidentId}:`,
      getErrorDebugMessage(err),
    );
  }

  return {
    success: true,
    incidentId,
    messages: [],
  };
});
