import { createError } from "h3";
import { throwBackendProxyError } from "../../utils/proxyError";
import { getBackendAuthContext } from "../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const { headers, role } = await getBackendAuthContext(event);

  // 1. Role verification: ONLY MODERATOR or ADMIN allowed
  if (
    !headers.Authorization ||
    (role !== "MODERATOR" && role !== "MODERADOR" && role !== "ADMIN")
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
    throw new Error("El backend devolvió una respuesta inválida.");
  } catch (err) {
    throwBackendProxyError(
      err,
      "Error al consultar las alertas de concurrencia.",
    );
  }
});
