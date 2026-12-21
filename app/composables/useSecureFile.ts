import { ref, watch } from "vue";
import { useS3Upload } from "./useS3Upload";

/**
 * Returns true when the value references an object stored in the JobNet
 * uploads bucket (canonical URL or raw `uploads/...` key) and is not already
 * a presigned/absolute temporary URL.
 */
export function isStoredUploadReference(url?: string | null): boolean {
  if (!url) return false;
  const value = String(url).trim();
  if (!value) return false;
  if (value.startsWith("data:") || value.startsWith("blob:")) return false;
  if (/[?&]X-Amz-(Signature|Credential)=/i.test(value)) return false;
  return value.startsWith("uploads/") || /(^|\/)uploads\//.test(value);
}

/**
 * Resolves a single stored upload URL into a short-lived signed GET URL while
 * keeping the canonical URL intact in form state.
 */
export function useSecureFileUrl(getUrl: () => string | null | undefined) {
  const { getSecureViewUrl } = useS3Upload();
  const secureUrl = ref("");
  let requestSeq = 0;

  const resolve = async (raw?: string | null): Promise<string> => {
    const seq = ++requestSeq;
    if (!raw) {
      secureUrl.value = "";
      return "";
    }
    if (!isStoredUploadReference(raw)) {
      secureUrl.value = raw;
      return raw;
    }
    const signed = await getSecureViewUrl(raw).catch(() => raw);
    const resolved = signed || raw;
    if (seq === requestSeq) {
      secureUrl.value = resolved;
    }
    return resolved;
  };

  watch(
    getUrl,
    (url) => {
      void resolve(url);
    },
    { immediate: true },
  );

  return { secureUrl, resolve };
}

/**
 * Resolves and caches signed URLs for list-based views (attachments, docs)
 * without mutating the canonical URLs stored in the database.
 */
export function useSecureFileMap() {
  const { getSecureViewUrl } = useS3Upload();
  const resolved = ref<Record<string, string>>({});
  const pending = new Map<string, Promise<string>>();

  const resolveOne = (raw?: string | null): Promise<string> => {
    if (!raw) return Promise.resolve("");
    const value = String(raw);
    if (!isStoredUploadReference(value)) return Promise.resolve(value);
    if (resolved.value[value]) return Promise.resolve(resolved.value[value]);
    const existing = pending.get(value);
    if (existing) return existing;
    const promise = getSecureViewUrl(value)
      .catch(() => value)
      .then((signed) => {
        const finalUrl = signed || value;
        resolved.value = { ...resolved.value, [value]: finalUrl };
        pending.delete(value);
        return finalUrl;
      });
    pending.set(value, promise);
    return promise;
  };

  const prefetch = async (
    urls: Array<string | null | undefined>,
  ): Promise<void> => {
    const unique = Array.from(
      new Set(urls.filter((url): url is string => Boolean(url))),
    );
    await Promise.all(unique.map((url) => resolveOne(url)));
  };

  const get = (raw?: string | null): string => {
    if (!raw) return "";
    const value = String(raw);
    if (!isStoredUploadReference(value)) return value;
    return resolved.value[value] || "";
  };

  return { resolved, resolveOne, prefetch, get };
}
