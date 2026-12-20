import { defineEventHandler, readBody } from "h3";
import { throwBackendProxyError } from "../../../utils/proxyError";
import { getBackendAuthHeaders } from "../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const id = event.context.params?.id;
  const body = await readBody(event);
  const userUuid = body?.userUuid || body?.userId || body?.user_id;
  const headers = await getBackendAuthHeaders(event);
  try {
    const data = await $fetch<unknown>(
      `${config.public.apiUrl}/posts/${id}/bookmark`,
      {
        method: "POST",
        headers,
        body: {
          ...body,
          userUuid,
          userId: userUuid,
        },
      },
    );
    return data;
  } catch (error) {
    throwBackendProxyError(error, "Error toggling bookmark in AWS backend");
  }
});
