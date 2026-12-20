import { defineEventHandler } from "h3";
import { throwBackendProxyError } from "../../../../utils/proxyError";
import { getBackendAuthHeaders } from "../../../../utils/backendAuth";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const id = event.context.params?.id;
  const commentId = event.context.params?.commentId;
  const headers = await getBackendAuthHeaders(event);
  try {
    const data = await $fetch<unknown>(
      `${config.public.apiUrl}/jobs/${id}/comment/${encodeURIComponent(commentId ?? "")}`,
      {
        method: "DELETE",
        headers,
      },
    );
    return data;
  } catch (error) {
    throwBackendProxyError(error, "Error deleting job comment in AWS backend");
  }
});
