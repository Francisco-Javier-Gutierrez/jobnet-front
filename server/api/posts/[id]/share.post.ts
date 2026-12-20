import { defineEventHandler, readBody } from "h3";
import { throwBackendProxyError } from "../../../utils/proxyError";
import { getBackendAuthHeaders } from "../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const id = event.context.params?.id;
  const body = await readBody(event);
  const headers = await getBackendAuthHeaders(event);
  try {
    const data = await $fetch<unknown>(
      `${config.public.apiUrl}/posts/${id}/share`,
      {
        method: "POST",
        headers,
        body,
      },
    );
    return data;
  } catch (error) {
    throwBackendProxyError(error, "Error registering share in AWS backend");
  }
});
