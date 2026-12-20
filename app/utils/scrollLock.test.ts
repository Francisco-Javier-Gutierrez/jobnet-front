import { describe, it, expect, beforeEach } from "vitest";
import {
  SCROLL_LOCK_CLASS,
  hasActiveScrollLockOverlay,
  syncBodyScrollLock,
} from "./scrollLock";

describe("scrollLock", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.documentElement.classList.remove(SCROLL_LOCK_CLASS);
  });

  it("unlocks scroll when no modal or overlay is active", () => {
    document.body.innerHTML = `<main><div>Contenido normal</div></main>`;
    expect(hasActiveScrollLockOverlay(document)).toBe(false);
    expect(syncBodyScrollLock(document)).toBe(false);
    expect(document.documentElement.classList.contains(SCROLL_LOCK_CLASS)).toBe(
      false,
    );
  });

  it("locks scroll when AppModal, dialog, or fixed inset-0 overlay is mounted", () => {
    const modal = document.createElement("div");
    modal.className = "fixed inset-0 z-[1000]";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("data-modal-active", "true");
    document.body.appendChild(modal);

    expect(syncBodyScrollLock(document)).toBe(true);
    expect(document.documentElement.classList.contains(SCROLL_LOCK_CLASS)).toBe(
      true,
    );

    modal.remove();
    expect(syncBodyScrollLock(document)).toBe(false);
    expect(document.documentElement.classList.contains(SCROLL_LOCK_CLASS)).toBe(
      false,
    );
  });

  it("keeps scroll locked for stacked modals until the last overlay closes", () => {
    const baseModal = document.createElement("div");
    baseModal.className = "fixed inset-0 z-50";
    document.body.appendChild(baseModal);

    const confirmModal = document.createElement("div");
    confirmModal.setAttribute("data-modal-active", "true");
    confirmModal.className = "fixed inset-0 z-[99990]";
    document.body.appendChild(confirmModal);

    expect(syncBodyScrollLock(document)).toBe(true);

    confirmModal.remove();
    expect(syncBodyScrollLock(document)).toBe(true);
    expect(document.documentElement.classList.contains(SCROLL_LOCK_CLASS)).toBe(
      true,
    );

    baseModal.remove();
    expect(syncBodyScrollLock(document)).toBe(false);
    expect(document.documentElement.classList.contains(SCROLL_LOCK_CLASS)).toBe(
      false,
    );
  });

  it("ignores hidden v-show overlays (display: none)", () => {
    const hiddenOverlay = document.createElement("div");
    hiddenOverlay.className = "fixed inset-0 z-50";
    hiddenOverlay.style.display = "none";
    document.body.appendChild(hiddenOverlay);

    expect(syncBodyScrollLock(document)).toBe(false);
    expect(document.documentElement.classList.contains(SCROLL_LOCK_CLASS)).toBe(
      false,
    );
  });
});
