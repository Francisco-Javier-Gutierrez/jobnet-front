<template>
  <div
    class="bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 rounded-2xl p-6 flex flex-col gap-4 shadow-soft"
  >
    <div class="flex items-center justify-between flex-wrap gap-2">
      <h2
        class="text-base font-bold text-on-background flex items-center gap-2"
      >
        <span class="material-symbols-outlined text-primary">translate</span>
        Idiomas y Nivel de Dominio
      </h2>
      <span
        class="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400"
      >
        {{ idiomas.length }} registrado(s)
      </span>
    </div>

    <p class="text-xs text-on-surface-variant dark:text-slate-400">
      Agrega los idiomas que manejas y selecciona tu nivel de dominio para
      mostrarlos en tu perfil y en tu CV.
    </p>

    <div
      class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
    >
      <input
        v-model="newLanguage"
        @keydown.enter.prevent="addLanguage"
        type="text"
        placeholder="Ej. Inglés, Francés, Alemán..."
        class="flex-1 min-w-0 bg-surface dark:bg-slate-800 border border-outline-variant/60 focus:border-primary rounded-xl px-3.5 py-2 text-xs text-on-background dark:text-slate-100 outline-none transition"
      />
      <div class="sm:w-52 shrink-0">
        <AppSelect
          v-model="selectedLevel"
          :options="[...LANGUAGE_LEVELS]"
          aria-label="Nivel de idioma"
          placeholder="Nivel"
        />
      </div>
      <button
        type="button"
        @click="addLanguage"
        :disabled="!newLanguage.trim()"
        class="bg-primary hover:bg-primary/90 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer active:scale-95 shrink-0"
      >
        <span class="material-symbols-outlined text-sm">add</span>
        Agregar
      </button>
    </div>

    <div
      v-if="idiomas.length === 0"
      class="text-xs text-on-surface-variant dark:text-slate-400 italic py-3 text-center bg-surface-container-low/30 rounded-xl border border-dashed border-outline-variant/50"
    >
      No has agregado idiomas todavía.
    </div>

    <div v-else class="flex flex-wrap gap-2">
      <span
        v-for="(lang, idx) in idiomas"
        :key="`${lang}-${idx}`"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 dark:bg-primary/20 text-primary dark:text-inverse-primary border border-primary/20 dark:border-primary/40 text-xs font-semibold"
      >
        <span>{{ lang }}</span>
        <button
          type="button"
          @click="removeLanguage(idx)"
          class="hover:text-rose-500 font-bold ml-0.5 cursor-pointer transition leading-none"
          title="Eliminar idioma"
        >
          ×
        </button>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

const LANGUAGE_LEVELS = [
  "Nativo",
  "Básico (A1–A2)",
  "Intermedio (B1–B2)",
  "Avanzado (C1–C2)",
  "Fluido / Profesional",
] as const;

const props = defineProps<{
  idiomas: string[];
}>();

const emit = defineEmits<{
  (e: "update:idiomas", value: string[]): void;
}>();

const newLanguage = ref("");
const selectedLevel = ref<string>("Intermedio (B1–B2)");

const addLanguage = () => {
  const clean = newLanguage.value.trim();
  if (!clean) return;
  const formatted = clean.includes("(")
    ? clean
    : `${clean} (${selectedLevel.value})`;

  if (!props.idiomas.some((l) => l.toLowerCase() === formatted.toLowerCase())) {
    emit("update:idiomas", [...props.idiomas, formatted]);
  }
  newLanguage.value = "";
};

const removeLanguage = (index: number) => {
  const updated = [...props.idiomas];
  updated.splice(index, 1);
  emit("update:idiomas", updated);
};
</script>
