import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ref } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import SettingsPasswordCard from "./SettingsPasswordCard.vue";

describe("SettingsPasswordCard", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("$fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows strict Google notice only when federated and not linked", async () => {
    vi.stubGlobal("useAuth", () => ({
      data: ref({ user: { id: "Google_1", isFederated: true } }),
    }));

    const wrapper = mount(SettingsPasswordCard, {
      props: {
        isFederated: true,
        isLinkedAccount: false,
      },
    });

    expect(
      wrapper.find('[data-testid="strict-google-password-notice"]').exists(),
    ).toBe(true);
    expect(wrapper.find("#old-password").exists()).toBe(false);
  });

  it("shows password change form for linked Google accounts and submits to /api/change-password", async () => {
    vi.stubGlobal("useAuth", () => ({
      data: ref({
        accessToken: "google-oauth-token",
        user: {
          id: "u-linked",
          email: "linked@example.com",
          isFederated: true,
          isLinkedAccount: true,
        },
      }),
    }));
    mockFetch.mockResolvedValueOnce({ success: true });

    const wrapper = mount(SettingsPasswordCard, {
      props: {
        isFederated: true,
        isLinkedAccount: true,
      },
    });

    expect(
      wrapper.find('[data-testid="strict-google-password-notice"]').exists(),
    ).toBe(false);
    expect(wrapper.text()).toContain("Google Link (Con Clave Local)");
    expect(wrapper.find("#old-password").exists()).toBe(true);

    await wrapper.find("#old-password").setValue("OldPass123!");
    await wrapper.find("#new-password").setValue("NewPass123!");
    await wrapper.find("#confirm-password").setValue("NewPass123!");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(mockFetch).toHaveBeenCalledWith("/api/change-password", {
      method: "POST",
      body: {
        oldPassword: "OldPass123!",
        newPassword: "NewPass123!",
        accessToken: "google-oauth-token",
      },
    });
    expect(wrapper.text()).toContain("actualizada exitosamente");
  });
});
