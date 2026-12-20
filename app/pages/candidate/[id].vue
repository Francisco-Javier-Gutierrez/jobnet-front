<template>
  <!-- Loading State -->
  <main
    v-if="loading"
    class="w-full max-w-container-max mx-auto md:px-gutter md:py-8 px-margin-mobile pb-16 space-y-6"
  >
    <p
      class="flex items-center justify-center gap-2 text-xs font-semibold text-on-surface-variant dark:text-slate-400"
    >
      <span class="meridian-spinner !h-4 !w-4" aria-hidden="true"></span>
      Cargando perfil…
    </p>
    <!-- Header Card Skeleton -->
    <div
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 rounded-xl border border-outline-variant/60 overflow-hidden shadow-soft"
    >
      <div class="skeleton-shimmer h-2 w-full"></div>
      <div class="p-8 flex flex-col items-center text-center">
        <!-- Avatar Skeleton -->
        <div class="w-32 h-32 rounded-full skeleton-shimmer mb-4"></div>
        <!-- Name Skeleton -->
        <div class="h-7 w-48 skeleton-shimmer rounded-lg mb-2"></div>
        <!-- Location Skeleton -->
        <div class="h-4 w-32 skeleton-shimmer rounded mb-4"></div>
        <!-- Badge Skeleton -->
        <div class="h-6 w-40 skeleton-shimmer rounded-full mb-6"></div>
        <!-- Button Skeleton -->
        <div class="w-full flex gap-3 max-w-sm">
          <div class="flex-1 h-12 skeleton-shimmer rounded-lg"></div>
          <div class="flex-1 h-12 skeleton-shimmer rounded-lg"></div>
        </div>
      </div>
    </div>

    <!-- Details Card Skeleton -->
    <div
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 rounded-xl border border-outline-variant/60 p-6 space-y-4"
    >
      <div class="h-5 w-36 skeleton-shimmer rounded-lg"></div>
      <div class="space-y-2">
        <div class="h-4 w-full skeleton-shimmer rounded"></div>
        <div class="h-4 w-5/6 skeleton-shimmer rounded"></div>
        <div class="h-4 w-4/5 skeleton-shimmer rounded"></div>
      </div>
    </div>
  </main>

  <!-- Error State -->
  <main
    v-else-if="error"
    class="w-full max-w-container-max mx-auto md:px-gutter md:py-8 px-margin-mobile pb-16 flex items-center justify-center min-h-[60vh]"
  >
    <div
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 rounded-xl shadow-soft p-lg md:p-xl text-center max-w-md"
    >
      <span class="material-symbols-outlined text-error text-5xl mb-4"
        >error_outline</span
      >
      <h2 class="font-headline-md text-headline-md text-on-surface mb-2">
        No se pudo cargar el perfil
      </h2>
      <p
        class="font-body-md text-body-md text-on-surface-variant dark:text-slate-300 mb-6"
      >
        {{ errorMessage }}
      </p>
      <button
        @click="refreshProfile"
        class="bg-primary text-on-primary px-6 py-3 rounded-lg font-label-md text-label-md hover:opacity-90 transition-opacity"
      >
        Reintentar
      </button>
    </div>
  </main>

  <!-- Profile Content -->
  <main
    v-else
    class="w-full max-w-container-max mx-auto md:px-gutter md:py-8 px-margin-mobile pb-16 space-y-6"
  >
    <!-- Header Profile -->
    <CandidateHeaderProfile
      :profile="profile"
      :default-avatar="defaultAvatar"
      :location-text="locationText"
      :is-owner="isOwnerFlag"
      :web-links="webLinks"
      @profile-updated="fetchProfile"
      @cv-updated="fetchProfile"
    />

    <!-- Documents Horizontal Scroll -->
    <CandidateDocumentsList
      :documents="documents"
      :candidate-id="isOwnerFlag ? undefined : candidateId"
      :is-owner="isOwnerFlag"
      @open="openDocViewer"
    />

    <!-- Standardized Universal Document Viewer -->
    <AppDocumentViewer
      v-model="showDocViewer"
      :url="selectedDocUrl"
      :title="selectedDocTitle"
      :candidate-id="isOwnerFlag ? undefined : candidateId"
    />

    <!-- Body Card -->
    <section
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 rounded-xl shadow-soft p-lg md:p-xl space-y-8"
    >
      <!-- Sobre mí y Sectores -->
      <CandidateAboutSection :profile="profile" :sectors="sectors" />

      <!-- Trayectoria Laboral (Experiencia) -->
      <CandidateExperienceList :experiencia="profile.experiencia || []" />

      <!-- Formación Académica (Educación) -->
      <CandidateEducationList :educacion="profile.educacion || []" />

      <!-- Habilidades Técnicas -->
      <CandidateSkillsList :skills="skills" />

      <!-- Idiomas -->
      <CandidateLanguagesList :idiomas="idiomasList" />
    </section>

    <!-- Bottom Section Tabs: [Mis publicaciones] / [Panel de Favoritos (Solo para el propietario)] -->
    <CandidateActivityTabs
      v-model="activeTab"
      :is-owner="isOwnerFlag"
      :user-posts="userPosts"
      :bookmarked-posts="bookmarkedPosts"
      :bookmarked-jobs="bookmarkedJobsProp"
      :loading-posts="loadingPosts"
      :auth-data="authData || null"
      :is-bookmarked="isBookmarked"
      @like="handlePostLike"
      @bookmark="handlePostBookmark"
      @share="sharePost"
      @like-job="toggleJobLike"
      @bookmark-job="toggleJobBookmark"
      @share-job="shareJob"
    />

    <AppConfirmModal
      v-model="isConfirmOpen"
      :title="confirmTitle"
      :message="confirmMessage"
      :confirm-text="confirmConfirmText"
      :cancel-text="confirmCancelText"
      :icon="confirmIcon"
      :variant="confirmVariant"
      :is-loading="isConfirming"
      @confirm="handleConfirm"
      @cancel="closeConfirm"
    />
  </main>
</template>

<script setup lang="ts">
import { useSeoMeta } from "#app";
import { useCandidateProfile } from "~/composables/useCandidateProfile";
import type { Post } from "~/types";

const {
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
  refreshProfile,
  fetchProfile,
  selectedDocUrl,
  selectedDocTitle,
  showDocViewer,
  openDocViewer,
  activeTab,
  loadingPosts,
  userPosts,
  bookmarkedPosts,
  bookmarkedJobs: bookmarkedJobsRaw,
  toggleLike,
  toggleBookmark,
  toggleJobLike,
  toggleJobBookmark,
  isBookmarked,
  sharePost,
  shareJob,
  authData,
  candidateId,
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
} = useCandidateProfile();

const isOwnerFlag = computed(() => Boolean(isOwner.value));
const bookmarkedJobsProp = computed<Record<string, unknown>[]>(
  () => bookmarkedJobsRaw.value as unknown as Record<string, unknown>[],
);
const idiomasList = computed<string[]>(() =>
  (profile.value.idiomas || []).map((item) =>
    typeof item === "string" ? item : item.idioma || "",
  ),
);
const handlePostLike = (post: Post) =>
  toggleLike(post as unknown as Record<string, unknown>);
const handlePostBookmark = (post: Post) =>
  toggleBookmark(post as unknown as Record<string, unknown>);

// --- Init ---
fetchProfile();

// --- SEO ---
useSeoMeta({
  title: () => `${profile.value.nombre || "Candidato"} - Perfil`,
  description: () =>
    `Perfil público del candidato ${profile.value.nombre || ""} en JobNet`,
});
</script>

<style>
/* Hide scrollbar for Chrome, Safari and Opera */
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
/* Hide scrollbar for IE, Edge and Firefox */
.no-scrollbar {
  -ms-overflow-style: none; /* IE and Edge */
  scrollbar-width: none; /* Firefox */
}
</style>
