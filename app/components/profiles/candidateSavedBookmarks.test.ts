import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { resetMockNuxtState } from "../../../test/mocks/imports";
import CandidateActivityTabs from "./CandidateActivityTabs.vue";
import SavedPage from "../../pages/saved.vue";
import PostCard from "../PostCard.vue";
import JobCard from "../jobs/JobCard.vue";
import AppInteractionBar from "../common/AppInteractionBar.vue";
import AppConfirmModal from "../common/AppConfirmModal.vue";
import AppModal from "../common/AppModal.vue";
import { useContentInteractions } from "../../composables/useContentInteractions";
import { useSavedBookmarks } from "../../composables/useSavedBookmarks";
import { useConfirmDialog } from "../../composables/useConfirmDialog";
import { useCandidateProfile } from "../../composables/useCandidateProfile";
import { useCvInteraction } from "../../composables/useCvInteraction";
import { formatTime } from "../../utils/formatters";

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
(globalThis as any).useProtectedAction = () => ({
  openProtectedModal: vi.fn(),
});
(globalThis as any).useContentInteractions = useContentInteractions;
(globalThis as any).useSavedBookmarks = useSavedBookmarks;
(globalThis as any).useConfirmDialog = useConfirmDialog;
(globalThis as any).useCvInteraction = useCvInteraction;
(globalThis as any).useRouter = () => ({ push: vi.fn(), replace: vi.fn() });
(globalThis as any).useRoute = () => ({ params: { id: "cand-1" }, query: {} });
(globalThis as any).useShare = () => ({
  sharePost: vi.fn(),
  shareJob: vi.fn(),
});
(globalThis as any).formatTime = formatTime;

const sharedGlobalConfig = {
  components: {
    PostCard,
    JobCard,
    AppInteractionBar,
    AppConfirmModal,
    AppModal,
  },
  stubs: {
    Teleport: true,
    Transition: false,
    NuxtLink: { template: "<a><slot /></a>" },
    AppSkeletonLoader: true,
    AppDocumentViewer: true,
    ReportModal: true,
  },
  mocks: {
    $router: { push: vi.fn(), replace: vi.fn() },
    formatTime,
  },
};

describe("Guardados en Perfil de Candidato y Página /saved", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetMockNuxtState();
    setActivePinia(createPinia());
    mockSession.value = {
      user: { id: "cand-1", email: "cand1@jobnet.test" },
    };
    mockStatus.value = "authenticated";
    (globalThis as any).useLazyAsyncData = undefined;
  });

  it("no deja el botón amarillo al quitar guardado en CandidateActivityTabs y elimina el elemento de inmediato", async () => {
    mockFetch.mockResolvedValue({ bookmarked: false, bookmarksCount: 0 });
    const mockPostsData = ref({
      data: [
        {
          uniqueId: "post-1",
          author: "Ana Candidata",
          content: "Publicación de prueba",
          createdAt: "2026-10-14T10:00:00Z",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
          likesList: [],
          comments: [],
        },
      ],
    });
    const mockBookmarksData = ref({
      posts: [
        {
          uniqueId: "post-1",
          author: "Ana Candidata",
          content: "Publicación de prueba",
          createdAt: "2026-10-14T10:00:00Z",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
          likesList: [],
          comments: [],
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

    const profile = useCandidateProfile("cand-1");
    profile.activeTab.value = "bookmarks";

    const wrapper = mount(CandidateActivityTabs, {
      props: {
        userPosts: profile.userPosts.value,
        bookmarkedPosts: profile.bookmarkedPosts.value,
        bookmarkedJobs: profile.bookmarkedJobs.value,
        loadingPosts: false,
        authData: mockSession.value,
        modelValue: profile.activeTab.value,
        isOwner: true,
        isBookmarked: profile.isBookmarked,
      },
      global: sharedGlobalConfig,
    });

    // Initially in Guardados tab, the PostCard bookmark button is amber/yellow
    const savedPostCard = wrapper.findComponent(PostCard);
    expect(savedPostCard.exists()).toBe(true);
    const bmButton = savedPostCard
      .findAll("button")
      .find((b) => b.text().includes("bookmark"));
    expect(bmButton).toBeTruthy();
    expect(bmButton!.classes()).toContain("text-amber-500");

    // Trigger bookmark removal via composable confirmation
    await profile.toggleBookmark(
      profile.bookmarkedPosts.value[0] as unknown as Record<string, unknown>,
    );
    expect(profile.isConfirmOpen.value).toBe(true);

    // Confirm removal
    await profile.handleConfirm();
    await wrapper.setProps({
      userPosts: profile.userPosts.value,
      bookmarkedPosts: profile.bookmarkedPosts.value,
      bookmarkedJobs: profile.bookmarkedJobs.value,
      modelValue: "bookmarks",
    });

    // Card is immediately gone from Guardados
    expect(wrapper.findAllComponents(PostCard)).toHaveLength(0);

    // Switch to Mis publicaciones tab and confirm icon is no longer yellow
    await wrapper.setProps({ modelValue: "posts" });
    const postCard = wrapper.findComponent(PostCard);
    expect(postCard.exists()).toBe(true);
    const postBmButton = postCard
      .findAll("button")
      .find((b) => b.text().includes("bookmark"));
    expect(postBmButton).toBeTruthy();
    expect(postBmButton!.classes()).not.toContain("text-amber-500");
    expect(postBmButton!.text()).toContain("bookmark_border");
  });

  it("muestra ventana de confirmación en /saved y elimina de inmediato de ambas vistas al confirmar", async () => {
    mockFetch.mockResolvedValue({ bookmarked: false, bookmarksCount: 0 });
    const mockBookmarksData = ref({
      posts: [
        {
          uniqueId: "post-saved-1",
          author: "Carlos Dev",
          content: "Artículo guardado",
          createdAt: "2026-10-14T10:00:00Z",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
          likesList: [],
          comments: [],
        },
      ],
      jobs: [
        {
          id: "job-saved-1",
          title: "Senior Nuxt Engineer",
          company: "JobNet Tech",
          bookmarksList: ["cand-1"],
          bookmarksCount: 1,
          likesList: [],
        },
      ],
    });

    (globalThis as any).useLazyAsyncData = () => ({
      data: mockBookmarksData,
      pending: ref(false),
      refresh: vi.fn(),
    });

    const savedWrapper = mount(SavedPage, {
      global: sharedGlobalConfig,
    });

    const savedState = useSavedBookmarks();
    expect(savedWrapper.findAllComponents(PostCard)).toHaveLength(1);
    expect(savedWrapper.findAllComponents(JobCard)).toHaveLength(1);

    // Bookmark button on PostCard is initially yellow
    const postCard = savedWrapper.findComponent(PostCard);
    const bmBtn = postCard
      .findAll("button")
      .find((b) => b.text().includes("bookmark"));
    expect(bmBtn).toBeTruthy();
    expect(bmBtn!.classes()).toContain("text-amber-500");

    // Click bookmark on PostCard -> opens AppConfirmModal, does NOT remove yet
    await bmBtn!.trigger("click");
    const confirmModal = savedWrapper.findComponent(AppConfirmModal);
    expect(confirmModal.props("modelValue")).toBe(true);
    expect(confirmModal.text()).toContain("¿Quitar publicación de guardados?");
    expect(savedWrapper.findAllComponents(PostCard)).toHaveLength(1);

    // Click Cancelar -> closes modal and keeps post
    const cancelBtn = confirmModal
      .findAll("button")
      .find((b) => b.text().includes("Cancelar"));
    await cancelBtn!.trigger("click");
    expect(confirmModal.props("modelValue")).toBe(false);
    expect(savedWrapper.findAllComponents(PostCard)).toHaveLength(1);
    expect(savedState.bookmarkedPosts.value).toHaveLength(1);

    // Click bookmark again and Confirm removal
    await bmBtn!.trigger("click");
    const confirmBtn = confirmModal
      .findAll("button")
      .find((b) => b.text().includes("Quitar de guardados"));
    await confirmBtn!.trigger("click");
    await new Promise((r) => setTimeout(r, 0));

    // Immediately removed from /saved AND from shared state (candidate profile view)
    expect(savedWrapper.findAllComponents(PostCard)).toHaveLength(0);
    expect(savedState.bookmarkedPosts.value).toHaveLength(0);
    expect(mockFetch).toHaveBeenCalledWith("/api/posts/post-saved-1/bookmark", {
      method: "POST",
      headers: {
        "x-user-id": "cand-1",
        "x-user-email": "cand1@jobnet.test",
      },
      body: { userUuid: "cand-1", userId: "cand-1" },
    });
  });
});
