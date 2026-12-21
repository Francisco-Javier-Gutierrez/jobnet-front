import { defineEventHandler, readBody } from "h3";
import { throwBackendProxyError } from "../../../utils/proxyError";
import { requireBackendAuthContext } from "../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const id = event.context.params?.id;
  const body = await readBody(event);
  const { headers, userId } = await requireBackendAuthContext(event);
  try {
    const data = await $fetch<unknown>(
      `${config.public.apiUrl}/posts/${id}/bookmark`,
      {
        method: "POST",
        headers,
        body: {
          ...body,
          userUuid: userId,
          userId,
        },
      },
    );
    return data;
  } catch (error) {
    throwBackendProxyError(error, "Error toggling bookmark in AWS backend");
  }
});
