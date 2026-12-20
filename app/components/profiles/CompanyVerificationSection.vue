<template>
  <div class="space-y-6">
    <!-- Main Verification Status Card -->
    <div
      class="p-4 sm:p-6 md:p-8 rounded-2xl border transition-all duration-300 shadow-soft"
      :class="statusCardClasses"
    >
      <div
        class="flex flex-col md:flex-row md:items-center justify-between gap-5 md:gap-6"
      >
        <div class="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
          <div
            class="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-md"
            :class="badgeIconBoxClasses"
          >
            <span class="material-symbols-outlined text-2xl sm:text-4xl">
              {{ statusIcon }}
            </span>
          </div>
          <div class="space-y-1.5 min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <span
                class="inline-flex items-center max-w-full text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shadow-xs leading-tight break-words"
                :class="statusPillClasses"
              >
                {{ statusLabel }}
              </span>
              <span
                class="text-xs text-on-surface-variant dark:text-slate-400 break-words min-w-0"
              >
                Identificador: {{ company.rfc || "Validación Institucional" }}
              </span>
            </div>
            <h2
              class="text-lg sm:text-xl md:text-2xl font-bold text-on-surface leading-snug break-words"
            >
              {{ statusHeading }}
            </h2>
            <p
              class="text-xs md:text-sm text-on-surface-variant dark:text-slate-300 max-w-2xl leading-relaxed break-words"
            >
              {{ statusDescription }}
            </p>
          </div>
        </div>

        <div
          v-if="isVerified"
          class="flex flex-wrap md:flex-col items-start sm:items-center md:items-end justify-between border-t md:border-t-0 md:border-l border-outline-variant/30 pt-4 md:pt-0 md:pl-6 gap-3 md:gap-2 flex-shrink-0 w-full md:w-auto"
        >
          <div class="text-left md:text-right">
            <span
              class="text-[11px] uppercase tracking-wider text-slate-500 font-bold block"
            >
              Garantía de Confianza
            </span>
            <span
              class="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 md:justify-end"
            >
              <span class="material-symbols-outlined text-[16px] shrink-0"
                >verified_user</span
              >
              <span>Acreditación Oficial</span>
            </span>
          </div>
          <div class="text-left md:text-right">
            <span class="text-[10px] text-slate-400 block"
              >Sello emitido por</span
            >
            <span class="text-xs font-bold text-on-surface"
              >JobNet Plataforma</span
            >
          </div>
        </div>
      </div>
    </div>

    <!-- Validation Method Applied -->
    <div
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 p-4 sm:p-6 rounded-2xl shadow-soft border border-outline-variant/50 space-y-4"
    >
      <h3
        class="text-base font-bold text-on-surface flex items-center gap-2 border-b border-outline-variant/30 pb-3 leading-snug"
      >
        <span class="material-symbols-outlined text-primary text-xl shrink-0"
          >fact_check</span
        >
        <span>Métodos de Validación Institucional</span>
      </h3>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
        <!-- Método 1: Validación por Dominio Corporativo Privado (RN-3) -->
        <div
          class="p-3.5 sm:p-4 rounded-xl border transition flex flex-col justify-between gap-3 min-w-0"
          :class="[
            isDomainVerified
              ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/60'
              : 'bg-surface-container-low/50 dark:bg-slate-800/40 border-outline-variant/40',
          ]"
        >
          <div class="space-y-2 min-w-0">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="flex items-start gap-2 min-w-0 flex-1">
                <span
                  class="material-symbols-outlined text-lg shrink-0 mt-0.5"
                  :class="
                    isDomainVerified
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  "
                >
                  alternate_email
                </span>
                <h4
                  class="font-bold text-xs uppercase tracking-wider text-on-surface leading-snug break-words min-w-0"
                >
                  Dominio Corporativo Privado (RN-3)
                </h4>
              </div>
              <span
                class="text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                :class="
                  isDomainVerified
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                "
              >
                <span class="material-symbols-outlined text-[13px]">
                  {{ isDomainVerified ? "check" : "schedule" }}
                </span>
                {{ isDomainVerified ? "Acreditado" : "Pendiente" }}
              </span>
            </div>
            <p
              class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed break-words"
            >
              Verificación criptográfica del dominio de correo empresarial
              registrado (excluyendo proveedores genéricos o de riesgo),
              asegurando que los comunicados provienen de la institución
              legítima.
            </p>
          </div>
          <div
            class="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-400 pt-2 border-t border-outline-variant/20 flex items-start gap-1.5 min-w-0"
          >
            <span
              class="material-symbols-outlined text-sm text-primary shrink-0 mt-0.5"
              >link</span
            >
            <span class="min-w-0 break-all"
              >Dominio: {{ companyDomainDisplay }}</span
            >
          </div>
        </div>

        <!-- Método 2: Validación Fiscal Documental SAT -->
        <div
          class="p-3.5 sm:p-4 rounded-xl border transition flex flex-col justify-between gap-3 min-w-0"
          :class="[
            isFiscalVerified
              ? 'bg-indigo-50/40 dark:bg-indigo-950/20 border-indigo-200/80 dark:border-primary/20/60'
              : 'bg-surface-container-low/50 dark:bg-slate-800/40 border-outline-variant/40',
          ]"
        >
          <div class="space-y-2 min-w-0">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="flex items-start gap-2 min-w-0 flex-1">
                <span
                  class="material-symbols-outlined text-lg shrink-0 mt-0.5"
                  :class="
                    isFiscalVerified
                      ? 'text-indigo-600 dark:text-primary'
                      : 'text-slate-400'
                  "
                >
                  account_balance
                </span>
                <h4
                  class="font-bold text-xs uppercase tracking-wider text-on-surface leading-snug break-words min-w-0"
                >
                  Cotejo Fiscal Documental (SAT)
                </h4>
              </div>
              <span
                class="text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                :class="
                  isFiscalVerified
                    ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-primary'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                "
              >
                <span class="material-symbols-outlined text-[13px]">
                  {{ isFiscalVerified ? "check" : "schedule" }}
                </span>
                {{ isFiscalVerified ? "Acreditado" : "Pendiente" }}
              </span>
            </div>
            <p
              class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed break-words"
            >
              Validación de la personalidad jurídica mediante cotejo de sintaxis
              y registro formal de RFC ante las autoridades tributarias,
              respaldado por la Constancia de Situación Fiscal.
            </p>
          </div>
          <div
            class="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-400 pt-2 border-t border-outline-variant/20 flex items-start gap-1.5 min-w-0"
          >
            <span
              class="material-symbols-outlined text-sm text-indigo-600 shrink-0 mt-0.5"
              >badge</span
            >
            <span class="min-w-0 break-all"
              >RFC Registrado: {{ company.rfc || "En trámite" }}</span
            >
          </div>
        </div>
      </div>
    </div>

    <!-- Trust Guarantees for Candidates (4 Pillars) -->
    <div
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 p-4 sm:p-6 rounded-2xl shadow-soft border border-outline-variant/50 space-y-4"
    >
      <h3
        class="text-base font-bold text-on-surface flex items-center gap-2 border-b border-outline-variant/30 pb-3 leading-snug"
      >
        <span
          class="material-symbols-outlined text-emerald-600 text-xl shrink-0"
          >shield</span
        >
        <span>Garantías de Confianza para Candidatos</span>
      </h3>

      <div
        class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
      >
        <div
          class="p-3.5 sm:p-4 rounded-xl bg-surface-container-low/40 dark:bg-slate-800/40 border border-outline-variant/40 space-y-2 min-w-0"
        >
          <div
            class="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center"
          >
            <span class="material-symbols-outlined text-lg">gavel</span>
          </div>
          <h4 class="font-bold text-xs text-on-surface break-words">
            Autenticidad Jurídica
          </h4>
          <p
            class="text-[11px] text-on-surface-variant dark:text-slate-300 leading-normal break-words"
          >
            Persona moral acreditada legalmente, mitigando riesgos de
            suplantación corporativa.
          </p>
        </div>

        <div
          class="p-3.5 sm:p-4 rounded-xl bg-surface-container-low/40 dark:bg-slate-800/40 border border-outline-variant/40 space-y-2 min-w-0"
        >
          <div
            class="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-primary/15 text-indigo-700 dark:text-primary flex items-center justify-center"
          >
            <span class="material-symbols-outlined text-lg">policy</span>
          </div>
          <h4 class="font-bold text-xs text-on-surface break-words">
            Ofertas Legítimas
          </h4>
          <p
            class="text-[11px] text-on-surface-variant dark:text-slate-300 leading-normal break-words"
          >
            Supervisión activa contra cobros indebidos a postulantes, vacantes
            fantasma o discrepancias salariales.
          </p>
        </div>

        <div
          class="p-3.5 sm:p-4 rounded-xl bg-surface-container-low/40 dark:bg-slate-800/40 border border-outline-variant/40 space-y-2 min-w-0"
        >
          <div
            class="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center"
          >
            <span class="material-symbols-outlined text-lg">forum</span>
          </div>
          <h4 class="font-bold text-xs text-on-surface break-words">
            Canal Directo Seguro
          </h4>
          <p
            class="text-[11px] text-on-surface-variant dark:text-slate-300 leading-normal break-words"
          >
            Interacción con reclutadores autorizados bajo protocolo de
            mensajería formal y auditable.
          </p>
        </div>

        <div
          class="p-3.5 sm:p-4 rounded-xl bg-surface-container-low/40 dark:bg-slate-800/40 border border-outline-variant/40 space-y-2 min-w-0"
        >
          <div
            class="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center"
          >
            <span class="material-symbols-outlined text-lg">lock</span>
          </div>
          <h4 class="font-bold text-xs text-on-surface break-words">
            Privacidad del CV
          </h4>
          <p
            class="text-[11px] text-on-surface-variant dark:text-slate-300 leading-normal break-words"
          >
            Tus datos curriculares se protegen bajo estrictas directivas de
            confidencialidad institucional.
          </p>
        </div>
      </div>
    </div>

    <!-- Verification Supporting Documents (If Any) -->
    <div
      v-if="verificationDocs && verificationDocs.length > 0"
      class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 p-4 sm:p-6 rounded-2xl shadow-soft border border-outline-variant/50 space-y-4"
    >
      <h3
        class="text-base font-bold text-on-surface flex items-center gap-2 border-b border-outline-variant/30 pb-3 leading-snug"
      >
        <span class="material-symbols-outlined text-indigo-600 text-xl shrink-0"
          >description</span
        >
        <span>Documentación Probatoria de Verificación</span>
      </h3>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
        <CompanyDocumentCard
          v-for="doc in verificationDocs"
          :key="doc.id || doc.url || doc.nombre"
          :doc="doc"
          variant="emerald"
          @preview="$emit('previewDoc', $event)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { CompanyProfile } from "~/types";
import CompanyDocumentCard from "~/components/profiles/CompanyDocumentCard.vue";

const props = defineProps<{
  company: CompanyProfile;
}>();

defineEmits<{
  (e: "previewDoc", doc: Record<string, unknown>): void;
}>();

const normalizedStatus = computed(() => {
  const status = (
    props.company.estatusVerificacion ||
    (props.company.organizacionVerificada || props.company.verified
      ? "VERIFICADA"
      : "PENDIENTE")
  ).toUpperCase();

  if (
    props.company.suspensionStatus === "SUSPENDIDA" ||
    props.company.estatus === "SUSPENDIDA"
  ) {
    return "SUSPENDIDA";
  }
  if (status.includes("VERIFICAD")) return "VERIFICADA";
  if (status.includes("REVISION") || status.includes("REVISIÓN"))
    return "EN_REVISION";
  return "PENDIENTE";
});

const isVerified = computed(() => normalizedStatus.value === "VERIFICADA");
const isRevision = computed(() => normalizedStatus.value === "EN_REVISION");

const isDomainVerified = computed(() => {
  if (isVerified.value) return true;
  return Boolean(
    props.company.metodoVerificacion === "DOMINIO_CORPORATIVO" ||
    props.company.dominioVerificado,
  );
});

const isFiscalVerified = computed(() => {
  if (isVerified.value) return true;
  return Boolean(
    props.company.metodoVerificacion === "VALIDACION_SAT" ||
    (props.company.rfc && props.company.rfc.length >= 12),
  );
});

const statusLabel = computed(() => {
  if (isVerified.value) return "Organización Verificada";
  if (isRevision.value) return "Verificación en Trámite";
  return "Sin Verificación Oficial";
});

const statusHeading = computed(() => {
  if (isVerified.value)
    return "Distintivo Oficial de Verificación Institucional";
  if (isRevision.value) return "Trámite de Verificación en Revisión Activa";
  return "Estatus de Registro No Verificado";
});

const statusDescription = computed(() => {
  if (isVerified.value) {
    return "Esta organización ha acreditado formalmente su existencia jurídica, identidad fiscal y propiedad de dominio corporativo ante JobNet. Las vacantes emitidas cuentan con el respaldo de confianza de la plataforma.";
  }
  if (isRevision.value) {
    return "El expediente institucional de esta empresa se encuentra en fase de validación probatoria por parte de nuestro equipo de moderación.";
  }
  return "Esta organización aún no ha completado el procedimiento probatorio de verificación fiscal o de dominio. Se recomienda a los candidatos ejercer las precauciones habituales.";
});

const statusIcon = computed(() => {
  if (isVerified.value) return "verified";
  if (isRevision.value) return "pending";
  return "shield";
});

const statusCardClasses = computed(() => {
  if (isVerified.value) {
    return "bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border-emerald-500/30 dark:border-emerald-500/20";
  }
  if (isRevision.value) {
    return "bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent border-amber-500/30 dark:border-amber-500/20";
  }
  return "bg-surface-container-low dark:bg-slate-800/40 border-outline-variant/40";
});

const badgeIconBoxClasses = computed(() => {
  if (isVerified.value) {
    return "bg-emerald-600 text-white shadow-emerald-500/20";
  }
  if (isRevision.value) {
    return "bg-amber-500 text-white shadow-amber-500/20";
  }
  return "bg-slate-400 text-white shadow-slate-400/20";
});

const statusPillClasses = computed(() => {
  if (isVerified.value) {
    return "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800";
  }
  if (isRevision.value) {
    return "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800";
  }
  return "bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
});

const companyDomainDisplay = computed(() => {
  const website = props.company.website;
  if (typeof website === "string" && website) {
    return website.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  }
  if (props.company.email && props.company.email.includes("@")) {
    return props.company.email.split("@")[1];
  }
  return "dominio-corporativo.com";
});

const verificationDocs = computed(() => {
  if (
    Array.isArray(props.company.documentosVerificacion) &&
    props.company.documentosVerificacion.length > 0
  ) {
    return props.company.documentosVerificacion;
  }
  if (
    Array.isArray(props.company.documents) &&
    props.company.documents.length > 0
  ) {
    return props.company.documents;
  }
  return [];
});
</script>
