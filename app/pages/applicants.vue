<template>
  <div
    class="max-w-7xl mx-auto px-4 py-8 w-full bg-background dark:bg-slate-950 dark:text-slate-100 min-h-screen transition-colors duration-200"
  >
    <!-- Header -->
    <div
      class="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
    >
      <div>
        <span
          class="mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary dark:text-primary"
        >
          <span class="material-symbols-outlined text-[15px]"
            >dashboard_customize</span
          >
          Panel de empresa
        </span>
        <h1
          class="font-display text-2xl sm:text-3xl font-bold tracking-tight text-on-background flex items-center gap-2"
        >
          Tablero ATS
        </h1>
        <p class="text-on-surface-variant dark:text-slate-300 text-sm">
          Analiza individualmente el perfil, carta de presentación y CV de cada
          postulante por vacante y etapa.
        </p>
      </div>

      <div class="flex items-center gap-3">
        <button
          @click="fetchApplicants"
          :disabled="isLoading"
          class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/60 hover:bg-surface text-xs font-bold transition shadow-sm active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          title="Actualizar postulantes"
        >
          <span
            class="material-symbols-outlined text-sm"
            :class="{ 'animate-spin': isLoading }"
            >refresh</span
          >
          Refrescar Datos
        </button>
      </div>
    </div>

    <!-- Alert Messages -->
    <div
      v-if="successMsg"
      class="mb-6 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 p-4 rounded-xl flex items-center gap-2 text-xs font-semibold shadow-sm animate-fade-in"
    >
      <span class="material-symbols-outlined text-sm">check_circle</span>
      {{ successMsg }}
    </div>

    <!-- Realtime Chat Informative Banner (RF-47) -->
    <div
      class="mb-6 bg-secondary/10 border border-secondary/25 p-4 rounded-2xl flex items-start gap-3 text-xs text-on-surface dark:text-slate-200 shadow-soft"
    >
      <span
        class="material-symbols-outlined text-secondary text-xl flex-shrink-0"
        >info</span
      >
      <div>
        <p class="font-display font-bold text-on-surface">
          Mensajería Privada en Tiempo Real
        </p>
        <p class="text-on-surface-variant dark:text-slate-300">
          El canal de chat directo se habilita automáticamente cuando avanzas a
          un aspirante a la etapa de
          <strong>"En Contacto"</strong> o superior.
        </p>
      </div>
    </div>

    <ApplicantsKpiCards />
    <ApplicantsFilterBar />

    <!-- Master-Detail Dashboard Panel View -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <CandidateList />
      <CandidateDetailPanel />
    </div>

    <CandidateModals />
    <ApplicantsAiComparisonModal />

    <!-- Standardized ATS Applicant Document Viewer -->
    <AppDocumentViewer
      v-model="isPdfViewerOpen"
      :url="selectedPdfUrl"
      :title="`CV de ${selectedPdfCandidateName}`"
      :candidate-id="selectedPdfCandidateId"
      :vacancy-title="selectedJobTitle"
    />
  </div>
</template>

<script setup lang="ts">
import { useSeoMeta, computed } from "#imports";

import { useApplicants } from "~/composables/useApplicants";
import { useApplicantActions } from "~/composables/useApplicantActions";

useSeoMeta({
  title: "Tablero ATS - JobNet",
  description:
    "Análisis individual de candidatos, cartas de presentación y CVs por vacante en JobNet",
});

const applicants = useApplicants();
const actions = useApplicantActions();

const {
  isLoading,
  fetchApplicants,
  fetchMyJobs,
  isPdfViewerOpen,
  selectedPdfUrl,
  selectedPdfCandidateName,
  selectedPdfCandidateId,
  selectedJobId,
  myJobs,
} = applicants;
const { successMsg } = actions;

const selectedJobTitle = computed(() => {
  const currentJob = myJobs.value.find((j) => j.id === selectedJobId.value);
  return currentJob?.title || "Vacante seleccionada";
});

// Expose to template
onMounted(async () => {
  await fetchMyJobs();
});
</script>
