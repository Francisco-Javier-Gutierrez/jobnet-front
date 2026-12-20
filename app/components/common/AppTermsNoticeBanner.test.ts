import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ref } from "vue";
import { mount, flushPromises } from "@vue/test-utils";

const mockPush = vi.fn();
const mockFetchCurrentTerms = vi.fn();
const mockStatus = ref("authenticated");
const mockRoutePath = ref("/feed");
const mockCurrentTerms = ref({
  version: "1.1.0",
  title: "Términos y Condiciones de Uso",
  summary: "Actualización sobre eliminación de cuenta y Google Sign-In.",
  effectiveDate: "2026-11-29",
});

vi.mock("#imports", () => ({
  useAuth: () => ({ status: mockStatus }),
  useRoute: () => ({
    get path() {
      return mockRoutePath.value;
    },
  }),
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("~/composables/useTerms", () => ({
  useTerms: () => ({
    currentTerms: mockCurrentTerms,
    fetchCurrentTerms: mockFetchCurrentTerms,
  }),
}));

import AppTermsNoticeBanner from "./AppTermsNoticeBanner.vue";

describe("AppTermsNoticeBanner", () => {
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
    mockStatus.value = "authenticated";
    mockRoutePath.value = "/feed";
    mockCurrentTerms.value.version = "1.1.0";
    mockFetchCurrentTerms.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalLocalStorage) {
      Object.defineProperty(window, "localStorage", originalLocalStorage);
    }
  });

  it("shows banner for authenticated user on new version and hides once dismissed", async () => {
    const wrapper = mount(AppTermsNoticeBanner);
    await flushPromises();

    expect(mockFetchCurrentTerms).toHaveBeenCalledTimes(1);
    const banner = wrapper.find('[data-testid="terms-update-banner"]');
    expect(banner.exists()).toBe(true);
    expect(banner.text()).toContain("v1.1.0");

    await wrapper
      .find('[data-testid="terms-banner-dismiss-btn"]')
      .trigger("click");
    expect(wrapper.find('[data-testid="terms-update-banner"]').exists()).toBe(
      false,
    );
    expect(window.localStorage.getItem("jobnet_seen_terms_version")).toBe(
      "1.1.0",
    );
  });

  it("navigates to /terms and persists seen version on review click", async () => {
    const wrapper = mount(AppTermsNoticeBanner);
    await flushPromises();

    await wrapper
      .find('[data-testid="terms-banner-review-btn"]')
      .trigger("click");
    expect(window.localStorage.getItem("jobnet_seen_terms_version")).toBe(
      "1.1.0",
    );
    expect(mockPush).toHaveBeenCalledWith("/terms");
  });

  it("stays hidden when unauthenticated or already acknowledged", async () => {
    window.localStorage.setItem("jobnet_seen_terms_version", "1.1.0");
    const wrapper = mount(AppTermsNoticeBanner);
    await flushPromises();
    expect(wrapper.find('[data-testid="terms-update-banner"]').exists()).toBe(
      false,
    );
  });
});
