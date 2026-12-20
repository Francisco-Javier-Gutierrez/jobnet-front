import { defineEventHandler } from "h3";
import {
  getErrorDebugMessage,
  unwrapListResponse,
} from "../../utils/proxyError";

export default defineEventHandler(async (): Promise<unknown[]> => {
  const config = useRuntimeConfig();
  try {
    const data: unknown = await $fetch<unknown>(
      `${config.public.apiUrl}/posts`,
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
