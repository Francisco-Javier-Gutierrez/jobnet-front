import { clearNuxtData, useAppFeedback, useState } from "#imports";
import type { ConfirmDialogOptions } from "~/composables/useConfirmDialog";
import {
  getItemBookmarksCount,
  getItemLikesCount,
  isItemBookmarked,
  isItemLiked,
  resolveItemId,
  useContentInteractions,
  type ContentItem,
  type ContentKind,
  type ToggleInteractionOptions,
} from "~/composables/useContentInteractions";

export interface LastRemovedBookmarkEvent {
  id: string;
  kind: ContentKind;
  ts: number;
}

export interface ParsedBookmarks {
  posts: ContentItem[];
  jobs: ContentItem[];
}

const BOOKMARK_PAYLOAD_CACHE_PREFIXES = [
  "user-personal-favorites",
  "candidate-bookmarks-",
  "candidate-posts-",
  "company-bookmarks-",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toContentItem(value: unknown): ContentItem {
  return (isRecord(value) ? value : {}) as unknown as ContentItem;
}

/**
 * Invalidates Nuxt asyncData payload caches related to bookmarks across views
 * so client-side navigation never restores stale saved items after removal.
 */
export function clearBookmarkPayloadCaches(): void {
  if (typeof clearNuxtData === "function") {
    clearNuxtData((key: string) =>
      BOOKMARK_PAYLOAD_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix)),
    );
  }
}

function isJobPayloadItem(item: ContentItem): boolean {
  const record = (item || {}) as unknown as Record<string, unknown>;
  return Boolean(
    (record.PK && String(record.PK).startsWith("VACANCY#")) ||
    record.empresaUuid !== undefined ||
    record.modalidad !== undefined ||
    record.salario !== undefined ||
    item?.title !== undefined,
  );
}

function isPostPayloadItem(item: ContentItem): boolean {
  if (isJobPayloadItem(item)) return false;
  const record = (item || {}) as unknown as Record<string, unknown>;
  return Boolean(
    (record.PK && String(record.PK).startsWith("POST#")) ||
    item?.uniqueId !== undefined ||
    item?.content !== undefined,
  );
}

/**
 * Normalizes a saved post or vacancy item with consistent like and bookmark flags.
 */
export function normalizeSavedItem(
  item: ContentItem,
  userIdentifiers: string[] = [],
): ContentItem {
  const bookmarksList = Array.isArray(item?.bookmarksList)
    ? [...item.bookmarksList]
    : [];
  return {
    ...item,
    isLiked: isItemLiked(item, userIdentifiers),
    likesCount: getItemLikesCount(item),
    bookmarksList,
    bookmarksCount: getItemBookmarksCount(item),
    isBookmarked: true,
    bookmarked: true,
  };
}

/**
 * Parses `/profile/:id/bookmarks` responses regardless of whether the backend
 * provides separated `posts`/`jobs` arrays or a unified `data` array.
 */
export function parseBookmarksResponse(
  val: unknown,
  userIdentifiers: string[] = [],
): ParsedBookmarks {
  if (!val || !isRecord(val)) return { posts: [], jobs: [] };

  const explicitPosts = Array.isArray(val.posts) ? val.posts : null;
  const explicitJobs = Array.isArray(val.jobs) ? val.jobs : null;
  const unifiedData = Array.isArray(val.data) ? val.data : null;
  const hasExplicitPosts = explicitPosts !== null;
  const hasExplicitJobs = explicitJobs !== null;
  const hasExplicitBuckets =
    (hasExplicitPosts && explicitPosts.length > 0) ||
    (hasExplicitJobs && explicitJobs.length > 0) ||
    (hasExplicitPosts && hasExplicitJobs && unifiedData === null) ||
    (hasExplicitPosts &&
      hasExplicitJobs &&
      unifiedData !== null &&
      unifiedData.length === 0);

  const rawPosts: ContentItem[] = (
    hasExplicitBuckets
      ? explicitPosts || []
      : unifiedData
        ? unifiedData.filter((entry) => isPostPayloadItem(toContentItem(entry)))
        : explicitPosts || []
  ).map(toContentItem);

  const rawJobs: ContentItem[] = (
    hasExplicitBuckets
      ? explicitJobs || []
      : unifiedData
        ? unifiedData.filter((entry) => isJobPayloadItem(toContentItem(entry)))
        : explicitJobs || []
  ).map(toContentItem);

  return {
    posts: rawPosts.map((p) => normalizeSavedItem(p, userIdentifiers)),
    jobs: rawJobs.map((j) => normalizeSavedItem(j, userIdentifiers)),
  };
}

/**
 * Builds consistent confirmation dialog options when removing an item from saved views.
 */
export function getRemoveBookmarkConfirmOptions(
  item: ContentItem | null | undefined,
  kind: ContentKind,
  onConfirm: () => Promise<void> | void,
): ConfirmDialogOptions {
  const isJob = kind === "job";
  const rawTitle = item && "title" in item ? item.title : undefined;
  const jobLabel = rawTitle ? `"${rawTitle}" ` : "";
  return {
    title: isJob
      ? "¿Quitar vacante de guardados?"
      : "¿Quitar publicación de guardados?",
    message: isJob
      ? `¿Estás seguro de que deseas quitar la vacante ${jobLabel}de tus elementos guardados?`
      : "¿Estás seguro de que deseas quitar esta publicación de tus elementos guardados?",
    confirmText: "Quitar de guardados",
    cancelText: "Cancelar",
    icon: "bookmark_remove",
    variant: "warning",
    onConfirm,
  };
}

/**
 * Strips user bookmark markers from a local item reference without making an API call.
 */
export function clearLocalBookmarkState(
  item: ContentItem | null | undefined,
  userIdentifiers: string[] = [],
): void {
  if (!item) return;
  const lowered = userIdentifiers.map((id) => String(id).toLowerCase());
  const filterList = (list: string[]): string[] =>
    list.filter((entry) => !lowered.includes(String(entry).toLowerCase()));

  const hadBookmark = isItemBookmarked(item, lowered);
  if (Array.isArray(item.bookmarksList)) {
    item.bookmarksList = filterList(item.bookmarksList);
  }
  if (Array.isArray(item.bookmarks)) {
    item.bookmarks = filterList(item.bookmarks);
  }
  if (Array.isArray(item.bookmarkedBy)) {
    item.bookmarkedBy = filterList(item.bookmarkedBy);
  }
  if (Array.isArray(item.savedBy)) {
    item.savedBy = filterList(item.savedBy);
  }
  item.isBookmarked = false;
  item.bookmarked = false;
  if (hadBookmark && typeof item.bookmarksCount === "number") {
    item.bookmarksCount = Math.max(0, item.bookmarksCount - 1);
  }
}

/**
 * Shared reactive bookmarks store and synchronization layer used by both
 * `pages/saved.vue` and `composables/useCandidateProfile.ts` (`pages/candidate/[id].vue`).
 */
export function useSavedBookmarks() {
  const bookmarkedPosts = useState<ContentItem[]>(
    "saved-bookmarked-posts",
    () => [],
  );
  const bookmarkedJobs = useState<ContentItem[]>(
    "saved-bookmarked-jobs",
    () => [],
  );
  const ownerIdState = useState<string>("saved-bookmarks-owner-id", () => "");
  const pendingRemovalKeys = useState<string[]>(
    "saved-bookmarks-pending-removals",
    () => [],
  );
  const lastRemovedBookmark = useState<LastRemovedBookmarkEvent | null>(
    "saved-bookmarks-last-removed",
    () => null,
  );

  const { toggleBookmark: toggleSharedBookmark } = useContentInteractions();

  const getBookmarkKey = (item: ContentItem, kind: ContentKind) =>
    `${kind}:${resolveItemId(item, kind)}`;

  const syncBookmarksFromResponse = (
    val: unknown,
    ownerUserId: string,
    userIdentifiers: string[] = [],
  ) => {
    if (
      ownerUserId &&
      ownerIdState.value &&
      ownerIdState.value !== ownerUserId
    ) {
      bookmarkedPosts.value = [];
      bookmarkedJobs.value = [];
      pendingRemovalKeys.value = [];
    }
    if (ownerUserId) {
      ownerIdState.value = ownerUserId;
    }

    const { posts, jobs } = parseBookmarksResponse(val, userIdentifiers);
    const pendingSet = new Set(pendingRemovalKeys.value);

    bookmarkedPosts.value = posts.filter(
      (p) => !pendingSet.has(getBookmarkKey(p, "post")),
    );
    bookmarkedJobs.value = jobs.filter(
      (j) => !pendingSet.has(getBookmarkKey(j, "job")),
    );
  };

  const addBookmarkedItem = (
    item: ContentItem,
    kind: ContentKind,
    userIdentifiers: string[] = [],
  ) => {
    const itemId = resolveItemId(item, kind);
    if (!itemId) return;

    const listRef = kind === "job" ? bookmarkedJobs : bookmarkedPosts;
    const exists = listRef.value.some(
      (entry) => resolveItemId(entry, kind) === itemId,
    );
    if (!exists) {
      listRef.value.unshift(normalizeSavedItem(item, userIdentifiers));
    }
    clearBookmarkPayloadCaches();
  };

  const removeBookmarkedItem = async (
    item: ContentItem,
    kind: ContentKind,
    options: ToggleInteractionOptions = {},
  ) => {
    const itemId = resolveItemId(item, kind);
    if (!itemId) return;

    const key = `${kind}:${itemId}`;
    const listRef = kind === "job" ? bookmarkedJobs : bookmarkedPosts;
    const removedIdx = listRef.value.findIndex(
      (entry) => resolveItemId(entry, kind) === itemId,
    );
    const listMatch: ContentItem | null =
      removedIdx !== -1 ? (listRef.value[removedIdx] ?? null) : null;

    if (!pendingRemovalKeys.value.includes(key)) {
      pendingRemovalKeys.value = [...pendingRemovalKeys.value, key];
    }

    // Immediate removal from shared saved lists across views
    if (removedIdx !== -1) {
      listRef.value.splice(removedIdx, 1);
    }

    // Ensure toggleSharedBookmark treats an item coming from Saved as bookmarked
    if (!isItemBookmarked(item, options.userIdentifiers || [])) {
      item.isBookmarked = true;
      item.bookmarked = true;
    }
    if (
      listMatch &&
      !isItemBookmarked(listMatch, options.userIdentifiers || [])
    ) {
      listMatch.isBookmarked = true;
      listMatch.bookmarked = true;
    }

    lastRemovedBookmark.value = { id: itemId, kind, ts: Date.now() };

    const mergedTargets = Array.from(
      new Set<ContentItem>(
        [...(options.extraTargets || []), listMatch].filter(
          (entry): entry is ContentItem => entry !== null && Boolean(entry),
        ),
      ),
    );

    const clearPending = () => {
      pendingRemovalKeys.value = pendingRemovalKeys.value.filter(
        (k) => k !== key,
      );
    };

    const notifyError = () => {
      try {
        useAppFeedback().showError(
          "Error al quitar guardado",
          "No se pudo quitar el elemento de tus guardados. Inténtalo de nuevo.",
        );
      } catch {
        // Ignore if Pinia feedback store is unavailable in isolated unit tests
      }
    };

    await toggleSharedBookmark(item, kind, {
      ...options,
      extraTargets: mergedTargets,
      onSuccess: (res, target) => {
        clearPending();
        clearBookmarkPayloadCaches();
        options.onSuccess?.(res, target);
      },
      onError: (err, target) => {
        clearPending();
        if (listMatch) {
          const alreadyBack = listRef.value.some(
            (entry) => resolveItemId(entry, kind) === itemId,
          );
          if (!alreadyBack) {
            const insertAt = Math.min(
              Math.max(0, removedIdx),
              listRef.value.length,
            );
            listRef.value.splice(insertAt, 0, listMatch);
          }
        }
        notifyError();
        options.onError?.(err, target);
      },
    });
  };

  const resetSavedBookmarks = () => {
    bookmarkedPosts.value = [];
    bookmarkedJobs.value = [];
    ownerIdState.value = "";
    pendingRemovalKeys.value = [];
    lastRemovedBookmark.value = null;
  };

  return {
    bookmarkedPosts,
    bookmarkedJobs,
    ownerIdState,
    pendingRemovalKeys,
    lastRemovedBookmark,
    syncBookmarksFromResponse,
    addBookmarkedItem,
    removeBookmarkedItem,
    resetSavedBookmarks,
  };
}
