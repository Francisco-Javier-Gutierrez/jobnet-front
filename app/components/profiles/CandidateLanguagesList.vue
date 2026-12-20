<template>
  <div>
    <h2
      class="font-headline-md text-headline-md text-on-background dark:text-slate-100 mb-md flex items-center gap-sm border-b border-surface-container dark:border-slate-800 pb-sm"
    >
      <span class="material-symbols-outlined text-primary">translate</span>
      Idiomas
    </h2>
    <div v-if="idiomas && idiomas.length > 0" class="flex flex-wrap gap-2">
      <span
        v-for="(lang, idx) in idiomas"
        :key="`${lang}-${idx}`"
        class="bg-primary/10 dark:bg-primary/20 text-primary dark:text-inverse-primary font-bold text-xs px-3.5 py-1.5 rounded-full border border-primary/20 dark:border-primary/40 shadow-soft"
      >
        {{ lang }}
      </span>
    </div>
    <p
      v-else
      class="font-body-md text-body-md text-on-surface-variant dark:text-slate-300 italic"
    >
      No se han registrado idiomas aún.
    </p>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  idiomas: string[];
}>();
</script>
