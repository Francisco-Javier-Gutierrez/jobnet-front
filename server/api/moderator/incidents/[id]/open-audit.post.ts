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
        "Acceso denegado: Apertura de auditoría de mensajería exclusiva para Moderadores.",
    });
  }

  const body = await readBody(event).catch(() => ({}));

  try {
    const backendData = await $fetch<Record<string, unknown>>(
      `${config.public.apiUrl}/moderator/incidents/${incidentId}/open-audit`,
      {
        method: "POST",
        headers,
        body,
      },
    );

    return backendData;
  } catch (error) {
    throwBackendProxyError(error, "Error al abrir la auditoría de mensajería.");
  }
});
