import { defineEventHandler } from "h3";
import {
  getErrorDebugMessage,
  unwrapListResponse,
} from "../../utils/proxyError";
import { getBackendAuthHeaders } from "../../utils/backendAuth";

export default defineEventHandler(async (event): Promise<unknown[]> => {
  const config = useRuntimeConfig();
  const headers = await getBackendAuthHeaders(event);
  try {
    const data: unknown = await $fetch<unknown>(
      `${config.public.apiUrl}/posts`,
      { headers },
    );
    return unwrapListResponse(data);
  } catch (error) {
    console.warn(
      "Failed to fetch posts from backend API:",
      getErrorDebugMessage(error),
    );
    return [];
  }
});
