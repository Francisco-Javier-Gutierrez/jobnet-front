import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import SettingsDeleteAccountCard from "./SettingsDeleteAccountCard.vue";

describe("SettingsDeleteAccountCard", () => {
  const mockSignOut = vi.fn();
  const mockFetch = vi.fn();
  const storageMap = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => storageMap.get(key) ?? null,
    setItem: (key: string, val: string) => storageMap.set(key, val),
    removeItem: (key: string) => storageMap.delete(key),
    clear: () => storageMap.clear(),
    key: (idx: number) => Array.from(storageMap.keys())[idx] ?? null,
    get length() {
      return storageMap.size;
    },
  };
  const originalLocalStorage = Object.getOwnPropertyDescriptor(
    window,
    "localStorage",
  );

  beforeEach(() => {
    vi.clearAllMocks();
    storageMap.clear();
    Object.defineProperty(window, "localStorage", {
      value: mockStorage,
      configurable: true,
    });
    vi.stubGlobal("useAuth", () => ({
      signOut: mockSignOut,
    }));
    vi.stubGlobal("$fetch", mockFetch);
    window.localStorage.setItem("jobnet_profile_settings_draft", "draft-1");
    window.localStorage.setItem("jobnet_draft_company_edit", "draft-2");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalLocalStorage) {
      Object.defineProperty(window, "localStorage", originalLocalStorage);
    }
  });

  it("requires current password and ELIMINAR when requiresPassword is true", async () => {
    mockFetch.mockResolvedValueOnce({ message: "Cuenta eliminada" });
    mockSignOut.mockResolvedValueOnce(undefined);

    const wrapper = mount(SettingsDeleteAccountCard, {
      props: {
        requiresPassword: true,
      },
      global: {
        stubs: {
          Teleport: true,
        },
      },
    });

    await wrapper
      .find('[data-testid="open-delete-account-btn"]')
      .trigger("click");

    const confirmBtn = wrapper.find(
      '[data-testid="confirm-delete-account-btn"]',
    );
    expect(confirmBtn.exists()).toBe(true);
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(true);

    const confirmInput = wrapper.find("#confirm-delete-account");
    await confirmInput.setValue("ELIMINAR");
    // Still disabled without password
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(true);

    const passwordInput = wrapper.find("#delete-account-password");
    expect(passwordInput.exists()).toBe(true);
    await passwordInput.setValue("MiClave123!");
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(false);

    await confirmBtn.trigger("click");
    await flushPromises();

    expect(mockFetch).toHaveBeenCalledWith("/api/account/delete", {
      method: "POST",
      body: { password: "MiClave123!" },
    });
    expect(
      window.localStorage.getItem("jobnet_profile_settings_draft"),
    ).toBeNull();
    expect(window.localStorage.getItem("jobnet_draft_company_edit")).toBeNull();
    expect(mockSignOut).toHaveBeenCalledWith({
      callbackUrl: "/login?deleted=1",
    });
  });

  it("enforces password when backend requirements identify a linked Google account", async () => {
    mockFetch
      .mockResolvedValueOnce({
        requiresPassword: true,
        isFederated: true,
        isLinkedAccount: true,
      })
      .mockResolvedValueOnce({ message: "Cuenta eliminada" });
    mockSignOut.mockResolvedValueOnce(undefined);

    const wrapper = mount(SettingsDeleteAccountCard, {
      props: {
        isFederated: true,
        isLinkedAccount: true,
      },
      global: {
        stubs: {
          Teleport: true,
        },
      },
    });

    await wrapper
      .find('[data-testid="open-delete-account-btn"]')
      .trigger("click");
    await flushPromises();

    expect(mockFetch).toHaveBeenCalledWith("/api/account/delete-requirements");
    expect(wrapper.find("#delete-account-password").exists()).toBe(true);
    expect(wrapper.text()).toContain("vinculada con Google");

    await wrapper.find("#delete-account-password").setValue("ClaveVinculada9!");
    await wrapper.find("#confirm-delete-account").setValue("ELIMINAR");
    await wrapper
      .find('[data-testid="confirm-delete-account-btn"]')
      .trigger("click");
    await flushPromises();

    expect(mockFetch).toHaveBeenCalledWith("/api/account/delete", {
      method: "POST",
      body: { password: "ClaveVinculada9!" },
    });
    expect(mockSignOut).toHaveBeenCalledWith({
      callbackUrl: "/login?deleted=1",
    });
  });

  it("allows strictly-Google accounts without local password after typing ELIMINAR", async () => {
    mockFetch
      .mockResolvedValueOnce({
        requiresPassword: false,
        isFederated: true,
        isLinkedAccount: false,
      })
      .mockResolvedValueOnce({ message: "Cuenta eliminada" });
    mockSignOut.mockResolvedValueOnce(undefined);

    const wrapper = mount(SettingsDeleteAccountCard, {
      props: {
        isFederated: true,
        isLinkedAccount: false,
      },
      global: {
        stubs: {
          Teleport: true,
        },
      },
    });

    await wrapper
      .find('[data-testid="open-delete-account-btn"]')
      .trigger("click");
    await flushPromises();

    expect(wrapper.find("#delete-account-password").exists()).toBe(false);
    expect(
      wrapper.find('[data-testid="strict-google-delete-notice"]').exists(),
    ).toBe(true);

    await wrapper.find("#confirm-delete-account").setValue("ELIMINAR");
    await wrapper
      .find('[data-testid="confirm-delete-account-btn"]')
      .trigger("click");
    await flushPromises();

    expect(mockFetch).toHaveBeenCalledWith("/api/account/delete", {
      method: "POST",
      body: {},
    });
    expect(mockSignOut).toHaveBeenCalledWith({
      callbackUrl: "/login?deleted=1",
    });
  });

  it("shows error message and skips signOut when password verification or API fails", async () => {
    mockFetch.mockRejectedValueOnce({
      data: { statusMessage: "La contraseña ingresada es incorrecta." },
    });

    const wrapper = mount(SettingsDeleteAccountCard, {
      props: {
        requiresPassword: true,
      },
      global: {
        stubs: {
          Teleport: true,
        },
      },
    });

    await wrapper
      .find('[data-testid="open-delete-account-btn"]')
      .trigger("click");
    await wrapper.find("#delete-account-password").setValue("WrongPass1!");
    await wrapper.find("#confirm-delete-account").setValue("ELIMINAR");
    await wrapper
      .find('[data-testid="confirm-delete-account-btn"]')
      .trigger("click");
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain(
      "La contraseña ingresada es incorrecta.",
    );
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it("prompts for an MFA code when the backend responds MFA_REQUIRED and resubmits it", async () => {
    mockFetch
      .mockRejectedValueOnce({
        statusCode: 401,
        data: {
          statusMessage:
            "Tu cuenta requiere un código MFA para eliminar tu cuenta.",
          data: { code: "MFA_REQUIRED" },
        },
      })
      .mockResolvedValueOnce({ message: "Cuenta eliminada" });
    mockSignOut.mockResolvedValueOnce(undefined);

    const wrapper = mount(SettingsDeleteAccountCard, {
      props: { requiresPassword: true },
      global: { stubs: { Teleport: true } },
    });

    await wrapper
      .find('[data-testid="open-delete-account-btn"]')
      .trigger("click");
    await wrapper.find("#delete-account-password").setValue("MiClave123!");
    await wrapper.find("#confirm-delete-account").setValue("ELIMINAR");
    await wrapper
      .find('[data-testid="confirm-delete-account-btn"]')
      .trigger("click");
    await flushPromises();

    expect(
      wrapper.find('[data-testid="delete-account-mfa-section"]').exists(),
    ).toBe(true);
    expect(mockSignOut).not.toHaveBeenCalled();
    const confirmBtn = wrapper.find(
      '[data-testid="confirm-delete-account-btn"]',
    );
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.find("#delete-account-mfa-code").setValue("123456");
    expect((confirmBtn.element as HTMLButtonElement).disabled).toBe(false);
    await confirmBtn.trigger("click");
    await flushPromises();

    expect(mockFetch).toHaveBeenLastCalledWith("/api/account/delete", {
      method: "POST",
      body: { password: "MiClave123!", mfaCode: "123456" },
    });
    expect(mockSignOut).toHaveBeenCalledWith({
      callbackUrl: "/login?deleted=1",
    });
  });

  it("appends email_warning=1 when backend reports farewellEmailSent is false", async () => {
    mockFetch.mockResolvedValueOnce({
      message: "Cuenta eliminada",
      farewellEmailSent: false,
      farewellEmailWarning: "SES delivery failed",
    });
    mockSignOut.mockResolvedValueOnce(undefined);

    const wrapper = mount(SettingsDeleteAccountCard, {
      props: {
        requiresPassword: false,
      },
      global: {
        stubs: {
          Teleport: true,
        },
      },
    });

    await wrapper
      .find('[data-testid="open-delete-account-btn"]')
      .trigger("click");
    await wrapper.find("#confirm-delete-account").setValue("ELIMINAR");
    await wrapper
      .find('[data-testid="confirm-delete-account-btn"]')
      .trigger("click");
    await flushPromises();

    expect(mockSignOut).toHaveBeenCalledWith({
      callbackUrl: "/login?deleted=1&email_warning=1",
    });
  });
});
