import { defineEventHandler, getQuery } from "h3";
import { throwBackendProxyError } from "../../../utils/proxyError";
import { getBackendAuthHeaders } from "../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const id = event.context.params?.id;
  const query = getQuery(event);
  const headers = await getBackendAuthHeaders(event);

  try {
    const data = await $fetch<Record<string, unknown>>(
      `${config.public.apiUrl}/profile/${encodeURIComponent(id || "")}/bookmarks`,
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
