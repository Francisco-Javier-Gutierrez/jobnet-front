import { defineNuxtPlugin } from "#app";
import { syncBodyScrollLock } from "~/utils/scrollLock";

export default defineNuxtPlugin((nuxtApp) => {
  if (!import.meta.client) return;

  let rafId: number | null = null;
  const scheduleSync = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = null;
      syncBodyScrollLock(document);
    });
  };

  const observer = new MutationObserver(scheduleSync);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "class",
      "style",
      "data-modal-active",
      "aria-modal",
      "data-scroll-lock",
    ],
  });

  nuxtApp.hook("page:finish", scheduleSync);
  syncBodyScrollLock(document);
});
