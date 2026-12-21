<template>
  <div
    class="max-w-7xl mx-auto px-4 py-8 w-full flex-grow flex flex-col min-h-[calc(100vh-8rem)] bg-background"
    role="main"
  >
    <!-- Page Header -->
    <div
      class="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
    >
      <div>
        <h1
          class="text-2xl font-bold text-on-background dark:text-slate-100 mb-2 flex items-center gap-2"
        >
          <span
            class="material-symbols-outlined text-indigo-600 dark:text-primary text-2xl"
            >gavel</span
          >
          Gestión de Apelaciones y Dictámenes
        </h1>
        <p class="text-on-surface-variant dark:text-slate-300 text-sm">
          Audita y resuelve en tiempo real las apelaciones presentadas por
          organizaciones y reclutadores.
        </p>
      </div>
      <!-- Connection status badge -->
      <div class="flex items-center gap-2">
        <span
          :class="[
            'w-2.5 h-2.5 rounded-full',
            wsConnected
              ? 'bg-emerald-500 animate-pulse'
              : 'bg-amber-500 animate-pulse',
          ]"
        ></span>
        <span
          class="text-xs font-bold text-on-surface-variant dark:text-slate-300"
        >
          {{ wsConnected ? "En linea" : "Conectando..." }}
        </span>
      </div>
    </div>

    <!-- Main Grid -->
    <div
      class="h-[calc(100dvh-11rem)] sm:h-[calc(100vh-10rem)] min-h-[320px] sm:min-h-[520px] flex flex-col lg:grid lg:grid-cols-12 bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 rounded-2xl flex-grow overflow-hidden shadow-soft animate-fade-in"
    >
      <AppealsList
        v-model:search-query="searchQuery"
        v-model:filter-type="filterType"
        :appeals-length="appeals.length"
        :filtered-appeals="filteredAppeals"
        :is-loading="isLoading"
        :selected-appeal-id="selectedAppealId"
        @select-appeal="selectAppeal"
      />

      <AppealWorkspace
        :active-appeal="activeAppeal"
        :is-processing-action="isProcessingAction"
        :is-loading-messages="isLoadingMessages"
        :is-sending="isSending"
        :org-message-count="orgMessageCount"
        :is-moderator-sender="isModeratorSender"
        @back-to-list="selectedAppealId = null"
        @resolve-org="resolveOrgAppeal"
        @resolve-vacancy="resolveVacancyAppeal"
        @send-message="sendMessage"
        @chat-ref="chatContainer = $event"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAppeals } from "~/composables/useAppeals";
import type { Appeal, AppealAttachment, AppealMessage } from "~/types";

useSeoMeta({
  title: "Gestión de Apelaciones - Moderación JobNet",
  description:
    "Bandeja de moderación para evaluar y resolver apelaciones de organizaciones y vacantes",
});

const {
  searchQuery,
  filterType,
  appeals,
  selectedAppealId,
  isLoading,
  isLoadingMessages,
  isSending,
  isProcessingAction,
  wsConnected,
  filteredAppeals,
  activeAppeal,
  orgMessageCount,
  chatContainer,
  fetchAppeals,
  connectWebSocket,
  closeWebSocket,
  selectAppeal: selectAppealRaw,
  resolveOrgAppeal: resolveOrgAppealRaw,
  resolveVacancyAppeal,
  sendMessage: sendMessageRaw,
  isModeratorSender: isModeratorSenderRaw,
} = useAppeals();

const selectAppeal = async (appeal: Appeal) => {
  await selectAppealRaw(appeal);
};

const resolveOrgAppeal = async (action: "approve" | "confirm") => {
  await resolveOrgAppealRaw(action === "approve" ? "cancel" : "confirm");
};

const sendMessage = async (
  text: string,
  attachment: AppealAttachment | null,
) => {
  await sendMessageRaw(text, attachment as unknown as Record<string, unknown>);
};

const isModeratorSender = (msg: AppealMessage): boolean =>
  Boolean(isModeratorSenderRaw(msg));

onMounted(async () => {
  await fetchAppeals();
  await connectWebSocket();
});

onUnmounted(() => {
  closeWebSocket();
});
</script>
