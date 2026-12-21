<template>
  <div
    class="bg-surface-container-low/40 dark:bg-slate-800/40 border border-outline-variant/50 dark:border-slate-800 p-3.5 sm:p-4 rounded-xl flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-stretch xl:items-center justify-between gap-3 shadow-soft min-w-0"
  >
    <div class="flex items-start gap-3 min-w-0 flex-1">
      <div
        class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        :class="iconContainerClasses"
      >
        <span class="material-symbols-outlined text-xl">{{ iconName }}</span>
      </div>

      <div class="min-w-0 flex-1 space-y-1">
        <span
          class="inline-flex items-center max-w-full text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md border leading-tight break-words"
          :class="badgeClasses"
        >
          {{ doc.tipo || fallbackType }}
        </span>
        <p
          class="text-xs font-bold text-on-background leading-snug break-words line-clamp-2"
          :title="doc.nombre || 'Documento.pdf'"
        >
          {{ doc.nombre || "Documento.pdf" }}
        </p>
      </div>
    </div>

    <div
      class="flex flex-wrap items-center justify-end sm:justify-start lg:justify-end xl:justify-start gap-2 flex-shrink-0 pt-2 border-t border-outline-variant/20 sm:pt-0 sm:border-t-0 lg:pt-2 lg:border-t xl:pt-0 xl:border-t-0"
    >
      <button
        type="button"
        @click="$emit('preview', doc)"
        class="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-indigo-600 dark:text-primary font-bold text-xs rounded-lg transition inline-flex items-center justify-center gap-1 shadow-soft active:scale-95 whitespace-nowrap"
      >
        <span class="material-symbols-outlined text-sm">visibility</span>
        <span>Ver</span>
      </button>
      <a
        v-if="doc.url"
        :href="secureDocUrl || doc.url"
        download
        target="_blank"
        rel="noopener"
        aria-label="Descargar documento"
        title="Descargar documento"
        class="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold text-xs rounded-lg transition inline-flex items-center justify-center gap-1 shadow-soft active:scale-95 whitespace-nowrap"
      >
        <span class="material-symbols-outlined text-sm">download</span>
        <span class="sm:hidden lg:inline xl:hidden">Descargar</span>
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useSecureFileUrl } from "~/composables/useSecureFile";
import type { CompanyVerificationDoc } from "~/types";

export interface CompanyDocItem extends Partial<CompanyVerificationDoc> {
  id?: string;
  [key: string]: unknown;
}

const props = withDefaults(
  defineProps<{
    doc: CompanyDocItem;
    variant?: "emerald" | "indigo";
  }>(),
  {
    variant: "indigo",
  },
);

defineEmits<{
  (e: "preview", doc: CompanyDocItem): void;
}>();

const { secureUrl: secureDocUrl } = useSecureFileUrl(() =>
  typeof props.doc?.url === "string" ? props.doc.url : "",
);

const isEmerald = computed(() => props.variant === "emerald");

const iconName = computed(() =>
  isEmerald.value ? "verified" : "workspace_premium",
);

const fallbackType = computed(() =>
  isEmerald.value ? "Constancia Fiscal" : "Certificación",
);

const iconContainerClasses = computed(() =>
  isEmerald.value
    ? "bg-emerald-600/10 text-emerald-600"
    : "bg-indigo-600/10 text-indigo-600",
);

const badgeClasses = computed(() =>
  isEmerald.value
    ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
    : "bg-indigo-100 dark:bg-primary/15 text-indigo-700 dark:text-primary border-indigo-200 dark:border-primary/20",
);
</script>
