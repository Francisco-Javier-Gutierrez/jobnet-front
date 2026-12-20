<template>
  <div class="space-y-6">
    <!-- Ficha de Identificación Legal y Corporativa -->
    <div
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 p-4 sm:p-6 rounded-2xl shadow-soft border border-outline-variant/50 space-y-5"
    >
      <div class="border-b border-outline-variant/30 pb-3">
        <h2
          class="font-headline-sm text-lg sm:text-headline-sm text-on-surface flex items-center gap-2 leading-snug"
        >
          <span class="material-symbols-outlined text-primary shrink-0"
            >domain</span
          >
          <span>Ficha Institucional y Legal</span>
        </h2>
        <p class="text-xs text-on-surface-variant dark:text-slate-400 mt-1">
          Identificación formal, registro fiscal y datos de contacto de la
          organización.
        </p>
      </div>

      <div
        class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4"
      >
        <!-- Razón Social -->
        <div
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-primary shrink-0"
              >apartment</span
            >
            <span>Razón Social</span>
          </span>
          <p
            class="text-xs font-bold text-on-surface break-words leading-snug"
            :title="corporateRazonSocial"
          >
            {{ corporateRazonSocial }}
          </p>
        </div>

        <!-- Nombre Comercial -->
        <div
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-secondary shrink-0"
              >store</span
            >
            <span>Nombre Comercial</span>
          </span>
          <p
            class="text-xs font-bold text-on-surface break-words leading-snug"
            :title="corporateNombreComercial"
          >
            {{ corporateNombreComercial }}
          </p>
        </div>

        <!-- RFC Fiscal -->
        <div
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-emerald-600 shrink-0"
              >badge</span
            >
            <span>RFC (Identificador Fiscal)</span>
          </span>
          <p class="text-xs font-mono font-bold text-on-surface break-all">
            {{ company.rfc || "No registrado" }}
          </p>
        </div>

        <!-- Sector Corporativo -->
        <div
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-indigo-600 shrink-0"
              >category</span
            >
            <span>Sector / Industria</span>
          </span>
          <p
            class="text-xs font-medium text-on-surface break-words leading-snug"
          >
            {{ company.sector || "Sector no especificado" }}
          </p>
        </div>

        <!-- Tamaño de la Empresa -->
        <div
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-amber-600 shrink-0"
              >groups</span
            >
            <span>Tamaño de Organización</span>
          </span>
          <p
            class="text-xs font-medium text-on-surface break-words leading-snug"
          >
            {{ company.tamanoEmpresa || "50 - 200 colaboradores" }}
          </p>
        </div>

        <!-- Sede Principal / Ubicación -->
        <div
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-rose-600 shrink-0"
              >location_on</span
            >
            <span>Sede Principal</span>
          </span>
          <p
            class="text-xs font-medium text-on-surface break-words leading-snug"
            :title="companyLocation"
          >
            {{ company.location || "Ubicación no especificada" }}
          </p>
        </div>

        <!-- Correo de Contacto -->
        <div
          v-if="company.email"
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-primary shrink-0"
              >mail</span
            >
            <span>Correo Institucional</span>
          </span>
          <p class="text-xs font-medium text-on-surface break-all leading-snug">
            <a
              :href="`mailto:${company.email}`"
              class="text-primary hover:underline break-all"
            >
              {{ company.email }}
            </a>
          </p>
        </div>

        <!-- Teléfono de Contacto -->
        <div
          v-if="company.telefono"
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-emerald-600 shrink-0"
              >call</span
            >
            <span>Teléfono de Contacto</span>
          </span>
          <p class="text-xs font-medium text-on-surface break-words">
            {{ company.telefono }}
          </p>
        </div>

        <!-- Sitio Web Oficial -->
        <div
          v-if="company.website"
          class="min-w-0 p-3.5 sm:p-4 rounded-xl bg-surface-container-low/50 dark:bg-slate-800/40 border border-outline-variant/30 space-y-1"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1"
          >
            <span
              class="material-symbols-outlined text-sm text-secondary shrink-0"
              >language</span
            >
            <span>Portal Web Oficial</span>
          </span>
          <p class="text-xs font-medium text-on-surface break-all leading-snug">
            <a
              :href="companyWebsite"
              target="_blank"
              rel="noopener"
              class="text-primary hover:underline break-all"
            >
              {{ company.websiteDisplay || company.website }}
            </a>
          </p>
        </div>
      </div>
    </div>

    <!-- Acerca de nosotros / Biografía -->
    <div
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 p-4 sm:p-6 rounded-2xl shadow-soft border border-outline-variant/50 space-y-6"
    >
      <div>
        <h3
          class="font-headline-sm text-lg sm:text-headline-sm text-on-surface mb-3 flex items-center gap-2 border-b border-outline-variant/30 pb-2 leading-snug"
        >
          <span class="material-symbols-outlined text-primary shrink-0"
            >info</span
          >
          <span>Acerca de Nosotros</span>
        </h3>
        <p
          class="font-body-md text-sm sm:text-body-md text-on-surface-variant dark:text-slate-300 leading-relaxed break-words"
        >
          {{ company.about }}
        </p>
      </div>

      <!-- Misión y Visión Grid -->
      <div
        v-if="company.mision || company.vision"
        class="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4"
      >
        <div
          v-if="company.mision"
          class="min-w-0 bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 p-4 rounded-xl space-y-2"
        >
          <h4
            class="font-bold text-xs text-indigo-700 dark:text-primary flex items-center gap-1.5 uppercase tracking-wider"
          >
            <span
              class="material-symbols-outlined text-base text-indigo-600 shrink-0"
              >flag</span
            >
            <span>Misión Corporativa</span>
          </h4>
          <p
            class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed break-words"
          >
            {{ company.mision }}
          </p>
        </div>

        <div
          v-if="company.vision"
          class="min-w-0 bg-primary/10/50 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/50 p-4 rounded-xl space-y-2"
        >
          <h4
            class="font-bold text-xs text-primary dark:text-inverse-primary flex items-center gap-1.5 uppercase tracking-wider"
          >
            <span
              class="material-symbols-outlined text-base text-primary shrink-0"
              >visibility</span
            >
            <span>Visión Corporativa</span>
          </h4>
          <p
            class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed break-words"
          >
            {{ company.vision }}
          </p>
        </div>
      </div>

      <!-- Beneficios y Cultura Laboral -->
      <div
        v-if="company.beneficios"
        class="bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 p-4 rounded-xl space-y-2"
      >
        <h4
          class="font-bold text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 uppercase tracking-wider"
        >
          <span
            class="material-symbols-outlined text-base text-emerald-600 shrink-0"
            >card_giftcard</span
          >
          <span>Beneficios y Cultura Laboral</span>
        </h4>
        <p
          class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed whitespace-pre-line break-words"
        >
          {{ company.beneficios }}
        </p>
      </div>

      <!-- Presencia de Marca / Redes Oficiales -->
      <div
        v-if="webLinks && webLinks.length > 0"
        class="pt-4 border-t border-outline-variant/30"
      >
        <h4
          class="font-bold text-sm text-on-surface mb-3 flex items-center gap-1.5"
        >
          <span
            class="material-symbols-outlined text-primary text-base shrink-0"
            >public</span
          >
          <span>Presencia de Marca y Redes Oficiales</span>
        </h4>
        <div class="flex flex-wrap gap-2.5 sm:gap-3">
          <a
            v-for="link in webLinks"
            :key="link.name"
            :href="link.url"
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-surface-container hover:bg-surface-container-high border border-outline-variant/50 rounded-lg transition-colors text-xs font-semibold text-on-surface max-w-full min-w-0"
          >
            <span
              class="material-symbols-outlined text-primary text-base shrink-0"
              >{{ link.icon }}</span
            >
            <span class="truncate">{{ link.name }}</span>
          </a>
        </div>
      </div>
    </div>

    <!-- Documentos Corporativos Relevantes (ISO, NOMs, Certificados) -->
    <div
      v-if="companyDocuments.length > 0"
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 p-4 sm:p-6 rounded-2xl shadow-soft border border-outline-variant/50 space-y-4"
    >
      <h3
        class="font-headline-sm text-lg sm:text-headline-sm text-on-surface flex items-center gap-2 border-b border-outline-variant/30 pb-2 leading-snug"
      >
        <span
          class="material-symbols-outlined text-rose-600 dark:text-rose-400 shrink-0"
          >verified</span
        >
        <span>Documentos Corporativos Relevantes</span>
      </h3>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
        <CompanyDocumentCard
          v-for="doc in companyDocuments"
          :key="doc.id || doc.url || doc.nombre"
          :doc="doc"
          variant="indigo"
          @preview="$emit('previewDoc', $event)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { CompanyProfile, WebLinkItem } from "~/types";
import CompanyDocumentCard from "~/components/profiles/CompanyDocumentCard.vue";

const props = defineProps<{
  company: CompanyProfile;
  webLinks?: WebLinkItem[];
}>();

defineEmits<{
  (e: "previewDoc", doc: Record<string, unknown>): void;
}>();

interface CompanyDocument {
  id?: string;
  nombre?: string;
  tipo?: string;
  url?: string;
  [key: string]: unknown;
}

const companyLocation = computed(
  () => props.company.location as string | undefined,
);
const companyWebsite = computed(
  () => props.company.website as string | undefined,
);
const companyDocuments = computed<CompanyDocument[]>(() =>
  Array.isArray(props.company.documents)
    ? (props.company.documents as CompanyDocument[])
    : [],
);

const corporateRazonSocial = computed(() => {
  return (
    props.company.razonSocial ||
    props.company.nombre ||
    props.company.name ||
    "Organización Registrada"
  );
});

const corporateNombreComercial = computed(() => {
  return (
    props.company.nombreComercial ||
    props.company.name ||
    props.company.nombre ||
    "Organización Registrada"
  );
});
</script>
