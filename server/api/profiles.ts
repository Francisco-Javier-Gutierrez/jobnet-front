import { defineEventHandler, getQuery } from "h3";
import { getErrorDebugMessage, unwrapListResponse } from "../utils/proxyError";
import { getBackendAuthHeaders } from "../utils/backendAuth";

export default defineEventHandler(async (event): Promise<unknown[]> => {
  const config = useRuntimeConfig();
  const query = getQuery(event);
  const headers = await getBackendAuthHeaders(event);
  try {
    const data: unknown = await $fetch<unknown>(
      `${config.public.apiUrl}/profiles`,
      {
        query,
        headers,
      },
    );
    return unwrapListResponse(data);
  } catch (error) {
    console.warn(
      "Failed to fetch profiles from backend API:",
      getErrorDebugMessage(error),
    );
    return [];
  }
});
