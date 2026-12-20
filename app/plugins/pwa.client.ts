import { defineNuxtPlugin } from "#app";

export default defineNuxtPlugin(() => {
  if (!import.meta.client || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err) => {
      console.warn("[PWA] Service worker registration skipped:", err?.message);
    });
  });
});
