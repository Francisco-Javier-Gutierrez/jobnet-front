import { createError } from "h3";
import { throwBackendProxyError } from "../../../../utils/proxyError";
import { getBackendAuthContext } from "../../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const incidentId = getRouterParam(event, "id");
  const config = useRuntimeConfig();
  const { headers, role } = await getBackendAuthContext(event);

  // Role verification: ONLY MODERATOR or ADMIN allowed
  if (
    !headers.Authorization ||
    (role !== "MODERATOR" && role !== "MODERADOR" && role !== "ADMIN")
  ) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "Acceso denegado: Acceso a historial de auditoría exclusivo para Moderadores.",
    });
  }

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
    throw new Error("El backend devolvió una respuesta inválida.");
  } catch (err) {
    throwBackendProxyError(
      err,
      "Error al consultar el historial de auditoría.",
    );
  }
});
