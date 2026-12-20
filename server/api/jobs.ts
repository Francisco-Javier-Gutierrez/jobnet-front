import { defineEventHandler, getQuery } from "h3";
import { getErrorDebugMessage, unwrapListResponse } from "../utils/proxyError";

export default defineEventHandler(async (event): Promise<unknown[]> => {
  const config = useRuntimeConfig();
  const query = getQuery(event);
  try {
    const data: unknown = await $fetch<unknown>(
      `${config.public.apiUrl}/jobs`,
      {
        query,
      },
    );
    return unwrapListResponse(data);
  } catch (error) {
    console.warn(
      "Failed to fetch jobs from backend API:",
      getErrorDebugMessage(error),
    );
    return [];
  }
});
