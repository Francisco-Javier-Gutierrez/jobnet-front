<template>
  <section
    class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 rounded-2xl shadow-soft overflow-hidden relative z-20"
  >
    <!-- Decorative top color bar -->
    <div
      class="h-2 w-full bg-gradient-to-r from-primary via-secondary to-emerald-500"
    ></div>

    <div class="p-lg md:p-xl flex flex-col items-center text-center">
      <!-- Profile Picture -->
      <div class="relative mb-4">
        <img
          :alt="profile.nombre"
          class="w-32 h-32 rounded-full object-cover shadow-lift ring-4 ring-primary/15 border-4 border-surface-container-lowest"
          :src="profile.fotoPerfil || defaultAvatar"
        />
      </div>

      <!-- Name -->
      <h1
        class="font-headline-lg text-headline-lg text-on-surface mb-1 break-words max-w-full px-2"
      >
        {{ profile.nombre || "Sin Nombre" }}
      </h1>

      <!-- Professional Title / Headline -->
      <p
        v-if="profileTitle"
        class="text-sm sm:text-base font-bold text-primary dark:text-primary-container mb-2 flex items-center justify-center gap-1.5"
      >
        <span class="material-symbols-outlined text-[18px]">badge</span>
        <span>{{ profileTitle }}</span>
      </p>

      <!-- Location -->
      <p
        v-if="locationText"
        class="font-body-md text-body-md text-on-surface-variant dark:text-slate-300 flex items-center gap-1 mb-3"
      >
        <span class="material-symbols-outlined text-[16px]">location_on</span>
        {{ locationText }}
      </p>

      <!-- Status Badge -->
      <div
        class="bg-secondary-container text-on-secondary-container px-3 py-1 rounded-full font-label-md text-label-md mb-6 inline-flex items-center gap-1"
      >
        <span class="w-2 h-2 rounded-full bg-secondary"></span>
        {{ profile.estadoBusqueda || "En búsqueda activa" }}
      </div>

      <!-- Action Buttons -->
      <div class="w-full flex flex-wrap gap-3 max-w-md justify-center mb-2">
        <NuxtLink
          v-if="isOwner"
          to="/settings"
          class="flex-1 min-w-[140px] bg-primary hover:bg-primary/90 text-on-primary h-12 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95 shadow-glow"
        >
          <span class="material-symbols-outlined text-sm">edit</span>
          Editar Perfil
        </NuxtLink>

        <!-- Generate CV Button (Only for owner) -->
        <button
          v-if="isOwner"
          type="button"
          @click="showCvModal = true"
          class="flex-1 min-w-[140px] bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 h-12 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-xs cursor-pointer"
        >
          <span class="material-symbols-outlined text-sm">picture_as_pdf</span>
          <span>✨ Generar CV (Carta)</span>
        </button>

        <a
          v-else
          :href="`mailto:${profile.email}`"
          class="flex-1 bg-primary hover:bg-primary/90 text-on-primary h-12 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95 shadow-soft"
        >
          <span class="material-symbols-outlined text-sm">mail</span>
          Contactar
        </a>

        <!-- Enlaces Web Dropdown -->
        <div v-if="webLinks.length > 0" class="relative flex-1 min-w-[120px]">
          <button
            @click.stop="toggleDropdown"
            class="w-full bg-surface-container-low text-on-surface h-12 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-transform active:scale-95 border border-outline-variant cursor-pointer"
            id="webLinksBtn"
          >
            Enlaces
            <span
              class="material-symbols-outlined text-[18px] transition-transform duration-200"
              :class="{ 'rotate-180': showDropdown }"
              >expand_more</span
            >
          </button>
          <div
            v-if="showDropdown"
            class="absolute top-full left-0 sm:left-auto sm:right-0 w-[min(260px,calc(100vw-2rem))] sm:w-full mt-2 bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 rounded-2xl shadow-2xl z-50 py-2 overflow-hidden"
            id="webLinksDropdown"
          >
            <a
              v-for="link in webLinks"
              :key="link.name"
              class="flex items-center gap-3 px-4 py-3 hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors text-xs font-semibold text-on-surface dark:text-slate-200"
              :href="link.url"
              target="_blank"
              rel="noopener"
            >
              <span class="material-symbols-outlined text-primary text-base">{{
                link.icon
              }}</span>
              <span class="truncate">{{ link.name }}</span>
            </a>
          </div>
        </div>
      </div>
    </div>

    <!-- CV Builder Modal -->
    <CvBuilderModal
      v-if="isOwner"
      v-model="showCvModal"
      :profile="profile"
      @cv-updated="emit('cv-updated', $event)"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import type { CandidateProfile, WebLinkItem } from "~/types";
import CvBuilderModal from "~/components/cv/CvBuilderModal.vue";

const props = defineProps<{
  profile: CandidateProfile;
  defaultAvatar: string;
  locationText: string;
  isOwner: boolean;
  webLinks: WebLinkItem[];
}>();

const emit = defineEmits<{
  (e: "cv-updated", url: string): void;
  (e: "profile-updated"): void;
}>();

const showDropdown = ref(false);
const showCvModal = ref(false);

const profileTitle = computed(() => {
  return (
    props.profile?.tituloProfesional ||
    props.profile?.titularProfesional ||
    props.profile?.titular ||
    props.profile?.puestoDeseado ||
    ""
  );
});

const toggleDropdown = () => {
  showDropdown.value = !showDropdown.value;
};

const closeDropdown = () => {
  showDropdown.value = false;
};

onMounted(() => {
  if (import.meta.client) {
    document.addEventListener("click", closeDropdown);
  }
});

onUnmounted(() => {
  if (import.meta.client) {
    document.removeEventListener("click", closeDropdown);
  }
});
</script>
