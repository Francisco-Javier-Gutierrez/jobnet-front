import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref } from "vue";

const mockGetSecureViewUrl = vi.fn();

vi.mock("./useS3Upload", () => ({
  useS3Upload: () => ({
    getSecureViewUrl: mockGetSecureViewUrl,
  }),
}));

import {
  isStoredUploadReference,
  useSecureFileMap,
  useSecureFileUrl,
} from "./useSecureFile";

describe("useSecureFile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSecureViewUrl.mockImplementation(
      async (url: string) => `${url}?X-Amz-Signature=signed`,
    );
  });

  it("detects only unsigned uploads bucket references", () => {
    expect(
      isStoredUploadReference(
        "https://bucket.s3.amazonaws.com/uploads/resumes/u/cv.pdf",
      ),
    ).toBe(true);
    expect(isStoredUploadReference("uploads/documents/u/doc.pdf")).toBe(true);
    expect(
      isStoredUploadReference(
        "https://bucket.s3.amazonaws.com/uploads/resumes/u/cv.pdf?X-Amz-Signature=abc",
      ),
    ).toBe(false);
    expect(isStoredUploadReference("blob:local-object")).toBe(false);
    expect(isStoredUploadReference("https://example.com/file.pdf")).toBe(false);
    expect(isStoredUploadReference(null)).toBe(false);
  });

  it("resolves a stored upload URL into a signed URL", async () => {
    const raw = ref("https://bucket.s3.amazonaws.com/uploads/resumes/u/cv.pdf");
    const { secureUrl, resolve } = useSecureFileUrl(() => raw.value);

    await vi.waitFor(() => {
      expect(secureUrl.value).toBe(`${raw.value}?X-Amz-Signature=signed`);
    });
    raw.value = "https://example.com/external.pdf";
    await resolve(raw.value);
    expect(secureUrl.value).toBe("https://example.com/external.pdf");
    expect(mockGetSecureViewUrl).toHaveBeenCalledTimes(1);
  });

  it("caches and prefetches list-based upload references", async () => {
    const { get, prefetch, resolveOne } = useSecureFileMap();
    const urls = [
      "uploads/chat/u/a.png",
      "uploads/chat/u/a.png",
      "https://example.com/logo.png",
      null,
    ];
    await prefetch(urls);
    expect(mockGetSecureViewUrl).toHaveBeenCalledTimes(1);
    expect(get(urls[0])).toBe("uploads/chat/u/a.png?X-Amz-Signature=signed");
    expect(get(urls[2])).toBe("https://example.com/logo.png");
    expect(await resolveOne(urls[0])).toBe(
      "uploads/chat/u/a.png?X-Amz-Signature=signed",
    );
    expect(await resolveOne(null)).toBe("");
  });

  it("falls back to the original URL when signing fails", async () => {
    mockGetSecureViewUrl.mockRejectedValueOnce(new Error("network"));
    const { resolveOne } = useSecureFileMap();
    expect(await resolveOne("uploads/chat/u/b.png")).toBe(
      "uploads/chat/u/b.png",
    );
  });
});
