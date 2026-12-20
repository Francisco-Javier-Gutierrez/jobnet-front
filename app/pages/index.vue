<template>
  <div
    class="bg-background dark:bg-slate-950 dark:text-slate-100 min-h-screen transition-colors duration-200 flex flex-col font-sans"
  >
    <!-- Main Container -->
    <main
      class="flex-grow mx-auto w-full px-4 py-8 space-y-6"
      :class="isAuthenticated ? 'max-w-lg' : 'max-w-5xl'"
      role="main"
    >
      <!-- Landing pública Meridian (solo invitados) -->
      <section
        v-if="!isAuthenticated"
        class="relative overflow-hidden rounded-3xl px-6 py-10 sm:px-10 sm:py-12 text-white shadow-lift"
        style="
          background:
            radial-gradient(
              420px 260px at 88% 8%,
              rgba(245, 158, 11, 0.42),
              transparent 62%
            ),
            radial-gradient(
              520px 340px at 6% 100%,
              rgba(34, 211, 238, 0.42),
              transparent 65%
            ),
            linear-gradient(135deg, #0b1b33 0%, #1b3fa8 52%, #0891b2 100%);
        "
      >
        <div
          class="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border border-white/10"
          aria-hidden="true"
        ></div>
        <div class="relative z-10 max-w-2xl space-y-5">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85"
          >
            Bolsa de empleo y red profesional
          </span>
          <h1
            class="font-display text-3xl sm:text-[42px] font-bold leading-[1.08] tracking-tight"
          >
            Encuentra tu próxima oportunidad en JobNet.
          </h1>
          <p class="text-sm sm:text-base text-white/80 max-w-xl">
            Miles de vacantes verificadas en Toluca, CDMX y toda la República.
            Postúlate en minutos y conecta con reclutadores reales.
          </p>

          <form
            class="flex flex-col sm:flex-row gap-2.5 pt-1"
            role="search"
            @submit.prevent="submitHeroSearch"
          >
            <label class="sr-only" for="hero-search">Buscar vacantes</label>
            <div
              class="flex flex-1 items-center gap-2 rounded-xl bg-white/95 px-3.5 h-12 text-on-surface shadow-soft"
            >
              <span class="material-symbols-outlined text-[20px] text-primary"
                >search</span
              >
              <input
                id="hero-search"
                v-model="heroSearch"
                type="search"
                placeholder="Puesto, empresa o habilidad (p. ej. Analista de Datos)"
                class="w-full min-w-0 bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none"
                style="background-color: transparent !important; border: none"
              />
            </div>
            <button
              type="submit"
              class="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-primary shadow-soft transition hover:bg-white/90 active:scale-[0.98]"
            >
              Buscar vacantes
              <span class="material-symbols-outlined text-[18px]"
                >arrow_forward</span
              >
            </button>
          </form>

          <div class="flex flex-wrap items-center gap-2 pt-1">
            <span class="text-xs font-semibold text-white/70">Populares:</span>
            <NuxtLink
              v-for="term in heroQuickTerms"
              :key="term"
              :to="{ path: '/vacancies', query: { q: term } }"
              class="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 transition hover:bg-white/20"
            >
              {{ term }}
            </NuxtLink>
          </div>

          <div class="flex flex-wrap items-center gap-3 pt-2">
            <NuxtLink
              to="/register"
              class="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-glow transition hover:bg-primary-container"
            >
              Crear mi cuenta gratis
            </NuxtLink>
            <NuxtLink
              to="/login"
              class="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Ya tengo cuenta
            </NuxtLink>
          </div>
        </div>
      </section>

      <!-- Composer Meridian (solo autenticados) -->
      <NuxtLink
        v-if="isAuthenticated"
        to="/create"
        class="flex items-center gap-3 rounded-2xl border border-outline-variant/70 bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 p-3 shadow-soft transition hover:shadow-lift"
        aria-label="Crear publicación"
      >
        <span
          class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-xs font-bold text-white"
        >
          {{ userInitial }}
        </span>
        <span
          class="flex-1 text-sm text-on-surface-variant dark:text-slate-300"
        >
          ¿En qué estás pensando, {{ userName }}? Comparte una oportunidad…
        </span>
        <span
          class="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-glow"
        >
          <span class="material-symbols-outlined text-[18px]">add</span>
        </span>
      </NuxtLink>

      <HomeQuickVacancyBanner />

      <HomeFeedContainer
        :posts-loading="postsLoading"
        :feed-items="feedItems"
        :current-user-id="currentUserId"
        :is-bookmarked="isBookmarked"
        :is-liked="isLiked"
        @toggle-like="toggleLike"
        @toggle-bookmark="toggleBookmark"
        @share-job="handleShareJob"
        @share-post="handleSharePost"
        @navigate-to-post="navigateToPost"
      />
    </main>

    <HomeBottomSheet
      :selected-post="selectedPost"
      :current-user-id="currentUserId"
      :is-bookmarked="isBookmarked"
      :is-liked="isLiked"
      :comments-count="commentsCount"
      :comment-tree="commentTree"
      :can-delete-comment="canDeleteComment"
      :is-dragging="isDragging"
      :sheet-offset="sheetOffset"
      :new-comment-text="newCommentText"
      :is-submitting-comment="isSubmittingComment"
      :replying-to-id="replyingToId"
      :reply-text="replyText"
      :is-submitting-reply="isSubmittingReply"
      :is-deleting-comment="isDeletingComment"
      @close="closeBottomSheet"
      @touchstart="onTouchStart"
      @touchmove="onTouchMove"
      @touchend="onTouchEnd"
      @mousedown="onMouseDown"
      @toggle-like="toggleLike"
      @toggle-bookmark="toggleBookmark"
      @share-post="handleSharePost"
      @update:newCommentText="newCommentText = $event"
      @submit-comment="submitComment"
      @delete-comment="deleteComment"
      @toggle-reply-form="toggleReplyForm"
      @update:replyText="replyText = $event"
      @submit-reply="submitReply"
    />

    <HomeAuthModal
      :show-auth-modal="showAuthModal"
      @close="showAuthModal = false"
      @login="router.push('/login')"
    />
  </div>
</template>

<script setup lang="ts">
import { useJobFeeds } from "~/composables/useJobFeeds";
import { useRouter } from "vue-router";
import type { CommentNode } from "~/components/jobs/JobComments.vue";

useSeoMeta({
  title: "JobNet - Feed de Comunidad",
  description:
    "El feed profesional inteligente para compartir publicaciones con desarrolladores y organizaciones.",
});

const router = useRouter();
const { status: authStatus, data: authSession } = useAuth();
const isAuthenticated = computed(() => authStatus.value === "authenticated");
const userName = computed(() => {
  const user = authSession.value?.user;
  return (
    user?.nombre || user?.name || user?.email?.split("@")[0] || "profesional"
  );
});
const userInitial = computed(() =>
  String(userName.value || "J")
    .charAt(0)
    .toUpperCase(),
);
const heroSearch = ref("");
const heroQuickTerms = [
  "Analista de Datos",
  "Diseño UX",
  "Desarrollo Full Stack",
  "Recursos Humanos",
  "Ventas",
];
const submitHeroSearch = () => {
  const q = heroSearch.value.trim();
  router.push({
    path: "/vacancies",
    query: q ? { q } : {},
  });
};

const {
  postsLoading,
  isSubmittingComment,
  isSubmittingReply,
  showAuthModal,
  feedItems,
  currentUserId,
  selectedPost,
  newCommentText,
  replyingToId,
  replyText,
  isDragging,
  sheetOffset,
  commentTree: feedCommentTree,
  isLiked,
  isBookmarked,
  toggleLike,
  toggleBookmark,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onMouseDown,
  commentsCount,
  closeBottomSheet,
  navigateToPost,
  handleSharePost,
  handleShareJob,
  submitComment,
  toggleReplyForm,
  submitReply,
  canDeleteComment,
  deleteComment,
  isDeletingComment,
} = useJobFeeds();

const commentTree = computed<CommentNode[]>(
  () => feedCommentTree.value as unknown as CommentNode[],
);
</script>
