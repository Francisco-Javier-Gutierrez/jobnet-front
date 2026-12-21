import { createError, defineEventHandler, readBody, getRouterParam } from "h3";
import {
  getErrorDebugMessage,
  throwBackendProxyError,
} from "../../../utils/proxyError";
import { requireBackendAuthContext } from "../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const candidateId = getRouterParam(event, "id");
  if (!candidateId) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing candidate id",
    });
  }

  const body = (await readBody(event)) || {};
  const config = useRuntimeConfig();
  if (!config.public?.apiUrl) {
    throw createError({
      statusCode: 503,
      statusMessage: "El servicio de notificaciones no está configurado.",
    });
  }

  const { headers } = await requireBackendAuthContext(event);

  try {
    const backendRes = await $fetch<Record<string, unknown>>(
      `${config.public.apiUrl}/profile/${encodeURIComponent(candidateId)}/cv-interaction`,
      {
        method: "POST",
        body,
        headers,
      },
    );
    if (!backendRes) {
      throw new Error(
        "El backend no devolvió respuesta al notificar la interacción.",
      );
    }
    return backendRes;
  } catch (backendErr) {
    console.warn(
      "[Nitro cv-interaction] Backend forwarding failed:",
      getErrorDebugMessage(backendErr),
    );
    throwBackendProxyError(
      backendErr,
      "Error al notificar la interacción con el currículum.",
    );
  }
});
