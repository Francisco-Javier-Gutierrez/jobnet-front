import { createError } from "h3";
import { getErrorDebugMessage } from "../../utils/proxyError";
import { getBackendAuthHeaders } from "../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const region = (query.region as string) || "ALL";

  const config = useRuntimeConfig();
  const headers = await getBackendAuthHeaders(event);

  try {
    const backendData = await $fetch<{
      success?: boolean;
      data?: unknown;
    }>(`${config.public.apiUrl}/admin/analytics`, {
      method: "GET",
      params: { region },
      headers,
    });

    if (backendData?.success && backendData?.data) {
      return backendData;
    }

    throw new Error("El backend devolvió una respuesta inválida.");
  } catch (err) {
    console.warn(
      "Failed to fetch admin analytics from backend API:",
      getErrorDebugMessage(err),
    );

    throw createError({
      statusCode: 502,
      statusMessage: "No se pudieron consultar las métricas del backend.",
      data: {
        detail: getErrorDebugMessage(err) || String(err),
      },
    });
  }
});
