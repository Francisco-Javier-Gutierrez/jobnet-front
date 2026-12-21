import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref } from "vue";
import { useJobApplication } from "./useJobApplication";

const mockFetch = vi.fn();
const mockNavigateTo = vi.fn();
const mockShowError = vi.fn();
const mockShowWarning = vi.fn();

(globalThis as any).$fetch = mockFetch;
(globalThis as any).navigateTo = mockNavigateTo;
(globalThis as any).useAppFeedback = () => ({
  showError: mockShowError,
  showWarning: mockShowWarning,
  showInfo: vi.fn(),
  showSuccess: vi.fn(),
});

const mockSession = ref<any>({
  user: { id: "cand-123", name: "Ana Dev", email: "ana@jobnet.test" },
  idToken: "token-abc",
});
const mockStatus = ref("authenticated");
(globalThis as any).useAuth = () => ({
  data: mockSession,
  status: mockStatus,
});

const storageMap = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
  setItem: (k: string, v: string) => storageMap.set(k, String(v)),
  removeItem: (k: string) => storageMap.delete(k),
  clear: () => storageMap.clear(),
};
(process as any).client = true;

describe("useJobApplication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storageMap.clear();
    mockSession.value = {
      user: { id: "cand-123", name: "Ana Dev", email: "ana@jobnet.test" },
      idToken: "token-abc",
    };
    mockStatus.value = "authenticated";
  });

  it("checks backend userContext.isApplied on vacancy view and updates hasApplied", async () => {
    mockFetch.mockResolvedValue({
      id: "job-1",
      userContext: {
        isApplied: true,
        applicationStatus: "EN_CONTACTO",
      },
    });
    const jobRef = ref<any>({ id: "job-1", title: "Frontend Vue" });

    const { hasApplied, applicationStatus, checkAppliedStatus } =
      useJobApplication("job-1", jobRef);

    await checkAppliedStatus();

    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.jobnet.test/jobs/job-1?candidateId=cand-123",
      expect.objectContaining({
        headers: { Authorization: "Bearer token-abc" },
      }),
    );
    expect(hasApplied.value).toBe(true);
    expect(applicationStatus.value).toBe("EN_CONTACTO");
    expect(localStorage.getItem("job-applied-cand-123-job-1")).toBe("true");
  });

  it("clears stale localStorage if backend reports candidate has not applied", async () => {
    localStorage.setItem("job-applied-cand-123-job-2", "true");
    mockFetch.mockResolvedValue({
      id: "job-2",
      userContext: {
        isApplied: false,
        applicationStatus: null,
      },
    });
    const jobRef = ref<any>({ id: "job-2", title: "Backend Node" });

    const { hasApplied, checkAppliedStatus } = useJobApplication(
      "job-2",
      jobRef,
    );

    await checkAppliedStatus();

    expect(hasApplied.value).toBe(false);
    expect(localStorage.getItem("job-applied-cand-123-job-2")).toBeNull();
  });

  it("shows error modal with backend message and marks hasApplied on 409 duplicate application", async () => {
    mockFetch.mockRejectedValue({
      statusCode: 409,
      data: { error: "Ya postulaste a esta vacante" },
    });
    const jobRef = ref<any>({
      id: "job-dup",
      title: "Cloud Architect",
      company: "TechCorp",
    });

    const { profileCvUrl, hasApplied, handleEasyApplyClick } =
      useJobApplication("job-dup", jobRef);
    profileCvUrl.value = "https://s3.test/cv.pdf";

    await handleEasyApplyClick();
    await new Promise((r) => setTimeout(r, 0));

    expect(mockShowError).toHaveBeenCalledWith(
      "Postulación duplicada",
      "Ya postulaste a esta vacante",
    );
    expect(hasApplied.value).toBe(true);
    expect(mockNavigateTo).not.toHaveBeenCalled();
  });

  it("shows backend error message in error modal for non-duplicate failures", async () => {
    mockFetch.mockRejectedValue({
      statusCode: 400,
      data: {
        error:
          "Se ha alcanzado el límite máximo de postulantes para esta vacante.",
      },
    });
    const jobRef = ref<any>({
      id: "job-full",
      title: "QA Lead",
      company: "TechCorp",
    });

    const { profileCvUrl, hasApplied, handleEasyApplyClick } =
      useJobApplication("job-full", jobRef);
    profileCvUrl.value = "https://s3.test/cv.pdf";

    await handleEasyApplyClick();
    await new Promise((r) => setTimeout(r, 0));

    expect(mockShowError).toHaveBeenCalledWith(
      "Error al postularse",
      "Se ha alcanzado el límite máximo de postulantes para esta vacante.",
    );
    expect(hasApplied.value).toBe(false);
  });
});
