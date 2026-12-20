<template>
  <span
    class="inline-flex items-center justify-center shrink-0 select-none overflow-hidden bg-white ring-1 ring-slate-900/10 dark:ring-white/15 shadow-sm"
    :class="[sizeClass, props.rounded ? 'rounded-[28%]' : 'rounded-lg']"
    aria-hidden="true"
  >
    <img
      src="/logotipo.svg"
      alt=""
      class="h-full w-full object-contain"
      draggable="false"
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
  if (props.size === "sm") return "h-9 w-9 p-1";
  if (props.size === "lg") return "h-20 w-20 p-2.5";
  return "h-11 w-11 p-1.5";
});
</script>
