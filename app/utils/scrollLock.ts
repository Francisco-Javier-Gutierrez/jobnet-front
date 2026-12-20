export const SCROLL_LOCK_CLASS = "jobnet-scroll-lock";

export const SCROLL_LOCK_SELECTOR = [
  '[data-modal-active="true"]',
  '[role="dialog"][aria-modal="true"]',
  '[data-scroll-lock="true"]',
  ".fixed.inset-0",
].join(", ");

function isOverlayVisible(el: Element, doc: Document): boolean {
  const win = doc.defaultView;
  if (!win) return true;
  const style = win.getComputedStyle(el);
  return style.display !== "none" && style.visibility !== "hidden";
}

/**
 * Returns true when at least one visible modal, bottom sheet, or full-screen
 * navigation overlay is currently mounted in the DOM.
 */
export function hasActiveScrollLockOverlay(doc: Document): boolean {
  const candidates = doc.querySelectorAll(SCROLL_LOCK_SELECTOR);
  for (const el of candidates) {
    if (isOverlayVisible(el, doc)) {
      return true;
    }
  }
  return false;
}

/**
 * Synchronizes the global scroll-lock class on `<html>` based on whether any
 * modal or overlay is currently open, safely supporting stacked modals.
 */
export function syncBodyScrollLock(doc: Document = document): boolean {
  if (!doc?.documentElement) return false;
  const locked = hasActiveScrollLockOverlay(doc);
  doc.documentElement.classList.toggle(SCROLL_LOCK_CLASS, locked);
  return locked;
}
