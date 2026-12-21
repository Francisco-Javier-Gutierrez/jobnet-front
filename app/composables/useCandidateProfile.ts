import {
  useRoute,
  useRuntimeConfig,
  useAuth,
  useAsyncData,
  useLazyAsyncData,
  useShare,
} from "#imports";
import type { CandidateProfile } from "~/types";
import { useCvInteraction } from "~/composables/useCvInteraction";
import { useConfirmDialog } from "~/composables/useConfirmDialog";
import { useS3Upload } from "~/composables/useS3Upload";
import { getAuthHeaders } from "~/composables/useApiClient";
import {
  isItemBookmarked,
  resolveItemId,
  useContentInteractions,
  type ContentItem,
} from "~/composables/useContentInteractions";
import {
  clearLocalBookmarkState,
  getRemoveBookmarkConfirmOptions,
  useSavedBookmarks,
} from "~/composables/useSavedBookmarks";
import { extractApiErrorMessage } from "~/utils/apiError";

type ContentInput = string | Record<string, unknown> | ContentItem;

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function asContentItem(value: unknown): ContentItem {
  return value as unknown as ContentItem;
}

export function useCandidateProfile(candidateIdParam?: string) {
  const route = useRoute();
  const candidateId = candidateIdParam || (route.params.id as string);
  const { data: authData } = useAuth();
  const config = useRuntimeConfig();
  const { sharePost, shareJob } = useShare();

  const defaultAvatar =
    "https://ui-avatars.com/api/?name=User&background=6366f1&color=fff&size=128";

  // --- State ---
  const loading = ref(true);
  const error = ref(false);
  const errorMessage = ref("");
  const profile = ref<CandidateProfile>({});

  // Doc Viewer State
  const selectedDocUrl = ref("");
  const selectedDocTitle = ref("");
  const showDocViewer = ref(false);

  const openDocViewer = async (url: string, title: string) => {
    let resolvedUrl = url;
    if (url) {
      const { getSecureViewUrl } = useS3Upload();
      resolvedUrl = (await getSecureViewUrl(url).catch(() => url)) || url;
    }
    selectedDocUrl.value = resolvedUrl;
    selectedDocTitle.value = title;
    showDocViewer.value = true;

    if (
      !isOwner.value &&
      (title.toLowerCase().includes("cv") ||
        title.toLowerCase().includes("curriculum"))
    ) {
      const { notifyCvInteraction } = useCvInteraction();
      notifyCvInteraction(candidateId, { action: "VIEW" });
    }
  };

  // --- Ownership Check ---
  const isOwner = computed(() => {
    const user = authData.value?.user;
    if (!user) return false;
    const uid = user.id ? String(user.id).toLowerCase() : "";
    const uemail = user.email ? String(user.email).toLowerCase() : "";
    const candIdLower = String(candidateId || "").toLowerCase();
    const profId = profile.value.id
      ? String(profile.value.id).toLowerCase()
      : "";
    const profEmail = profile.value.email
      ? String(profile.value.email).toLowerCase()
      : "";
    const profUuid = profile.value.usuarioUuid
      ? String(profile.value.usuarioUuid).toLowerCase()
      : "";

    return (
      (uid && uid === candIdLower) ||
      (uemail && uemail === candIdLower) ||
      (profId && uid === profId) ||
      (profUuid && uid === profUuid) ||
      (profEmail && uemail === profEmail)
    );
  });

  // --- Computed from profile data ---
  const locationText = computed(() => {
    const loc = profile.value.ubicacion;
    if (!loc) return "";
    if (typeof loc === "string") return loc;
    return [loc.city, loc.pais].filter(Boolean).join(", ") || "";
  });

  const skills = computed<string[]>(() => {
    return profile.value.habilidades || [];
  });

  const sectors = computed<string[]>(() => {
    return profile.value.sectores || [];
  });

  const webLinks = computed(() => {
    const result: Array<{ name: string; url: string; icon: string }> = [];
    const linksArray = profile.value.links;
    const linksObj = profile.value.enlacesWeb;

    if (Array.isArray(linksArray) && linksArray.length > 0) {
      linksArray.forEach((item) => {
        const name = item.label || item.nombre || "Enlace Web";
        const url = item.url;
        if (url) {
          result.push({ name, url, icon: getWebLinkIcon(name + " " + url) });
        }
      });
    } else if (linksObj && typeof linksObj === "object") {
      Object.entries(linksObj).forEach(([name, url]) => {
        if (url) {
          result.push({
            name,
            url: url as string,
            icon: getWebLinkIcon(name + " " + url),
          });
        }
      });
    }
    return result;
  });

  const documents = computed(() => {
    const docs: Array<{
      name: string;
      meta: string;
      type: string;
      url: string;
      esEnlaceExterno?: boolean;
    }> = [];

    // Primary CV
    if (profile.value.cvUrl) {
      docs.push({
        name: profile.value.cvFileName || "Curriculum Vitae Principal",
        meta: "CV Principal",
        type: "pdf",
        url: profile.value.cvUrl,
      });
    }

    // Additional documents
    const rawDocs: unknown =
      profile.value.documentosAdicionales ||
      profile.value.documentosProfesionales;
    if (Array.isArray(rawDocs) && rawDocs.length > 0) {
      rawDocs.forEach((entry: unknown) => {
        if (entry) {
          const isStringEntry = typeof entry === "string";
          const d = isStringEntry ? {} : asRecord(entry);
          const url = isStringEntry ? entry : asString(d.url);
          const name = isStringEntry
            ? "Documento Adicional"
            : asString(d.name) || asString(d.nombre) || "Documento Adicional";
          if (url) {
            const isExternalLink =
              d.esEnlaceExterno === true ||
              d.type === "link" ||
              (!url.includes(".pdf") && url.startsWith("http"));
            const isPdf =
              !isExternalLink &&
              ((!isStringEntry && d.type === "pdf") ||
                (url && url.toLowerCase().includes(".pdf")));

            let meta = "Documento";
            const institucion = asString(d.institucion);
            if (isExternalLink) {
              meta = institucion
                ? `Credencial Verificable · ${institucion}`
                : "Enlace Externo Verificable";
            } else if (d.tipoDocumento) {
              const typeLabels: Record<string, string> = {
                CERTIFICACION: "Certificación PDF",
                DIPLOMA: "Diploma PDF",
                CONSTANCIA: "Constancia PDF",
                OTRO: "Documento PDF",
              };
              meta = typeLabels[String(d.tipoDocumento)] || "Documento PDF";
            } else {
              meta = isPdf ? "Documento PDF" : "Archivo Adjunto";
            }

            docs.push({
              name,
              meta,
              type: isExternalLink ? "link" : isPdf ? "pdf" : "image",
              url,
              esEnlaceExterno: isExternalLink,
            });
          }
        }
      });
    } else if (
      rawDocs &&
      typeof rawDocs === "object" &&
      !Array.isArray(rawDocs)
    ) {
      for (const [name, doc] of Object.entries(asRecord(rawDocs))) {
        const url = typeof doc === "string" ? doc : asString(asRecord(doc).url);
        if (url) {
          const isPdf = url.includes(".pdf");
          docs.push({
            name,
            meta: isPdf ? "Documento PDF" : "Archivo Adjunto",
            type: isPdf ? "pdf" : "image",
            url,
          });
        }
      }
    }

    return docs;
  });

  function getWebLinkIcon(name: string): string {
    const lower = name.toLowerCase();
    if (lower.includes("github")) return "code";
    if (lower.includes("portfolio")) return "language";
    if (lower.includes("linkedin")) return "link";
    return "link";
  }

  // --- Fetch Profile ---
  async function fetchProfile() {
    loading.value = true;
    error.value = false;
    errorMessage.value = "";

    try {
      const { data, error: fetchError } = await useAsyncData(
        `candidate-profile-${candidateId}`,
        () =>
          $fetch<Record<string, unknown>>(
            `${config.public.apiUrl}/profile/${candidateId}`,
          ),
      );

      if (fetchError.value) {
        throw fetchError.value;
      }

      const parsedData =
        typeof data.value === "string" ? JSON.parse(data.value) : data.value;

      if (!parsedData) {
        throw new Error("Perfil no encontrado");
      }

      profile.value = parsedData;
    } catch (e) {
      error.value = true;
      errorMessage.value = extractApiErrorMessage(
        e,
        "Ocurrió un error al cargar el perfil. Por favor, inténtalo de nuevo.",
      );
    } finally {
      loading.value = false;
    }
  }

  async function refreshProfile() {
    await fetchProfile();
  }

  // --- Posts & Bookmarks Tab State ---
  const activeTab = ref<"posts" | "bookmarks">("posts");
  const allUserPosts = ref<Record<string, unknown>[]>([]);

  const { data: postsData, pending: postsPending } = useLazyAsyncData(
    `candidate-posts-${candidateId}`,
    () =>
      $fetch(`${config.public.apiUrl}/profile/${candidateId}/posts`)
        .then((res) => (typeof res === "string" ? JSON.parse(res) : res))
        .catch(() => ({ data: [] })),
  );

  const {
    bookmarkedPosts: sharedBookmarkedPosts,
    bookmarkedJobs: sharedBookmarkedJobs,
    lastRemovedBookmark,
    syncBookmarksFromResponse,
    addBookmarkedItem,
    removeBookmarkedItem,
  } = useSavedBookmarks();

  const {
    isOpen: isConfirmOpen,
    isConfirming,
    title: confirmTitle,
    message: confirmMessage,
    confirmText: confirmConfirmText,
    cancelText: confirmCancelText,
    icon: confirmIcon,
    variant: confirmVariant,
    openConfirm,
    closeConfirm,
    handleConfirm,
  } = useConfirmDialog();

  const currentUserId = computed(() => {
    const user = authData.value?.user;
    return user?.id || user?.email || "";
  });

  const effectiveBookmarkUserId = computed(() => {
    if (isOwner.value && currentUserId.value) return currentUserId.value;
    return candidateId;
  });

  const {
    getUserIdentifiers,
    toggleLike: toggleSharedLike,
    toggleBookmark: toggleSharedBookmark,
  } = useContentInteractions();

  const bookmarkUserIdentifiers = computed(() => {
    const extras = [
      candidateId,
      profile.value.id,
      profile.value.usuarioUuid,
      profile.value.email,
    ]
      .filter(Boolean)
      .map(String);
    return getUserIdentifiers(currentUserId.value, extras);
  });

  const {
    data: bookmarksData,
    pending: bookmarksPending,
    refresh: refreshBookmarks,
  } = useLazyAsyncData(
    `candidate-bookmarks-${candidateId}`,
    () => {
      // Directiva de privacidad: los elementos guardados solo son accesibles por el propio usuario
      if (!isOwner.value || !currentUserId.value) {
        return Promise.resolve({ data: [], posts: [], jobs: [] });
      }
      const targetId = effectiveBookmarkUserId.value;
      const uid = currentUserId.value;
      return $fetch(
        `/api/profile/${encodeURIComponent(targetId)}/bookmarks?userId=${encodeURIComponent(uid)}`,
        {
          headers: getAuthHeaders(uid ? { "x-user-id": uid } : undefined),
        },
      )
        .then((res) => (typeof res === "string" ? JSON.parse(res) : res))
        .catch(() => ({ data: [], posts: [], jobs: [] }));
    },
    { watch: [isOwner, effectiveBookmarkUserId] },
  );

  watch([isOwner, currentUserId], ([owner, uid]) => {
    if (owner && uid) {
      refreshBookmarks();
    }
  });

  watch(
    postsData,
    (val) => {
      const data = asRecord(val).data;
      if (Array.isArray(data)) {
        allUserPosts.value = data as Record<string, unknown>[];
      }
    },
    { immediate: true },
  );

  watch(
    [bookmarksData, isOwner],
    ([val, owner]) => {
      if (owner && val) {
        syncBookmarksFromResponse(
          val,
          effectiveBookmarkUserId.value,
          bookmarkUserIdentifiers.value,
        );
      }
    },
    { immediate: true },
  );

  watch(lastRemovedBookmark, (removed) => {
    if (!removed || removed.kind !== "post") return;
    const match = allUserPosts.value.find(
      (p) => resolveItemId(p, "post") === removed.id,
    );
    if (match) {
      clearLocalBookmarkState(match, bookmarkUserIdentifiers.value);
    }
  });

  const loadingPosts = computed(
    () => postsPending.value || bookmarksPending.value,
  );
  const userPosts = computed(() => allUserPosts.value);
  const bookmarkedPosts = computed(() =>
    isOwner.value ? sharedBookmarkedPosts.value : [],
  );
  const bookmarkedJobs = computed(() =>
    isOwner.value ? sharedBookmarkedJobs.value : [],
  );

  const isBookmarked = (item: Record<string, unknown> | ContentItem) => {
    return isItemBookmarked(asContentItem(item), bookmarkUserIdentifiers.value);
  };

  const toggleLike = async (itemOrId: ContentInput) => {
    const post =
      typeof itemOrId === "string"
        ? allUserPosts.value.find(
            (p) => p.uniqueId === itemOrId || p.id === itemOrId,
          ) ||
          sharedBookmarkedPosts.value.find(
            (p) => p.uniqueId === itemOrId || p.id === itemOrId,
          )
        : itemOrId;

    if (!post) return;
    await toggleSharedLike(asContentItem(post), "post");
  };

  const executeBookmarkRemoval = async (
    item: ContentInput,
    kind: "post" | "job",
    extraTargets: ContentItem[],
    uid: string,
  ) => {
    await removeBookmarkedItem(asContentItem(item), kind, {
      userId: uid,
      userIdentifiers: bookmarkUserIdentifiers.value,
      extraTargets,
    });
  };

  const toggleBookmark = async (itemOrId: ContentInput) => {
    const targetId =
      typeof itemOrId === "string"
        ? itemOrId
        : resolveItemId(asContentItem(itemOrId), "post");

    const matchingUserPost = allUserPosts.value.find(
      (p) => resolveItemId(asContentItem(p), "post") === targetId,
    );
    const matchingBookmarkedPost = sharedBookmarkedPosts.value.find(
      (p) => resolveItemId(asContentItem(p), "post") === targetId,
    );
    const post =
      typeof itemOrId === "string"
        ? matchingUserPost || matchingBookmarkedPost
        : itemOrId;

    if (!post) return;
    const uid = currentUserId.value || candidateId;
    if (!uid) return;

    const extraTargets: ContentItem[] = [
      matchingUserPost,
      matchingBookmarkedPost,
    ]
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .map(asContentItem);
    const currentlyBookmarked =
      isBookmarked(post) || Boolean(matchingBookmarkedPost);

    if (activeTab.value === "bookmarks" && currentlyBookmarked) {
      openConfirm(
        getRemoveBookmarkConfirmOptions(
          asContentItem(post),
          "post",
          async () => {
            await executeBookmarkRemoval(post, "post", extraTargets, uid);
          },
        ),
      );
      return;
    }

    if (currentlyBookmarked) {
      await executeBookmarkRemoval(post, "post", extraTargets, uid);
      return;
    }

    const contentPost = asContentItem(post);
    await toggleSharedBookmark(contentPost, "post", {
      userId: uid,
      userIdentifiers: bookmarkUserIdentifiers.value,
      extraTargets,
      onSuccess: () => {
        if (contentPost.isBookmarked) {
          addBookmarkedItem(contentPost, "post", bookmarkUserIdentifiers.value);
        }
      },
    });
  };

  const toggleJobBookmark = async (itemOrJob: ContentInput) => {
    const uid = currentUserId.value || candidateId;
    if (!uid) return;
    const targetId =
      typeof itemOrJob === "string"
        ? itemOrJob
        : resolveItemId(asContentItem(itemOrJob), "job");
    const matchingBookmarkedJob = sharedBookmarkedJobs.value.find(
      (j) => resolveItemId(asContentItem(j), "job") === targetId,
    );
    const job =
      typeof itemOrJob === "string" ? matchingBookmarkedJob : itemOrJob;

    if (!job) return;
    const extraTargets: ContentItem[] = [matchingBookmarkedJob]
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .map(asContentItem);
    const currentlyBookmarked =
      isBookmarked(job) || Boolean(matchingBookmarkedJob);

    if (activeTab.value === "bookmarks" && currentlyBookmarked) {
      openConfirm(
        getRemoveBookmarkConfirmOptions(asContentItem(job), "job", async () => {
          await executeBookmarkRemoval(job, "job", extraTargets, uid);
        }),
      );
      return;
    }

    if (currentlyBookmarked) {
      await executeBookmarkRemoval(job, "job", extraTargets, uid);
      return;
    }

    const contentJob = asContentItem(job);
    await toggleSharedBookmark(contentJob, "job", {
      userId: uid,
      userIdentifiers: bookmarkUserIdentifiers.value,
      extraTargets,
      onSuccess: () => {
        if (contentJob.isBookmarked) {
          addBookmarkedItem(contentJob, "job", bookmarkUserIdentifiers.value);
        }
      },
    });
  };

  const toggleJobLike = async (job: Record<string, unknown> | ContentItem) => {
    const uid = currentUserId.value || candidateId;
    if (!uid) return;
    await toggleSharedLike(asContentItem(job), "job", { userId: uid });
  };

  return {
    candidateId,
    loading,
    error,
    errorMessage,
    profile,
    defaultAvatar,
    locationText,
    skills,
    sectors,
    webLinks,
    documents,
    isOwner,
    fetchProfile,
    refreshProfile,
    selectedDocUrl,
    selectedDocTitle,
    showDocViewer,
    openDocViewer,
    activeTab,
    loadingPosts,
    userPosts,
    bookmarkedPosts,
    bookmarkedJobs,
    toggleLike,
    toggleBookmark,
    toggleJobLike,
    toggleJobBookmark,
    isBookmarked,
    sharePost,
    shareJob,
    authData,
    isConfirmOpen,
    isConfirming,
    confirmTitle,
    confirmMessage,
    confirmConfirmText,
    confirmCancelText,
    confirmIcon,
    confirmVariant,
    closeConfirm,
    handleConfirm,
  };
}
