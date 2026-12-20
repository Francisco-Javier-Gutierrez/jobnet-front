import { createError } from "h3";
import { throwBackendProxyError } from "../../../../utils/proxyError";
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
        "Acceso denegado: Emisión de dictamen de auditoría exclusiva para Moderadores.",
    });
  }

  const body = await readBody(event).catch(() => ({}));

  try {
    const backendData = await $fetch<Record<string, unknown>>(
      `${config.public.apiUrl}/moderator/incidents/${incidentId}/audit-dictum`,
      {
        method: "POST",
        headers,
        body,
      },
    );

    return backendData;
  } catch (error) {
    throwBackendProxyError(error, "Error al emitir dictamen de auditoría.");
  }
});
