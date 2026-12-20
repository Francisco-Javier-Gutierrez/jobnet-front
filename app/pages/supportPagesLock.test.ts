import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref, computed } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import type { SupportTicket, SupportTicketMessage } from "~/types/support";

vi.stubGlobal("useSeoMeta", vi.fn());

const mockTickets = ref<SupportTicket[]>([]);
const mockActiveTicket = ref<SupportTicket | null>(null);
const mockMessages = ref<SupportTicketMessage[]>([]);
const mockUserId = ref("user-1");

const mockIsTicketClosed = computed(() => {
  const st = String(mockActiveTicket.value?.status || "").toUpperCase();
  return ["RESUELTO", "CERRADO", "RECHAZADO", "APROBADO", "BLOQUEADO"].includes(
    st,
  );
});

const mockIsChatLocked = computed(() =>
  Boolean(mockActiveTicket.value?.chatBlocked || mockIsTicketClosed.value),
);

const mockIsChatBlockedByMod = computed(() =>
  Boolean(mockActiveTicket.value?.chatBlocked && !mockIsTicketClosed.value),
);

const mockIsAssignedToMe = computed(
  () => mockActiveTicket.value?.assignedModeratorId === mockUserId.value,
);

const mockIsAssignedToOther = computed(
  () =>
    Boolean(mockActiveTicket.value?.assignedModeratorId) &&
    mockActiveTicket.value?.assignedModeratorId !== mockUserId.value,
);

const mockToggleTicketBlock = vi.fn().mockResolvedValue(true);

vi.mock("~/composables/useSupportTickets", () => ({
  useSupportTickets: () => ({
    tickets: mockTickets,
    activeTicket: mockActiveTicket,
    messages: mockMessages,
    isLoadingTickets: ref(false),
    isLoadingMessages: ref(false),
    isCreatingTicket: ref(false),
    isSending: ref(false),
    isProcessingAction: ref(false),
    userId: mockUserId,
    isAssignedToMe: mockIsAssignedToMe,
    isAssignedToOther: mockIsAssignedToOther,
    isTicketClosed: mockIsTicketClosed,
    isChatLocked: mockIsChatLocked,
    isChatBlockedByMod: mockIsChatBlockedByMod,
    wsConnected: ref(true),
    connectWebSocket: vi.fn(),
    closeWebSocket: vi.fn(),
    fetchMyTickets: vi.fn().mockResolvedValue([]),
    fetchAllTickets: vi.fn().mockResolvedValue([]),
    selectTicket: vi.fn().mockResolvedValue(undefined),
    createTicket: vi.fn(),
    sendMessage: vi.fn().mockResolvedValue(true),
    claimTicket: vi.fn().mockResolvedValue(true),
    toggleTicketBlock: mockToggleTicketBlock,
    resolveTicket: vi.fn().mockResolvedValue(true),
  }),
}));

vi.mock("~/composables/useS3Upload", () => ({
  useS3Upload: () => ({
    uploadFile: vi.fn(),
    isUploading: ref(false),
  }),
}));

import SupportPage from "./support.vue";
import ModSupportPage from "./mod/support.vue";

describe("Bloqueo y Modo Solo Lectura en /support y /mod/support", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    vi.clearAllMocks();
    pinia = createPinia();
    setActivePinia(pinia);
    mockUserId.value = "user-1";
    mockMessages.value = [];
    mockTickets.value = [];
    mockActiveTicket.value = null;
  });

  const mountSupport = () =>
    mount(SupportPage, {
      global: {
        plugins: [pinia],
        stubs: {
          AppSkeletonLoader: true,
          ReportProblemModal: true,
        },
      },
    });

  const mountModSupport = () =>
    mount(ModSupportPage, {
      global: {
        plugins: [pinia],
        stubs: {
          AppSkeletonLoader: true,
          AppActionButton: {
            props: ["label"],
            template: `<button type="button" @click="$emit('click')">{{ label }}</button>`,
          },
          AppModal: {
            props: ["modelValue", "title"],
            template: `<div v-if="modelValue" class="mock-modal"><slot /></div>`,
          },
        },
      },
    });

  it("en /support oculta el input y muestra solo lectura si el ticket está RESUELTO", () => {
    mockActiveTicket.value = {
      id: "t-1",
      ticketId: "t-1",
      userId: "user-1",
      userEmail: "u@test.com",
      userName: "Candidato",
      userRole: "CANDIDATO",
      subject: "Error en CV",
      category: "FALLO_TECNICO",
      description: "No sube",
      status: "RESUELTO",
      createdAt: "2026-11-29T10:00:00Z",
      updatedAt: "2026-11-29T12:00:00Z",
    };

    const wrapper = mountSupport();
    expect(wrapper.text()).toContain(
      "Este chat es de solo lectura porque el ticket ha concluido.",
    );
    expect(
      wrapper
        .find(
          'input[placeholder="Escribe una respuesta para el equipo de moderación..."]',
        )
        .exists(),
    ).toBe(false);
  });

  it("en /support oculta el input y muestra motivo si moderación bloqueó el chat", () => {
    mockActiveTicket.value = {
      id: "t-2",
      ticketId: "t-2",
      userId: "user-1",
      userEmail: "u@test.com",
      userName: "Empresa",
      userRole: "ORGANIZACION",
      subject: "Consulta",
      category: "DUDA_GENERAL",
      description: "Detalle",
      status: "EN_ATENCION",
      chatBlocked: true,
      blockedReason: "Lenguaje ofensivo reiterado",
      createdAt: "2026-11-29T10:00:00Z",
      updatedAt: "2026-11-29T12:00:00Z",
    };

    const wrapper = mountSupport();
    expect(wrapper.text()).toContain("Lenguaje ofensivo reiterado");
    expect(wrapper.text()).toContain(
      "Este chat ha sido bloqueado por moderación y es de solo lectura.",
    );
    expect(
      wrapper
        .find(
          'input[placeholder="Escribe una respuesta para el equipo de moderación..."]',
        )
        .exists(),
    ).toBe(false);
  });

  it("en /mod/support permite bloquear/desbloquear chat y bloquea el input cuando es solo lectura", async () => {
    mockUserId.value = "mod-1";
    mockActiveTicket.value = {
      id: "t-3",
      ticketId: "t-3",
      userId: "user-1",
      userEmail: "u@test.com",
      userName: "Candidato",
      userRole: "CANDIDATO",
      subject: "Soporte",
      category: "OTRO",
      description: "Ayuda",
      status: "EN_ATENCION",
      assignedModeratorId: "mod-1",
      assignedModeratorName: "Mod Uno",
      chatBlocked: false,
      createdAt: "2026-11-29T10:00:00Z",
      updatedAt: "2026-11-29T12:00:00Z",
    };

    const wrapper = mountModSupport();
    expect(wrapper.text()).toContain("Bloquear Chat");
    expect(
      wrapper.find('input[placeholder="Escribe tu respuesta..."]').exists(),
    ).toBe(true);

    mockActiveTicket.value = {
      ...mockActiveTicket.value,
      chatBlocked: true,
      blockedReason: "Spam",
    };
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("Desbloquear Chat");
    expect(wrapper.text()).toContain("Chat bloqueado por moderación:");
    expect(
      wrapper.find('input[placeholder="Escribe tu respuesta..."]').exists(),
    ).toBe(false);
  });
});
