<template>
  <div class="relative">
    <input
      v-bind="$attrs"
      :value="modelValue"
      :type="showPassword ? 'text' : 'password'"
      :class="inputClass"
      @input="onInput"
    />
    <button
      type="button"
      class="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition p-1 cursor-pointer"
      :aria-label="showPassword ? 'Ocultar contraseña' : 'Ver contraseña'"
      :aria-pressed="showPassword"
      @click="showPassword = !showPassword"
    >
      <span class="material-symbols-outlined text-lg">{{
        showPassword ? "visibility_off" : "visibility"
      }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

defineOptions({
  inheritAttrs: false,
});

withDefaults(
  defineProps<{
    modelValue?: string;
    inputClass?: string;
  }>(),
  {
    modelValue: "",
    inputClass:
      "w-full bg-[#F1F5F9] dark:bg-slate-800/80 border border-[#F1F5F9] dark:border-slate-700 hover:border-outline focus:border-primary rounded-xl px-4 py-3 pr-11 text-sm text-on-background dark:text-slate-100 outline-none transition-colors",
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const showPassword = ref(false);

const onInput = (event: Event) => {
  const target = event.target as HTMLInputElement | null;
  emit("update:modelValue", target?.value ?? "");
};
</script>
