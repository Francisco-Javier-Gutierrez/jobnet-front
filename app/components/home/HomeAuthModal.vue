<template>
  <Teleport to="body">
    <Transition name="home-auth-popup" :duration="{ enter: 240, leave: 180 }">
      <div
        v-if="showAuthModal"
        ref="overlayRef"
        class="fixed inset-0 z-[99950] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm overflow-y-auto"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        data-modal-active="true"
        @click.self="$emit('close')"
        @keydown.esc.stop="$emit('close')"
      >
        <div
          class="home-auth-popup-panel bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 w-full max-w-md my-auto max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 rounded-2xl shadow-lift text-center space-y-5"
          @click.stop
        >
          <div
            class="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto shadow-inner"
          >
            <span class="material-symbols-outlined text-3xl">lock</span>
          </div>
          <div class="space-y-2">
            <h3 class="text-lg font-bold text-on-background">
              Acción Protegida
            </h3>
            <p
              class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed"
            >
              Para dar me gusta, guardar en marcadores o interactuar con
              publicaciones, necesitas contar con una cuenta profesional en
              JobNet.
            </p>
          </div>
          <div class="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              @click="$emit('close')"
              class="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-on-surface-variant dark:text-slate-300 font-bold text-xs py-2.5 px-4 rounded-xl transition"
            >
              Cancelar
            </button>
            <button
              type="button"
              @click="$emit('login')"
              class="bg-primary hover:bg-primary-container text-white font-bold text-xs py-2.5 px-4 rounded-xl transition shadow-sm"
            >
              Iniciar Sesión
            </button>
          </div>
          <p class="text-[10px] text-on-surface-variant dark:text-slate-300/70">
            ¿Aún no tienes cuenta?
            <NuxtLink
              to="/register"
              class="text-primary font-bold hover:underline"
              >Registrarse</NuxtLink
            >
          </p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from "vue";

const props = defineProps<{
  showAuthModal: boolean;
}>();

defineEmits<{
  (e: "close"): void;
  (e: "login"): void;
}>();

const overlayRef = ref<HTMLElement | null>(null);

watch(
  () => props.showAuthModal,
  async (open) => {
    if (open) {
      await nextTick();
      overlayRef.value?.focus({ preventScroll: true });
    }
  },
  { immediate: true },
);
</script>

<style scoped>
.home-auth-popup-enter-active {
  transition: opacity 220ms ease-out;
}

.home-auth-popup-leave-active {
  transition: opacity 180ms ease-in;
}

.home-auth-popup-enter-from,
.home-auth-popup-leave-to {
  opacity: 0;
}

.home-auth-popup-enter-active .home-auth-popup-panel {
  transition:
    opacity 240ms cubic-bezier(0.16, 1, 0.3, 1),
    transform 240ms cubic-bezier(0.16, 1, 0.3, 1);
}

.home-auth-popup-leave-active .home-auth-popup-panel {
  transition:
    opacity 170ms cubic-bezier(0.4, 0, 1, 1),
    transform 170ms cubic-bezier(0.4, 0, 1, 1);
}

.home-auth-popup-enter-from .home-auth-popup-panel,
.home-auth-popup-leave-to .home-auth-popup-panel {
  opacity: 0;
  transform: translateY(10px) scale(0.93);
}
</style>
