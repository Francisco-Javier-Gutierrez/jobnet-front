<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0 translate-y-3"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-3"
  >
    <aside
      v-if="visible"
      role="status"
      aria-live="polite"
      data-testid="terms-update-banner"
      class="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-[900] bg-surface-container-lowest dark:bg-slate-900 border border-primary/30 dark:border-primary/40 rounded-2xl p-4 shadow-2xl flex items-start gap-3"
    >
      <div
        class="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5"
      >
        <span class="material-symbols-outlined text-xl">gavel</span>
      </div>

      <div class="flex-1 min-w-0 space-y-2">
        <div class="flex items-start justify-between gap-2">
          <p class="text-xs font-bold text-on-background dark:text-slate-100">
            Actualización de Términos (v{{ currentTerms.version }})
          </p>
          <button
            type="button"
            aria-label="Cerrar aviso"
            class="text-on-surface-variant hover:text-on-background dark:text-slate-400 dark:hover:text-slate-200 p-0.5 cursor-pointer"
            @click="dismiss"
          >
            <span class="material-symbols-outlined text-base">close</span>
          </button>
        </div>

        <p
          class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed line-clamp-3"
        >
          {{ currentTerms.summary }}
        </p>

        <div class="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            data-testid="terms-banner-review-btn"
            class="px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold transition cursor-pointer"
            @click="goToTerms"
          >
            Revisar términos
          </button>
          <button
            type="button"
            data-testid="terms-banner-dismiss-btn"
            class="px-3 py-1.5 rounded-xl border border-outline-variant/50 dark:border-slate-700 text-xs font-semibold text-on-surface-variant dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            @click="dismiss"
          >
            Entendido
          </button>
        </div>
      </div>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useAuth, useRoute, useRouter } from "#imports";
import { useTerms } from "~/composables/useTerms";

const STORAGE_KEY = "jobnet_seen_terms_version";
const HIDDEN_ROUTES = [
  "/terms",
  "/login",
  "/register",
  "/verify-otp",
  "/forgot-password",
  "/reset-password",
  "/link-account",
];

const { status } = useAuth();
const route = useRoute();
const router = useRouter();
const { currentTerms, fetchCurrentTerms } = useTerms();

const dismissedVersion = ref<string>("");
const fetched = ref(false);

const syncSeenVersion = () => {
  if (typeof window === "undefined") return;
  try {
    dismissedVersion.value = window.localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    dismissedVersion.value = "";
  }
};

const markSeen = (version: string) => {
  dismissedVersion.value = version;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, version);
  } catch {
    // Ignore storage quota or restricted context errors
  }
};

const loadTermsIfNeeded = async () => {
  if (status.value !== "authenticated" || fetched.value) return;
  fetched.value = true;
  await fetchCurrentTerms();
};

onMounted(() => {
  syncSeenVersion();
  loadTermsIfNeeded();
});

watch(
  () => status.value,
  () => {
    loadTermsIfNeeded();
  },
);

const isHiddenRoute = computed(() =>
  HIDDEN_ROUTES.some((prefix) => route.path.startsWith(prefix)),
);

const visible = computed(() => {
  if (status.value !== "authenticated") return false;
  if (isHiddenRoute.value) return false;
  const ver = currentTerms.value.version;
  if (!ver || ver === "1.0.0") return false;
  return dismissedVersion.value !== ver;
});

const dismiss = () => {
  markSeen(currentTerms.value.version);
};

const goToTerms = () => {
  markSeen(currentTerms.value.version);
  router.push("/terms");
};
</script>
