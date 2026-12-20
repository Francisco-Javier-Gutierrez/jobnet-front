<template>
  <span
    class="inline-flex items-center justify-center font-display font-extrabold text-white select-none shrink-0 relative"
    :class="sizeClass"
    :style="{
      background:
        'linear-gradient(135deg, #2450E6 0%, #1B3FA8 48%, #0891B2 100%)',
      borderRadius: rounded ? '30%' : '10px',
      boxShadow: '0 10px 20px -10px rgba(36,80,230,.65)',
    }"
    aria-hidden="true"
  >
    J
    <span
      v-if="dot"
      class="absolute rounded-full bg-tertiary"
      :class="dotClass"
    />
  </span>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    size?: "sm" | "md" | "lg";
    rounded?: boolean;
    dot?: boolean;
  }>(),
  { size: "md", rounded: true, dot: true },
);

const sizeClass = computed(() => {
  if (props.size === "sm") return "h-8 w-8 text-base";
  if (props.size === "lg") return "h-16 w-16 text-3xl";
  return "h-10 w-10 text-xl";
});

const dotClass = computed(() => {
  if (props.size === "sm") return "h-1.5 w-1.5 right-1 top-1";
  if (props.size === "lg") return "h-2.5 w-2.5 right-2.5 top-2.5";
  return "h-2 w-2 right-1.5 top-1.5";
});
</script>
