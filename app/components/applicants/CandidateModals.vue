<template>
  <!-- Modals Section -->
  <!-- Mobile Candidate Detail Modal Overlay -->
  <div
    v-if="isMobileDetailModalOpen && selectedCandidate"
    class="lg:hidden fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
    @click="isMobileDetailModalOpen = false"
  >
    <div
      class="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 max-w-2xl w-full h-[90vh] flex flex-col shadow-lift overflow-hidden"
      @click.stop
    >
      <!-- Modal Top Bar -->
      <div
        class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 flex-shrink-0"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-10 h-10 rounded-xl bg-primary text-white font-extrabold flex items-center justify-center flex-shrink-0"
          >
            {{ selectedCandidate.name.substring(0, 2).toUpperCase() }}
          </div>
          <div class="min-w-0">
            <h3 class="text-sm font-bold text-on-background line-clamp-1">
              {{ selectedCandidate.name }}
            </h3>
            <p class="text-[11px] text-primary font-semibold truncate">
              {{ selectedCandidate.job }}
            </p>
          </div>
        </div>

        <button
          @click="isMobileDetailModalOpen = false"
          class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 flex-shrink-0"
        >
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
      </div>

      <!-- Modal Body Content -->
      <div class="space-y-4 overflow-y-auto flex-grow py-4 pr-1">
        <!-- Status & Actions -->
        <div
          class="flex items-center justify-between gap-2 flex-wrap bg-surface-container-low dark:bg-slate-950 p-3 rounded-2xl"
        >
          <span
            class="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase"
            :class="getStatusBadgeClass(selectedCandidate.status)"
          >
            {{ getStatusLabel(selectedCandidate.status) }}
          </span>

          <div class="flex items-center gap-2">
            <nuxt-link
              v-if="
                ['EN_CONTACTO', 'SELECCIONADO', 'CONTRATADO'].includes(
                  selectedCandidate.status,
                )
              "
              :to="`/messages?jobId=${selectedCandidate.jobId}&candidateId=${selectedCandidate.id}`"
              class="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-bold flex items-center gap-1"
            >
              <span class="material-symbols-outlined text-sm">forum</span>
              Chat
            </nuxt-link>

            <AppActionButton
              v-if="
                !['RECHAZADO', 'CONTRATADO'].includes(selectedCandidate.status)
              "
              @click="advanceCandidateStage(selectedCandidate)"
              :loading="isCandidateUpdating(selectedCandidate.id)"
              icon="trending_up"
              spinner-size="xs"
              loading-text="Actualizando..."
              class="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold"
            >
              {{
                selectedCandidate.status === "PENDIENTE"
                  ? "Contactar"
                  : selectedCandidate.status === "EN_CONTACTO"
                    ? "Seleccionar"
                    : "Contratar"
              }}
            </AppActionButton>

            <AppActionButton
              v-if="
                !['RECHAZADO', 'CONTRATADO'].includes(selectedCandidate.status)
              "
              @click="triggerReject(selectedCandidate)"
              :disabled="isCandidateUpdating(selectedCandidate.id)"
              icon="close"
              class="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-600 text-xs font-bold"
            />
          </div>
        </div>

        <!-- Cover Letter -->
        <div
          class="bg-surface-container-low dark:bg-slate-950 p-4 rounded-2xl border border-outline-variant/40"
        >
          <h4
            class="text-xs font-bold mb-2 flex items-center gap-1 text-primary"
          >
            <span class="material-symbols-outlined text-sm">description</span>
            Carta de Presentación
          </h4>
          <p
            class="text-xs leading-relaxed text-on-background whitespace-pre-wrap"
          >
            {{
              selectedCandidate.coverLetter ||
              "No adjuntó carta de presentación."
            }}
          </p>
        </div>

        <!-- CV Preview Trigger -->
        <div
          v-if="selectedCandidate.cvUrl"
          class="bg-surface-container-low dark:bg-slate-950 p-4 rounded-2xl border border-outline-variant/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span class="material-symbols-outlined text-rose-500 text-2xl"
              >picture_as_pdf</span
            >
            <span class="text-xs font-bold">Curriculum Vitae (PDF)</span>
          </div>
          <button
            @click="openPdfViewer(selectedCandidate)"
            class="px-3 py-1.5 bg-primary text-white text-xs font-bold rounded-xl w-full sm:w-auto justify-center"
          >
            Abrir CV PDF
          </button>
        </div>

        <!-- Bio & Profile -->
        <div
          class="bg-surface-container-low dark:bg-slate-950 p-4 rounded-2xl border border-outline-variant/40 space-y-3"
        >
          <h4 class="text-xs font-bold flex items-center gap-1 text-primary">
            <span class="material-symbols-outlined text-sm">badge</span>
            Resumen & Habilidades
          </h4>
          <p class="text-xs text-on-background leading-relaxed">
            {{ selectedCandidate.bio }}
          </p>

          <div
            v-if="
              selectedCandidate.skills && selectedCandidate.skills.length > 0
            "
            class="flex flex-wrap gap-1.5 pt-2"
          >
            <span
              v-for="(skill, i) in selectedCandidate.skills"
              :key="i"
              class="px-2.5 py-0.5 rounded-lg bg-primary/10 text-primary text-[11px] font-bold"
            >
              {{ skill }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Interview Details Modal -->
  <AppModal
    v-model="isInterviewModalOpen"
    title="Contactar Candidato"
    subtitle="Indica el mensaje inicial y los detalles de contacto para notificar al candidato por correo electrónico."
    icon="calendar_month"
    icon-bg-class="bg-primary/10 text-primary"
    :close-on-overlay="!isSubmittingModal"
    :close-on-esc="!isSubmittingModal"
    max-width="md"
  >
    <div class="space-y-4">
      <div>
        <label
          class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
          >Mensaje Inicial (Ej: Fecha, Hora, Link de Meet/Zoom o
          requerimientos):</label
        >
        <textarea
          v-model="interviewDetails"
          rows="4"
          :disabled="isSubmittingModal"
          class="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-primary rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none transition disabled:opacity-60"
          placeholder="Ej: Lunes 24 de Julio a las 10:00 AM (GMT-6). Reunión de Teams: https://teams.microsoft.com/l/meetup-join/..."
        ></textarea>
      </div>
    </div>

    <template #footer>
      <button
        type="button"
        @click="isInterviewModalOpen = false"
        :disabled="isSubmittingModal"
        class="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Cancelar
      </button>
      <AppActionButton
        type="button"
        @click="submitInterviewTransition"
        :loading="isSubmittingModal"
        :disabled="!interviewDetails.trim()"
        loading-text="Enviando..."
        label="Confirmar y Contactar"
        spinner-size="xs"
        class="px-4 py-2 bg-primary hover:bg-primary-container text-white rounded-xl text-xs font-bold shadow-soft cursor-pointer"
      />
    </template>
  </AppModal>

  <!-- Rejection Reason Modal -->
  <AppModal
    v-model="isRejectModalOpen"
    title="Descartar Postulante"
    subtitle="Ingresa el motivo del descarte para notificar de forma automática por correo."
    icon="cancel"
    icon-bg-class="bg-rose-500/10 text-rose-600"
    :close-on-overlay="!isSubmittingModal"
    :close-on-esc="!isSubmittingModal"
    max-width="md"
  >
    <div class="space-y-4">
      <div>
        <label
          class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5"
        >
          Motivos Estandarizados de Descarte:
        </label>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
          <button
            type="button"
            @click="
              rejectionReason =
                'Perfil cubierto: La posición ha sido cubierta por otro candidato que completó el proceso.'
            "
            class="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-rose-400 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 transition text-left cursor-pointer"
          >
            👤 Perfil cubierto
          </button>
          <button
            type="button"
            @click="
              rejectionReason =
                'Experiencia requerida: El perfil no cumple con los años o especialidad técnica requerida para el puesto.'
            "
            class="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-rose-400 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 transition text-left cursor-pointer"
          >
            💼 Experiencia requerida
          </button>
          <button
            type="button"
            @click="
              rejectionReason =
                'Pretensión salarial: La expectativa económica del candidato excede el rango presupuestado para la vacante.'
            "
            class="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-rose-400 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 transition text-left cursor-pointer"
          >
            💰 Pretensión salarial
          </button>
        </div>

        <label
          class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1"
        >
          Detalle del Motivo / Mensaje Constructivo:
        </label>
        <textarea
          v-model="rejectionReason"
          rows="3"
          :disabled="isSubmittingModal"
          class="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-rose-500 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none transition disabled:opacity-60"
          placeholder="Selecciona uno de los motivos estandarizados o redacta una retroalimentación constructiva..."
        ></textarea>
      </div>
    </div>

    <template #footer>
      <button
        type="button"
        @click="isRejectModalOpen = false"
        :disabled="isSubmittingModal"
        class="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Cancelar
      </button>
      <AppActionButton
        type="button"
        @click="submitRejection"
        :loading="isSubmittingModal"
        :disabled="!rejectionReason.trim()"
        loading-text="Descartando..."
        label="Confirmar Descarte"
        spinner-size="xs"
        class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-soft cursor-pointer"
      />
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { useApplicants } from "~/composables/useApplicants";
import { useApplicantActions } from "~/composables/useApplicantActions";

const { selectedCandidate, isMobileDetailModalOpen } = useApplicants();
const {
  isInterviewModalOpen,
  interviewDetails,
  isRejectModalOpen,
  rejectionReason,
  isSubmittingModal,
  isCandidateUpdating,
  getStatusBadgeClass,
  getStatusLabel,
  advanceCandidateStage,
  triggerReject,
  submitInterviewTransition,
  submitRejection,
} = useApplicantActions();

import type { ApplicantCandidate } from "~/types";

const { openCandidateCv } = useApplicants();

const openPdfViewer = (candidate: ApplicantCandidate) => {
  openCandidateCv(candidate, "VIEW");
};
</script>
