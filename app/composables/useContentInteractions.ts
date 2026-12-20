import { useAuth, clearNuxtData } from "#imports";
import { getAuthHeaders } from "~/composables/useApiClient";
import type { Job, Post } from "~/types";

export type ContentKind = "post" | "job";

/**
 * Campos de interacción social que comparten publicaciones y vacantes.
 * El backend los expone con distintos alias históricos; se modelan todos como
 * opcionales para que las utilidades puedan normalizarlos sin `any`.
 */
export interface ContentInteractionFields {
  id?: string;
  uniqueId?: string;
  title?: string;
  isVacancy?: boolean;
  tipo?: string;
  type?: string;
  liked?: boolean;
  isLiked?: boolean;
  likes?: number;
  likesCount?: number;
  likesList?: string[];
  likedBy?: string[];
  likes_list?: string[];
  bookmarked?: boolean;
  isBookmarked?: boolean;
  bookmarks?: string[];
  bookmarksList?: string[];
  bookmarkedBy?: string[];
  savedBy?: string[];
  bookmarksCount?: number;
  comments?: unknown[];
  commentsCount?: number;
}

export type ContentItem = (Job | Post) & ContentInteractionFields;

export interface InteractionResponse {
  likesList?: string[];
  liked?: boolean;
  likesCount?: number;
  bookmarksList?: string[];
  bookmarked?: boolean;
  bookmarksCount?: number;
}

export interface ToggleInteractionOptions {
  userId?: string;
  userIdentifiers?: string[];
  extraTargets?: ContentItem[];
  onUnauthenticated?: () => void;
  onSuccess?: (res: InteractionResponse, item: ContentItem) => void;
  onError?: (err: unknown, item: ContentItem) => void;
}

interface AuthUserLike {
  id?: string;
  email?: string | null;
}

/**
 * Resolves the canonical item ID for posts (`uniqueId || id`) and jobs (`id || uniqueId`).
 */
export function resolveItemId(
  item: ContentItem | null | undefined,
  kind: ContentKind,
): string {
  if (!item) return "";
  if (kind === "job") return String(item.id || item.uniqueId || "");
  return String(item.uniqueId || item.id || "");
}

/**
 * Infers whether an arbitrary feed item is a job/vacancy or a community post.
 */
export function inferContentKind(item: ContentItem): ContentKind {
  if (item?.isVacancy || item?.tipo === "VACANTE" || item?.type === "VACANCY") {
    return "job";
  }
  return "post";
}

function collectUserIdentifiers(
  authUser: AuthUserLike | null | undefined,
  passedUserId?: string,
  extra?: string[],
): string[] {
  const ids = new Set<string>();
  const add = (val: unknown) => {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      ids.add(String(val).toLowerCase());
    }
  };
  add(passedUserId);
  add(authUser?.id);
  add(authUser?.email);
  extra?.forEach(add);
  return Array.from(ids);
}

function matchesAnyUser(list: unknown, identifiers: string[]): boolean {
  if (!Array.isArray(list) || list.length === 0 || identifiers.length === 0) {
    return false;
  }
  return list.some((entry: unknown) =>
    identifiers.includes(String(entry).toLowerCase()),
  );
}

/**
 * Standardized check for whether a post or job is liked by the current user.
 */
export function isItemLiked(
  item: ContentItem | null | undefined,
  userIdentifiers: string[] = [],
): boolean {
  if (!item) return false;
  const list = item.likesList || item.likedBy || item.likes_list || [];
  if (matchesAnyUser(list, userIdentifiers)) return true;
  return Boolean(item.isLiked || item.liked);
}

/**
 * Standardized check for whether a post or job is bookmarked by the current user.
 */
export function isItemBookmarked(
  item: ContentItem | null | undefined,
  userIdentifiers: string[] = [],
): boolean {
  if (!item) return false;
  const list =
    item.bookmarksList ||
    item.bookmarkedBy ||
    item.savedBy ||
    item.bookmarks ||
    [];
  if (matchesAnyUser(list, userIdentifiers)) return true;
  return Boolean(item.isBookmarked || item.bookmarked);
}

/**
 * Standardized likes count resolution prioritizing explicit numeric counters,
 * falling back to list length.
 */
export function getItemLikesCount(
  item: ContentItem | null | undefined,
): number {
  if (!item) return 0;
  if (typeof item.likesCount === "number") return item.likesCount;
  if (typeof item.likes === "number") return item.likes;
  if (Array.isArray(item.likesList)) return item.likesList.length;
  if (Array.isArray(item.likedBy)) return item.likedBy.length;
  return 0;
}

/**
 * Standardized bookmarks count resolution.
 */
export function getItemBookmarksCount(
  item: ContentItem | null | undefined,
): number {
  if (!item) return 0;
  const list =
    item.bookmarksList || item.bookmarkedBy || item.savedBy || item.bookmarks;
  if (Array.isArray(list) && list.length > 0) return list.length;
  if (typeof item.bookmarksCount === "number") return item.bookmarksCount;
  return Array.isArray(list) ? list.length : 0;
}

/**
 * Standardized comments count resolution.
 */
export function getItemCommentsCount(
  item: ContentItem | null | undefined,
): number {
  if (!item) return 0;
  if (typeof item.commentsCount === "number") return item.commentsCount;
  if (Array.isArray(item.comments)) return item.comments.length;
  return 0;
}

function stripUserFromList(list: string[], identifiers: string[]): string[] {
  return list.filter(
    (entry) => !identifiers.includes(String(entry).toLowerCase()),
  );
}

/**
 * Shared composable for liking and bookmarking both posts and vacancies/jobs
 * with consistent optimistic UI updates, server sync, and error rollback.
 */
export function useContentInteractions() {
  const { data: session, status } = useAuth();

  const currentUserId = computed(() => {
    const user = session.value?.user;
    return String(user?.id || user?.email || "");
  });

  const getUserIdentifiers = (
    passedUserId?: string,
    extra?: string[],
  ): string[] => {
    return collectUserIdentifiers(session.value?.user, passedUserId, extra);
  };

  const toggleLike = async (
    item: ContentItem | null | undefined,
    kind?: ContentKind,
    options: ToggleInteractionOptions = {},
  ) => {
    if (!item) return;

    const effectiveKind = kind ?? inferContentKind(item);
    const uid = options.userId || currentUserId.value;
    if (!uid) {
      options.onUnauthenticated?.();
      return;
    }

    const itemId = resolveItemId(item, effectiveKind);
    if (!itemId) return;

    const identifiers = getUserIdentifiers(uid, options.userIdentifiers);
    const targets = Array.from(
      new Set<ContentItem>(
        [item, ...(options.extraTargets || [])].filter(
          (entry): entry is ContentItem => Boolean(entry),
        ),
      ),
    );

    const snapshots = targets.map((t) => {
      if (!Array.isArray(t.likesList)) t.likesList = [];
      return {
        target: t,
        likesList: [...t.likesList],
        likesCount: t.likesCount,
        likes: t.likes,
        isLiked: t.isLiked,
      };
    });

    targets.forEach((t) => {
      const likesList = t.likesList ?? [];
      const idx = likesList.findIndex((entry: unknown) =>
        identifiers.includes(String(entry).toLowerCase()),
      );
      const wasLiked = idx !== -1 || Boolean(t.isLiked || t.liked);
      const currentCount = getItemLikesCount(t);

      if (wasLiked) {
        if (idx !== -1) likesList.splice(idx, 1);
        const nextCount = Math.max(0, currentCount - 1);
        t.likesCount = nextCount;
        t.likes = nextCount;
        t.isLiked = false;
        t.liked = false;
      } else {
        if (idx === -1) likesList.push(uid);
        const nextCount = currentCount + 1;
        t.likesCount = nextCount;
        t.likes = nextCount;
        t.isLiked = true;
        t.liked = true;
      }
    });

    const endpoint =
      effectiveKind === "job"
        ? `/api/jobs/${itemId}/like`
        : `/api/posts/${itemId}/like`;

    try {
      const res = await $fetch<InteractionResponse>(endpoint, {
        method: "POST",
        headers: getAuthHeaders(),
        body: { userUuid: uid, userId: uid },
      });

      targets.forEach((t) => {
        if (Array.isArray(res?.likesList)) {
          t.likesList = [...res.likesList];
        } else if (typeof res?.liked === "boolean") {
          const likesList = t.likesList ?? [];
          if (!Array.isArray(t.likesList)) t.likesList = likesList;
          const idxNow = likesList.findIndex((entry: unknown) =>
            identifiers.includes(String(entry).toLowerCase()),
          );
          if (res.liked && idxNow === -1) likesList.push(uid);
          if (!res.liked && idxNow !== -1) likesList.splice(idxNow, 1);
          t.isLiked = res.liked;
          t.liked = res.liked;
        }
        if (typeof res?.likesCount === "number") {
          t.likesCount = res.likesCount;
          t.likes = res.likesCount;
        }
      });

      options.onSuccess?.(res, item);
    } catch (e) {
      console.error(`Error toggling ${effectiveKind} like:`, e);
      snapshots.forEach((snap) => {
        snap.target.likesList = snap.likesList;
        snap.target.likesCount = snap.likesCount;
        snap.target.likes = snap.likes;
        snap.target.isLiked = snap.isLiked;
      });
      options.onError?.(e, item);
    }
  };

  const toggleBookmark = async (
    item: ContentItem | null | undefined,
    kind?: ContentKind,
    options: ToggleInteractionOptions = {},
  ) => {
    if (!item) return;

    const effectiveKind = kind ?? inferContentKind(item);
    const uid = options.userId || currentUserId.value;
    if (!uid) {
      options.onUnauthenticated?.();
      return;
    }

    const itemId = resolveItemId(item, effectiveKind);
    if (!itemId) return;

    const identifiers = getUserIdentifiers(uid, options.userIdentifiers);
    const targets = Array.from(
      new Set<ContentItem>(
        [item, ...(options.extraTargets || [])].filter(
          (entry): entry is ContentItem => Boolean(entry),
        ),
      ),
    );

    const snapshots = targets.map((t) => {
      if (!Array.isArray(t.bookmarksList)) t.bookmarksList = [];
      return {
        target: t,
        bookmarksList: [...t.bookmarksList],
        bookmarks: Array.isArray(t.bookmarks) ? [...t.bookmarks] : undefined,
        bookmarkedBy: Array.isArray(t.bookmarkedBy)
          ? [...t.bookmarkedBy]
          : undefined,
        savedBy: Array.isArray(t.savedBy) ? [...t.savedBy] : undefined,
        bookmarksCount: t.bookmarksCount,
        isBookmarked: t.isBookmarked,
        bookmarked: t.bookmarked,
      };
    });

    targets.forEach((t) => {
      const wasBookmarked = isItemBookmarked(t, identifiers);
      const currentCount = getItemBookmarksCount(t);

      if (wasBookmarked) {
        t.bookmarksList = stripUserFromList(t.bookmarksList ?? [], identifiers);
        if (Array.isArray(t.bookmarks)) {
          t.bookmarks = stripUserFromList(t.bookmarks, identifiers);
        }
        if (Array.isArray(t.bookmarkedBy)) {
          t.bookmarkedBy = stripUserFromList(t.bookmarkedBy, identifiers);
        }
        if (Array.isArray(t.savedBy)) {
          t.savedBy = stripUserFromList(t.savedBy, identifiers);
        }
        t.bookmarksCount = Math.max(0, currentCount - 1);
        t.isBookmarked = false;
        t.bookmarked = false;
      } else {
        const bookmarksList = t.bookmarksList ?? [];
        t.bookmarksList = bookmarksList;
        const alreadyListed = bookmarksList.some((entry: unknown) =>
          identifiers.includes(String(entry).toLowerCase()),
        );
        if (!alreadyListed) bookmarksList.push(uid);
        t.bookmarksCount = currentCount + 1;
        t.isBookmarked = true;
        t.bookmarked = true;
      }
    });

    const endpoint =
      effectiveKind === "job"
        ? `/api/jobs/${itemId}/bookmark`
        : `/api/posts/${itemId}/bookmark`;

    try {
      const res = await $fetch<InteractionResponse>(endpoint, {
        method: "POST",
        headers: getAuthHeaders(),
        body: { userUuid: uid, userId: uid },
      });

      targets.forEach((t) => {
        if (Array.isArray(res?.bookmarksList)) {
          t.bookmarksList = [...res.bookmarksList];
        } else if (typeof res?.bookmarked === "boolean") {
          const bookmarksList = t.bookmarksList ?? [];
          t.bookmarksList = bookmarksList;
          const alreadyListed = bookmarksList.some((entry: unknown) =>
            identifiers.includes(String(entry).toLowerCase()),
          );
          if (res.bookmarked && !alreadyListed) {
            bookmarksList.push(uid);
          } else if (!res.bookmarked) {
            t.bookmarksList = stripUserFromList(bookmarksList, identifiers);
            if (Array.isArray(t.bookmarks)) {
              t.bookmarks = stripUserFromList(t.bookmarks, identifiers);
            }
            if (Array.isArray(t.bookmarkedBy)) {
              t.bookmarkedBy = stripUserFromList(t.bookmarkedBy, identifiers);
            }
            if (Array.isArray(t.savedBy)) {
              t.savedBy = stripUserFromList(t.savedBy, identifiers);
            }
          }
          t.isBookmarked = res.bookmarked;
          t.bookmarked = res.bookmarked;
        }
        if (typeof res?.bookmarksCount === "number") {
          t.bookmarksCount = res.bookmarksCount;
        }
      });

      if (typeof clearNuxtData === "function") {
        clearNuxtData(
          (key: string) =>
            key === "user-personal-favorites" ||
            key.startsWith("candidate-bookmarks-") ||
            key.startsWith("candidate-posts-") ||
            key.startsWith("company-bookmarks-"),
        );
      }

      options.onSuccess?.(res, item);
    } catch (e) {
      console.error(`Error toggling ${effectiveKind} bookmark:`, e);
      snapshots.forEach((snap) => {
        snap.target.bookmarksList = snap.bookmarksList;
        if (snap.bookmarks !== undefined)
          snap.target.bookmarks = snap.bookmarks;
        if (snap.bookmarkedBy !== undefined) {
          snap.target.bookmarkedBy = snap.bookmarkedBy;
        }
        if (snap.savedBy !== undefined) snap.target.savedBy = snap.savedBy;
        snap.target.bookmarksCount = snap.bookmarksCount;
        snap.target.isBookmarked = snap.isBookmarked;
        snap.target.bookmarked = snap.bookmarked;
      });
      options.onError?.(e, item);
    }
  };

  return {
    session,
    status,
    currentUserId,
    getUserIdentifiers,
    isItemLiked,
    isItemBookmarked,
    getItemLikesCount,
    getItemBookmarksCount,
    getItemCommentsCount,
    toggleLike,
    toggleBookmark,
  };
}
