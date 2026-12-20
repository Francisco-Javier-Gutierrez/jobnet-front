import { watch } from "vue";
import { useAuth } from "#imports";
import { setAuthSessionSnapshot } from "~/composables/useApiClient";

/**
 * Mirrors the reactive auth session into the API client snapshot so every
 * request made from event handlers or Pinia actions can attach the current
 * Cognito token even when the Nuxt composable context is no longer active.
 */
export default defineNuxtPlugin(() => {
  const { data: session } = useAuth();
  watch(
    session,
    (value) => {
      setAuthSessionSnapshot(value);
    },
    { immediate: true, deep: true },
  );
});
