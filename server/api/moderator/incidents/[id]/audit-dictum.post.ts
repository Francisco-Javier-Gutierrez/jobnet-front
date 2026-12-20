import { throwBackendProxyError } from "../../../../utils/proxyError";
export default defineEventHandler(async (event) => {
  const incidentId = getRouterParam(event, "id");
  const config = useRuntimeConfig();
  const authHeader = getHeader(event, "authorization");
  const userRoleHeader = (
    getHeader(event, "x-user-role") || "MODERATOR"
  ).toUpperCase();
  const userIdHeader = getHeader(event, "x-user-id");
  const userNameHeader = getHeader(event, "x-user-name");
  const userEmailHeader = getHeader(event, "x-user-email");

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
        headers: {
          ...(authHeader ? { Authorization: authHeader } : {}),
          "x-user-role": userRoleHeader,
          ...(userIdHeader ? { "x-user-id": userIdHeader } : {}),
          ...(userNameHeader ? { "x-user-name": userNameHeader } : {}),
          ...(userEmailHeader ? { "x-user-email": userEmailHeader } : {}),
        },
        body,
      },
    );

    return backendData;
  } catch (error) {
    throwBackendProxyError(error, "Error al emitir dictamen de auditoría.");
  }
});
