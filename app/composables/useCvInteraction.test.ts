import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref } from "vue";
import { useCvInteraction } from "./useCvInteraction";

const mockFetch = vi.fn();
(globalThis as any).$fetch = mockFetch;
(globalThis as any).ref = ref;

const mockSession = ref<any>({
  user: {
    name: "Laura Reclutadora",
    companyName: "Tech Innovations SA",
  },
});

(globalThis as any).useRuntimeConfig = () => ({
  public: {
    apiUrl: "https://api.jobnet.test",
  },
});

(globalThis as any).useAuth = () => ({
  data: mockSession,
});

describe("useCvInteraction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession.value = {
      user: {
        name: "Laura Reclutadora",
        companyName: "Tech Innovations SA",
      },
    };
  });

  it("should return false if candidateId is empty", async () => {
    const { notifyCvInteraction } = useCvInteraction();
    const result = await notifyCvInteraction("");
    expect(result).toEqual({ success: false });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("should dispatch VIEW interaction notification through the Nitro proxy", async () => {
    mockFetch.mockResolvedValue({ success: true, sentPush: true });
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("cand-123", {
      vacancyTitle: "Senior Frontend Engineer",
    });

    expect(result).toEqual({ success: true, sentPush: true });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/candidates/cand-123/cv-interaction",
      expect.objectContaining({
        method: "POST",
        body: expect.objectContaining({
          action: "VIEW",
          recruiterName: "Laura Reclutadora",
          companyName: "Tech Innovations SA",
          vacancyTitle: "Senior Frontend Engineer",
        }),
      }),
    );
  });

  it("should dispatch DOWNLOAD interaction notification with explicit options overriding session", async () => {
    mockFetch.mockResolvedValue({ success: true, sentPush: true });
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("cand-456", {
      action: "DOWNLOAD",
      recruiterName: "Carlos Reclutador",
      companyName: "Empresa Global",
      vacancyTitle: "Backend Lead",
    });

    expect(result).toEqual({ success: true, sentPush: true });
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/candidates/cand-456/cv-interaction",
      expect.objectContaining({
        method: "POST",
        body: expect.objectContaining({
          action: "DOWNLOAD",
          recruiterName: "Carlos Reclutador",
          companyName: "Empresa Global",
          vacancyTitle: "Backend Lead",
        }),
      }),
    );
  });

  it("should return false when backend reports failure", async () => {
    mockFetch.mockResolvedValue({ success: false, sentPush: false });
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("cand-789");
    expect(result).toEqual({ success: false });
  });

  it("should return false when proxy response has no success flag", async () => {
    mockFetch.mockResolvedValue(null);
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("cand-790");
    expect(result).toEqual({ success: false });
  });

  it("should return sentPush false when backend did not send push", async () => {
    mockFetch.mockResolvedValue({ success: true });
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("cand-791");
    expect(result).toEqual({ success: true, sentPush: false });
  });

  it("should handle error gracefully and return false", async () => {
    mockFetch.mockImplementation(() => {
      throw new Error("Network fatal error");
    });
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("cand-789");
    expect(result).toEqual({ success: false });
  });

  it("should forward authorization headers if session has idToken", async () => {
    mockSession.value = {
      user: {
        id: "recruiter-123",
        role: "ORGANIZACION",
        name: "Admin Org",
        companyName: "Org Corp",
      },
      idToken: "test-auth-token-xyz",
    };
    mockFetch.mockResolvedValue({ success: true, sentPush: true });
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("cand-999");
    expect(result.success).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/candidates/cand-999/cv-interaction",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer test-auth-token-xyz",
          "x-user-id": "recruiter-123",
          "x-user-role": "ORGANIZACION",
        }),
      }),
    );
  });

  it("should return false and not notify if the current user is a CANDIDATO", async () => {
    mockSession.value = {
      user: {
        id: "cand-1",
        role: "CANDIDATO",
        tipoUsuario: "CANDIDATO",
        name: "Juan Candidato",
      },
    };
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("cand-2");
    expect(result.success).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("should return false and not notify if a user views their own CV", async () => {
    mockSession.value = {
      user: {
        id: "same-user-id",
        role: "ORGANIZACION",
        name: "Owner",
      },
    };
    const { notifyCvInteraction } = useCvInteraction();

    const result = await notifyCvInteraction("same-user-id");
    expect(result.success).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
