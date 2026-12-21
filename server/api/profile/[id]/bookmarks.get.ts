import { createError, defineEventHandler, getQuery } from "h3";
import { throwBackendProxyError } from "../../../utils/proxyError";
import { requireBackendAuthContext } from "../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const id = event.context.params?.id || "";
  const query = getQuery(event);
  const { headers, userId, role } = await requireBackendAuthContext(event);
  const isPrivileged = ["ADMIN", "MODERATOR", "MODERADOR"].includes(role);
  if (!isPrivileged && id !== userId) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "No tienes permiso para consultar los marcadores de otro usuario.",
    });
  }

  try {
    const data = await $fetch<Record<string, unknown>>(
      `${config.public.apiUrl}/profile/${encodeURIComponent(id)}/bookmarks`,
      {
        query,
        headers,
      },
    );
    return data;
  } catch (error) {
    throwBackendProxyError(
      error,
      "Error fetching profile bookmarks from backend",
    );
  }
});
