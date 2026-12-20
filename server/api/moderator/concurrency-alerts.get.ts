import { createError } from "h3";
import { getErrorDebugMessage } from "../../utils/proxyError";
import { getBackendAuthHeaders } from "../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const headers = await getBackendAuthHeaders(event);
  const userRoleHeader = (headers["x-user-role"] || "").toUpperCase();

  // 1. Role verification: ONLY MODERATOR or ADMIN allowed
  if (
    userRoleHeader !== "MODERATOR" &&
    userRoleHeader !== "MODERADOR" &&
    userRoleHeader !== "ADMIN"
  ) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "Acceso denegado: Panel de alertas de concurrencia exclusivo para Moderadores de Comunidad.",
    });
  }

  // 2. Fetch from backend API
  try {
    const backendData = await $fetch<{
      success?: boolean;
      anomalies?: unknown[];
    }>(`${config.public.apiUrl}/moderator/concurrency-alerts`, {
      method: "GET",
      headers,
    });

    if (backendData?.success && backendData?.anomalies) {
      return backendData;
    }
  } catch (err) {
    console.warn(
      "Could not reach backend for concurrency alerts:",
      getErrorDebugMessage(err),
    );
  }

  return {
    success: true,
    timestamp: new Date().toISOString(),
    anomalies: [],
  };
});
