import { defineEventHandler, createError } from "h3";
import { getErrorDebugMessage } from "../../utils/proxyError";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const id = event.context.params?.id;

  try {
    const data = await $fetch<Record<string, unknown>>(
      `${config.public.apiUrl}/jobs/${id}`,
    );
    if (data && (data.id || data.uniqueId || data.title)) {
      return data;
    }
  } catch (error) {
    console.warn(
      `Failed to fetch job ${id} from backend API:`,
      getErrorDebugMessage(error),
    );
  }

  throw createError({
    statusCode: 404,
    statusMessage: "Vacante no encontrada",
  });
});
