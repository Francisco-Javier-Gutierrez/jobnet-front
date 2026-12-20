import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { resetMockNuxtState } from "../../test/mocks/imports";
import {
  clearLocalBookmarkState,
  getRemoveBookmarkConfirmOptions,
  parseBookmarksResponse,
  useSavedBookmarks,
} from "./useSavedBookmarks";
import { useCandidateProfile } from "./useCandidateProfile";
import { useCompanyProfile } from "./useCompanyProfile";
import { useContentInteractions } from "./useContentInteractions";
import { useConfirmDialog } from "./useConfirmDialog";
import { useCvInteraction } from "./useCvInteraction";

const mockFetch = vi.fn();
(globalThis as any).$fetch = mockFetch;

const mockSession = ref<any>({
  user: { id: "cand-1", email: "cand1@jobnet.test" },
});
const mockStatus = ref("authenticated");
(globalThis as any).useAuth = () => ({
  data: mockSession,
  status: mockStatus,
});
(globalThis as any).useRoute = () => ({
  params: { id: "cand-1" },
  query: {},
});
(globalThis as any).useContentInteractions = useContentInteractions;
(globalThis as any).useConfirmDialog = useConfirmDialog;
(globalThis as any).useSavedBookmarks = useSavedBookmarks;
(globalThis as any).useCvInteraction = useCvInteraction;

describe("useSavedBookmarks & candidate/saved cross-view synchronization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetMockNuxtState();
    setActivePinia(createPinia());
    mockSession.value = {
      user: { id: "cand-1", email: "cand1@jobnet.test" },
    };
    mockStatus.value = "authenticated";
    (globalThis as any).useLazyAsyncData = undefined;
    (globalThis as any).useAsyncData = undefined;
    (globalThis as any).clearNuxtData = undefined;
  });

  it("parses separated posts/jobs and unified data payloads cleanly", () => {
    const separated = parseBookmarksResponse(
      {
        posts: [{ uniqueId: "p-1", content: "Hola", likesList: ["cand-1"] }],
        jobs: [{ id: "j-1", title: "Frontend", modalidad: "Remoto" }],
        data: [{ uniqueId: "p-1" }, { id: "j-1" }],
      },
      ["cand-1"],
    );
    expect(separated.posts).toHaveLength(1);
    expect(separated.posts[0]!.isBookmarked).toBe(true);
    expect(separated.posts[0]!.isLiked).toBe(true);
    expect(separated.jobs).toHaveLength(1);
    expect(separated.jobs[0]!.isBookmarked).toBe(true);

    const unified = parseBookmarksResponse(
      {
        data: [
          { PK: "POST#p-2", uniqueId: "p-2", content: "Post" },
          { PK: "VACANCY#j-2", id: "j-2", title: "Backend" },
        ],
      },
      ["cand-1"],
    );
    expect(unified.posts.map((p) => p.uniqueId)).toEqual(["p-2"]);
    expect(unified.jobs.map((j) => j.id)).toEqual(["j-2"]);
  });

  it("builds confirmation dialog copy for posts and jobs", () => {
    const onConfirm = vi.fn();
    const postDialog = getRemoveBookmarkConfirmOptions(
      { uniqueId: "p-1" },
      "post",
      onConfirm,
    );
    expect(postDialog.title).toContain("publicación");
    expect(postDialog.variant).toBe("warning");

    const jobDialog = getRemoveBookmarkConfirmOptions(
      { id: "j-1", title: "DevOps Lead" },
      "job",
      onConfirm,
    );
    expect(jobDialog.title).toContain("vacante");
    expect(jobDialog.message).toContain("DevOps Lead");
  });

  it("removes bookmark immediately from shared lists, clears yellow state, and invalidates caches", async () => {
    const clearSpy = vi.fn();
    (globalThis as any).clearNuxtData = clearSpy;
    mockFetch.mockResolvedValue({ bookmarked: false, bookmarksCount: 0 });

    const { bookmarkedPosts, syncBookmarksFromResponse, removeBookmarkedItem } =
      useSavedBookmarks();

    const userPostCopy: any = {
      uniqueId: "p-shared",
      content: "Publicación guardada",
      bookmarksList: ["cand-1"],
      bookmarksCount: 1,
      isBookmarked: true,
    };

    syncBookmarksFromResponse(
      {
        posts: [
          {
            uniqueId: "p-shared",
            content: "Publicación guardada",
            bookmarksList: ["cand-1"],
            bookmarksCount: 1,
          },
        ],
        jobs: [],
      },
      "cand-1",
      ["cand-1"],
    );

    expect(bookmarkedPosts.value).toHaveLength(1);

    const pendingPromise = removeBookmarkedItem(
      bookmarkedPosts.value[0]!,
      "post",
      {
        userId: "cand-1",
        userIdentifiers: ["cand-1"],
        extraTargets: [userPostCopy],
      },
    );

    // Immediately removed and unmarked before network resolves
    expect(bookmarkedPosts.value).toHaveLength(0);
    expect(userPostCopy.isBookmarked).toBe(false);
    expect(userPostCopy.bookmarked).toBe(false);
    expect(userPostCopy.bookmarksList).toEqual([]);

    await pendingPromise;
    expect(mockFetch).toHaveBeenCalledWith("/api/posts/p-shared/bookmark", {
      method: "POST",
      headers: {
        "x-user-id": "cand-1",
        "x-user-email": "cand1@jobnet.test",
      },
      body: { userUuid: "cand-1", userId: "cand-1" },
    });
    expect(clearSpy).toHaveBeenCalled();
  });

  it("rolls back removal when API request fails", async () => {
    mockFetch.mockRejectedValue(new Error("Server error"));
    const onError = vi.fn();
    const { bookmarkedJobs, syncBookmarksFromResponse, removeBookmarkedItem } =
      useSavedBookmarks();

    syncBookmarksFromResponse(
      {
        posts: [],
        jobs: [
          {
            id: "j-fail",
            title: "QA Engineer",
            bookmarksList: ["cand-1"],
            bookmarksCount: 1,
          },
        ],
      },
      "cand-1",
      ["cand-1"],
    );

    await removeBookmarkedItem(bookmarkedJobs.value[0]!, "job", {
      userId: "cand-1",
      userIdentifiers: ["cand-1"],
      onError,
    });

    expect(onError).toHaveBeenCalled();
    expect(bookmarkedJobs.value).toHaveLength(1);
    expect(bookmarkedJobs.value[0]!.id).toBe("j-fail");
    expect(bookmarkedJobs.value[0]!.isBookmarked).toBe(true);
  });

  it("requires confirmation in candidate Guardados tab and removes from both candidate profile and saved view", async () => {
    mockFetch.mockResolvedValue({ bookmarked: false, bookmarksCount: 0 });
    const mockPostsData = ref({
      data: [
        {
          uniqueId: "p-10",
          content: "Mi post guardado",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
        },
      ],
    });
    const mockBookmarksData = ref({
      posts: [
        {
          uniqueId: "p-10",
          content: "Mi post guardado",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
        },
      ],
      jobs: [
        {
          id: "j-10",
          title: "Vue Developer",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
        },
      ],
    });

    (globalThis as any).useLazyAsyncData = (key: string) => {
      if (key.startsWith("candidate-posts-")) {
        return { data: mockPostsData, pending: ref(false), refresh: vi.fn() };
      }
      return { data: mockBookmarksData, pending: ref(false), refresh: vi.fn() };
    };

    const profileCtx = useCandidateProfile("cand-1");
    const savedState = useSavedBookmarks();

    expect(profileCtx.bookmarkedPosts.value).toHaveLength(1);
    expect(savedState.bookmarkedPosts.value).toHaveLength(1);
    expect(profileCtx.isBookmarked(profileCtx.userPosts.value[0]!)).toBe(true);

    // Switch to Guardados tab and click bookmark on post
    profileCtx.activeTab.value = "bookmarks";
    await profileCtx.toggleBookmark(profileCtx.bookmarkedPosts.value[0]!);

    // Confirmation modal opens; item is NOT removed yet
    expect(profileCtx.isConfirmOpen.value).toBe(true);
    expect(profileCtx.bookmarkedPosts.value).toHaveLength(1);
    expect(savedState.bookmarkedPosts.value).toHaveLength(1);
    expect(mockFetch).not.toHaveBeenCalled();

    // Cancel keeps item and yellow state
    profileCtx.closeConfirm();
    expect(profileCtx.isConfirmOpen.value).toBe(false);
    expect(profileCtx.bookmarkedPosts.value).toHaveLength(1);
    expect(profileCtx.isBookmarked(profileCtx.userPosts.value[0]!)).toBe(true);

    // Re-open and Confirm removal
    await profileCtx.toggleBookmark(profileCtx.bookmarkedPosts.value[0]!);
    await profileCtx.handleConfirm();

    expect(profileCtx.isConfirmOpen.value).toBe(false);
    expect(profileCtx.bookmarkedPosts.value).toHaveLength(0);
    expect(savedState.bookmarkedPosts.value).toHaveLength(0);
    expect(profileCtx.isBookmarked(profileCtx.userPosts.value[0]!)).toBe(false);

    // Also test job confirmation & removal
    await profileCtx.toggleJobBookmark(profileCtx.bookmarkedJobs.value[0]!);
    expect(profileCtx.isConfirmOpen.value).toBe(true);
    await profileCtx.handleConfirm();
    expect(profileCtx.bookmarkedJobs.value).toHaveLength(0);
    expect(savedState.bookmarkedJobs.value).toHaveLength(0);
  });

  it("syncs bookmark removal initiated from saved view back to candidate userPosts", async () => {
    mockFetch.mockResolvedValue({ bookmarked: false, bookmarksCount: 0 });
    const mockPostsData = ref({
      data: [
        {
          uniqueId: "p-20",
          content: "Post en perfil y guardados",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
        },
      ],
    });
    const mockBookmarksData = ref({
      posts: [
        {
          uniqueId: "p-20",
          content: "Post en perfil y guardados",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
        },
      ],
      jobs: [],
    });

    (globalThis as any).useLazyAsyncData = (key: string) => {
      if (key.startsWith("candidate-posts-")) {
        return { data: mockPostsData, pending: ref(false), refresh: vi.fn() };
      }
      return { data: mockBookmarksData, pending: ref(false), refresh: vi.fn() };
    };

    const profileCtx = useCandidateProfile("cand-1");
    const savedState = useSavedBookmarks();

    expect(profileCtx.isBookmarked(profileCtx.userPosts.value[0]!)).toBe(true);

    await savedState.removeBookmarkedItem(
      savedState.bookmarkedPosts.value[0]!,
      "post",
      {
        userId: "cand-1",
        userIdentifiers: ["cand-1"],
      },
    );
    await nextTick();

    expect(savedState.bookmarkedPosts.value).toHaveLength(0);
    expect(profileCtx.bookmarkedPosts.value).toHaveLength(0);
    expect(profileCtx.isBookmarked(profileCtx.userPosts.value[0]!)).toBe(false);
    expect(clearLocalBookmarkState).toBeTypeOf("function");
  });

  it("requires confirmation in company Guardados tab and removes from both company profile and saved view", async () => {
    mockFetch.mockResolvedValue({ bookmarked: false, bookmarksCount: 0 });
    mockSession.value = {
      user: { id: "org-1", email: "org1@jobnet.test" },
    };
    (globalThis as any).useRoute = () => ({
      params: { id: "org-1" },
      query: {},
    });

    const mockProfileData = ref({
      id: "org-1",
      nombre: "Tech Org",
    });
    const mockVacanciesData = ref({
      data: [
        {
          id: "vac-1",
          title: "Backend Node",
          bookmarksList: ["org-1"],
          bookmarksCount: 1,
        },
      ],
    });
    const mockPostsData = ref({
      data: [
        {
          uniqueId: "org-post-1",
          content: "Post empresa",
          bookmarksList: ["org-1"],
          bookmarksCount: 1,
        },
      ],
    });
    const mockBookmarksData = ref({
      posts: [
        {
          uniqueId: "org-post-1",
          content: "Post empresa",
          bookmarksList: ["org-1"],
          bookmarksCount: 1,
        },
      ],
      jobs: [
        {
          id: "vac-1",
          title: "Backend Node",
          bookmarksList: ["org-1"],
          bookmarksCount: 1,
        },
      ],
    });

    (globalThis as any).useLazyAsyncData = (key: string) => {
      if (key.startsWith("company-profile-")) {
        return { data: mockProfileData, pending: ref(false), refresh: vi.fn() };
      }
      if (key.startsWith("company-vacancies-")) {
        return {
          data: mockVacanciesData,
          pending: ref(false),
          refresh: vi.fn(),
        };
      }
      if (key.startsWith("company-posts-")) {
        return { data: mockPostsData, pending: ref(false), refresh: vi.fn() };
      }
      return { data: mockBookmarksData, pending: ref(false), refresh: vi.fn() };
    };

    const companyCtx = useCompanyProfile();
    const savedState = useSavedBookmarks();
    companyCtx.companyTab.value = "bookmarks";

    expect(companyCtx.companyBookmarkedPosts.value).toHaveLength(1);
    expect(companyCtx.companyBookmarkedJobs.value).toHaveLength(1);

    await companyCtx.toggleBookmark(
      companyCtx.companyBookmarkedPosts.value[0]!,
    );
    expect(companyCtx.isConfirmOpen.value).toBe(true);
    await companyCtx.handleConfirm();

    expect(companyCtx.companyBookmarkedPosts.value).toHaveLength(0);
    expect(savedState.bookmarkedPosts.value).toHaveLength(0);
    expect(companyCtx.isBookmarked(companyCtx.companyPosts.value[0]!)).toBe(
      false,
    );

    await companyCtx.toggleJobBookmark(
      companyCtx.companyBookmarkedJobs.value[0]!,
    );
    expect(companyCtx.isConfirmOpen.value).toBe(true);
    await companyCtx.handleConfirm();

    expect(companyCtx.companyBookmarkedJobs.value).toHaveLength(0);
    expect(savedState.bookmarkedJobs.value).toHaveLength(0);
    expect(
      companyCtx.isBookmarked(companyCtx.company.value.vacancies[0]!),
    ).toBe(false);
  });
});
