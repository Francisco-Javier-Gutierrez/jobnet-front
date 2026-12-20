<template>
  <div>
    <!-- Header / Banner Section with Proportional Height -->
    <section
      class="relative overflow-hidden h-36 sm:h-40 md:h-52 rounded-2xl shadow-soft mb-20 sm:mb-24 md:mb-28"
      style="
        background:
          radial-gradient(
            360px 200px at 86% 12%,
            rgba(245, 158, 11, 0.4),
            transparent 62%
          ),
          radial-gradient(
            420px 240px at 10% 100%,
            rgba(34, 211, 238, 0.42),
            transparent 65%
          ),
          linear-gradient(135deg, #0b1b33 0%, #1b3fa8 52%, #0891b2 100%);
      "
    >
      <!-- Subtle Decorative Overlay -->
      <div
        class="absolute inset-0 opacity-15 bg-[radial-gradient(circle_at_1px_1px,theme(colors.white)_1px,transparent_0)] bg-[size:20px_20px] rounded-2xl"
      ></div>

      <!-- Corporate Logo Overlap -->
      <div
        class="absolute -bottom-16 sm:-bottom-20 md:-bottom-24 left-1/2 -translate-x-1/2 w-36 h-36 sm:w-48 sm:h-48 md:w-60 md:h-60 bg-surface-container-lowest dark:bg-slate-900 rounded-3xl shadow-lift border-4 border-surface dark:border-slate-800 flex items-center justify-center p-2.5 sm:p-3 md:p-3.5 z-20 group transition-transform duration-300 hover:scale-105"
      >
        <img
          alt="Logotipo Corporativo"
          class="w-full h-full object-contain rounded-2xl"
          :src="companyLogo"
        />
      </div>
    </section>

    <!-- Central Identity Card -->
    <section
      class="px-1 sm:px-4 flex flex-col items-center text-center mt-2 mb-8"
    >
      <h1
        class="font-headline-lg-mobile text-headline-lg-mobile sm:text-headline-lg text-on-surface mt-2 mb-2 text-center break-words max-w-full"
      >
        {{ company.name }}
      </h1>
      <div
        class="flex flex-wrap items-center justify-center gap-2 mb-4 max-w-full"
      >
        <div
          v-if="company.verified"
          @click="$emit('selectTab', 'verification')"
          class="inline-flex items-center gap-1.5 bg-surface-container-high text-primary px-3 py-1 rounded-full cursor-pointer hover:bg-surface-container-highest transition-colors active:scale-95 max-w-full"
          role="button"
          tabindex="0"
          title="Consultar detalles del distintivo oficial de verificación"
        >
          <span
            class="material-symbols-outlined text-[16px] text-secondary shrink-0"
            >verified</span
          >
          <span
            class="font-label-sm text-label-sm font-semibold text-on-surface-variant dark:text-slate-300 leading-tight"
            >Organización Verificada</span
          >
        </div>
        <div
          v-if="orgStatus === 'REVISION'"
          class="inline-flex items-center gap-1.5 bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 px-3 py-1 rounded-full font-bold text-xs max-w-full"
        >
          <span class="material-symbols-outlined text-[16px] shrink-0"
            >warning</span
          >
          <span class="leading-tight">En Periodo de Revisión / Apelación</span>
        </div>
        <div
          v-else-if="orgStatus === 'SUSPENDIDA'"
          class="inline-flex items-center gap-1.5 bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/30 px-3 py-1 rounded-full font-bold text-xs max-w-full"
        >
          <span class="material-symbols-outlined text-[16px] shrink-0"
            >block</span
          >
          <span class="leading-tight">Cuenta Suspendida</span>
        </div>
      </div>
      <p
        class="font-body-md text-sm sm:text-body-md text-on-surface-variant dark:text-slate-300 mb-6 max-w-lg w-full break-words"
      >
        {{ company.sector }}
      </p>
      <div
        class="flex flex-col sm:flex-row sm:flex-wrap justify-center gap-2.5 sm:gap-3 w-full max-w-2xl"
      >
        <a
          class="flex items-center justify-center gap-2 font-label-md text-label-md text-primary bg-surface-container hover:bg-surface-container-high transition-colors px-4 py-2.5 sm:py-2 rounded-lg w-full sm:w-auto sm:flex-1 sm:min-w-[160px] min-w-0 max-w-full"
          :href="companyWebsite"
          :title="companyWebsiteDisplay"
          target="_blank"
          rel="noopener"
        >
          <span class="material-symbols-outlined text-[20px] shrink-0"
            >language</span
          >
          <span class="truncate">{{ companyWebsiteDisplay }}</span>
        </a>
        <div
          class="flex items-center justify-center gap-2 font-label-md text-label-md text-on-surface-variant dark:text-slate-300 border border-outline-variant px-4 py-2.5 sm:py-2 rounded-lg w-full sm:w-auto sm:flex-1 sm:min-w-[160px] min-w-0 max-w-full"
          :title="companyLocation"
        >
          <span class="material-symbols-outlined text-[20px] shrink-0"
            >location_on</span
          >
          <span class="truncate">{{ companyLocation }}</span>
        </div>
        <button
          v-if="!isOwner"
          @click="$emit('report')"
          class="flex items-center justify-center gap-2 font-label-md text-label-md text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors px-4 py-2.5 sm:py-2 rounded-lg w-full sm:w-auto sm:flex-1 sm:min-w-[170px] font-bold whitespace-nowrap"
          title="Reportar esta organización"
        >
          <span class="material-symbols-outlined text-[20px] shrink-0"
            >flag</span
          >
          <span>Reportar Organización</span>
        </button>
        <button
          v-if="isStaff"
          @click="$emit('open-sanction')"
          class="flex items-center justify-center gap-2 font-label-md text-label-md text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors px-4 py-2.5 sm:py-2 rounded-lg w-full sm:w-auto sm:flex-1 sm:min-w-[170px] font-bold shadow-soft whitespace-nowrap"
          title="Gestionar sanción administrativa por infracción"
        >
          <span class="material-symbols-outlined text-[20px] shrink-0"
            >gavel</span
          >
          <span>Gestionar Sanción</span>
        </button>
      </div>

      <!-- Owner Management Actions -->
      <div
        v-if="isOwner"
        class="mt-6 flex flex-col sm:flex-row gap-3 sm:gap-4 w-full max-w-md"
      >
        <NuxtLink
          to="/company/edit"
          class="flex-1 bg-primary hover:bg-tertiary-container text-white font-label-md text-label-md px-4 py-2.5 rounded-lg transition-colors active:scale-95 duration-100 flex items-center justify-center gap-2 shadow-soft whitespace-nowrap"
        >
          <span class="material-symbols-outlined text-[20px] shrink-0"
            >edit</span
          >
          <span>Editar Perfil</span>
        </NuxtLink>
        <NuxtLink
          to="/create-vacancy"
          class="flex-1 border border-primary text-primary hover:bg-surface-container font-label-md text-label-md px-4 py-2.5 rounded-lg transition-colors active:scale-95 duration-100 flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <span class="material-symbols-outlined text-[20px] shrink-0"
            >add</span
          >
          <span>Nueva Vacante</span>
        </NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { CompanyProfile } from "~/types";

const props = withDefaults(
  defineProps<{
    company: CompanyProfile;
    isOwner: boolean;
    isStaff?: boolean;
    orgStatus?: string;
  }>(),
  {
    isStaff: false,
    orgStatus: "ACTIVO",
  },
);

const companyLogo = computed(() => props.company.logo as string | undefined);
const companyWebsite = computed(
  () => props.company.website as string | undefined,
);
const companyWebsiteDisplay = computed(
  () => props.company.websiteDisplay as string | undefined,
);
const companyLocation = computed(
  () => props.company.location as string | undefined,
);

defineEmits<{
  (e: "report"): void;
  (e: "open-sanction"): void;
  (e: "selectTab", tab: string): void;
}>();
</script>
