import { useAppFeedback } from "~/composables/useAppFeedback";
import { apiFetch } from "~/composables/useApiClient";
import type { Appeal, AppealMessage, AppealAttachment } from "~/types";

type AppealMessageView = AppealMessage & {
  messageId?: string | null;
  companyId?: string;
  sender?: string;
  senderRole?: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
  createdAt?: string;
  time?: string;
};

type AppealItem = Omit<Appeal, "messages"> & {
  name?: string;
  reason?: string;
  type?: string;
  status?: string;
  sender?: string;
  messages?: AppealMessageView[];
};

interface RawAppealMessage {
  id?: string;
  messageId?: string | null;
  senderId?: string;
  senderRole?: string;
  text?: string;
  createdAt?: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
}

interface ModeratorMessageInput {
  senderRole?: string;
  sender?: string;
  senderId?: string;
}

interface MessageAttachment {
  url?: unknown;
  type?: unknown;
  name?: unknown;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asAttachment(value: unknown): MessageAttachment {
  return typeof value === "object" && value !== null
    ? (value as MessageAttachment)
    : {};
}

export const useAppeals = () => {
  const { showError, showSuccess, showInfo } = useAppFeedback();
  const config = useRuntimeConfig();
  const { data: session, getSession } = useAuth();

  const userId = computed(() => session.value?.user?.id || "mod-user");
  const searchQuery = ref("");
  const filterType = ref<"ALL" | "ORGANIZACION" | "VACANTE">("ALL");

  const appeals = ref<AppealItem[]>([]);
  const selectedAppealId = ref<string | null>(null);
  const isLoading = ref(true);
  const isLoadingMessages = ref(false);
  const isSending = ref(false);
  const isProcessingAction = ref(false);

  const socket = ref<WebSocket | null>(null);
  const wsConnected = ref(false);
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let shouldReconnect = false;

  const chatContainer = ref<HTMLDivElement | null>(null);

  const filteredAppeals = computed(() => {
    let result = appeals.value;
    if (filterType.value !== "ALL") {
      result = result.filter((a) => a.type === filterType.value);
    }
    const q = searchQuery.value.toLowerCase().trim();
    if (q) {
      result = result.filter((a) => {
        const name = asString(a.name) || asString(a.companyName);
        const reason = asString(a.reason) || asString(a.motivo);
        return (
          name.toLowerCase().includes(q) || reason.toLowerCase().includes(q)
        );
      });
    }
    return result;
  });

  const activeAppeal = computed<AppealItem | null>(() => {
    return appeals.value.find((a) => a.id === selectedAppealId.value) || null;
  });

  const isModeratorSender = (msg: ModeratorMessageInput) => {
    if (!activeAppeal.value) return true;
    return (
      msg.senderRole === "MODERADOR" ||
      msg.sender === "MODERATOR" ||
      Boolean(msg.senderId && msg.senderId !== activeAppeal.value.companyId)
    );
  };

  const orgMessageCount = computed(() => {
    if (!activeAppeal.value || !activeAppeal.value.messages) return 0;
    return activeAppeal.value.messages.filter(
      (m) =>
        m.sender === "USER" || m.senderId === activeAppeal.value?.companyId,
    ).length;
  });

  const scrollToBottom = () => {
    nextTick(() => {
      if (chatContainer.value) {
        chatContainer.value.scrollTop = chatContainer.value.scrollHeight;
      }
    });
  };

  const fetchAppeals = async () => {
    isLoading.value = true;
    try {
      const data = await apiFetch<AppealItem[]>("/moderator/appeals").catch(
        () => [],
      );

      const list = Array.isArray(data) ? data : [];
      appeals.value = list.map((item) => ({
        ...item,
        messages: Array.isArray(item.messages) ? item.messages : [],
      }));

      const firstAppeal = appeals.value[0];
      if (firstAppeal && !selectedAppealId.value) {
        await selectAppeal(firstAppeal);
      }
    } catch (err) {
      console.error("Error fetching appeals:", err);
      appeals.value = [];
    } finally {
      isLoading.value = false;
    }
  };

  const connectWebSocket = async () => {
    shouldReconnect = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (socket.value) {
      socket.value.onopen = null;
      socket.value.onmessage = null;
      socket.value.onclose = null;
      socket.value.close();
      socket.value = null;
    }

    const currentSession = await getSession().catch(() => null);
    const s = currentSession || session.value;
    const token = s?.idToken || s?.accessToken || "";

    if (!token) {
      shouldReconnect = false;
      console.warn("No token found for moderator WebSocket connection.");
      return;
    }

    try {
      const wsUrl = `${config.public.wsUrl}?token=${token}&role=MODERATOR`;
      socket.value = new WebSocket(wsUrl);

      socket.value.onopen = () => {
        wsConnected.value = true;
      };

      socket.value.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (
            payload.type === "APPEAL_MESSAGE" ||
            payload.action === "receiveMessage"
          ) {
            const {
              appealId,
              appealCompanyId,
              senderId,
              text,
              attachmentUrl,
              attachmentType,
              attachmentName,
              createdAt,
              messageId: incomingMsgId,
            } = payload;

            const messageId = incomingMsgId;

            const target = appeals.value.find(
              (a) => a.id === (appealId || appealCompanyId),
            );
            if (target) {
              const timeStr = new Date(
                createdAt || Date.now(),
              ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
              const targetMessages = target.messages ?? [];
              if (!target.messages) target.messages = targetMessages;

              const isDuplicate = targetMessages.some((m) => {
                if (messageId && m.messageId && m.messageId === messageId)
                  return true;
                if (m.createdAt && createdAt && m.createdAt === createdAt)
                  return true;
                return false;
              });

              if (!isDuplicate) {
                targetMessages.push({
                  id: `m-ws-${Date.now()}`,
                  messageId: messageId || null,
                  senderId,
                  sender: senderId === target.companyId ? "USER" : "MODERATOR",
                  text: text || "",
                  attachmentUrl: attachmentUrl || null,
                  attachmentType: attachmentType || null,
                  attachmentName: attachmentName || null,
                  createdAt: createdAt || new Date().toISOString(),
                  time: timeStr,
                } as unknown as AppealMessageView);
                scrollToBottom();
              }
            }
          } else if (payload.action === "appealResolved") {
            const { appealCompanyId } = payload;
            appeals.value = appeals.value.filter(
              (a) => a.id !== appealCompanyId,
            );
            if (
              selectedAppealId.value === appealCompanyId ||
              (activeAppeal.value && activeAppeal.value.id === appealCompanyId)
            ) {
              selectedAppealId.value = null;
            }
          }
        } catch (e) {
          console.error("Error handling appeal WS message:", e);
        }
      };

      socket.value.onclose = () => {
        wsConnected.value = false;
        if (!shouldReconnect) return;
        reconnectTimer = setTimeout(() => {
          if (shouldReconnect) {
            connectWebSocket();
          }
        }, 3000);
      };
    } catch (err) {
      console.warn("WebSocket error:", err);
    }
  };

  const selectAppeal = async (appeal: Appeal) => {
    const appealItem = appeal as AppealItem;
    selectedAppealId.value = appealItem.id;
    const compId = appealItem.id;
    isLoadingMessages.value = true;

    try {
      const msgs = await apiFetch<RawAppealMessage[]>(
        `/moderator/appeals/${compId}/messages`,
      ).catch(() => []);

      appealItem.messages = (msgs || []).map((m) => ({
        id: `m-${m.createdAt}`,
        senderId: m.senderId,
        sender: m.senderId === appealItem.companyId ? "USER" : "MODERATOR",
        text: m.text || "",
        attachmentUrl: m.attachmentUrl || null,
        attachmentType: m.attachmentType || null,
        attachmentName: m.attachmentName || null,
        createdAt: m.createdAt,
        time: new Date(m.createdAt || Date.now()).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      })) as unknown as AppealMessageView[];
    } catch (e) {
      console.error("Error loading appeal messages:", e);
    } finally {
      isLoadingMessages.value = false;
    }

    scrollToBottom();
  };

  const resolveOrgAppeal = async (actionType: "cancel" | "confirm") => {
    if (!activeAppeal.value || isProcessingAction.value) return;
    isProcessingAction.value = true;
    const compId = activeAppeal.value.id;

    try {
      if (actionType === "cancel") {
        await apiFetch(`/moderator/organizations/${compId}/cancel-suspension`, {
          method: "POST",
          body: { notes: "Apelación aprobada tras revisión en tiempo real" },
        });
        showSuccess(
          "Éxito",
          "Apelación aprobada con éxito. La organización ha sido reactivada.",
        );
      } else {
        await apiFetch(
          `/moderator/organizations/${compId}/confirm-suspension`,
          {
            method: "POST",
            body: {
              reason: "Confirmación de suspensión tras evaluación de apelación",
            },
          },
        );
        showInfo(
          "Notificación",
          "Suspensión confirmada. La organización ha sido suspendida definitivamente.",
        );
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("incident-sync", {
            detail: { compId, actionType },
          }),
        );
      }
      appeals.value = appeals.value.filter(
        (a) => a.id !== activeAppeal.value?.id,
      );
      selectedAppealId.value = appeals.value[0]?.id || null;
    } catch (e) {
      console.error("Error resolving organization appeal:", e);
      showError("Error", "Hubo un error al procesar el dictamen.");
    } finally {
      isProcessingAction.value = false;
    }
  };

  const resolveVacancyAppeal = async (action: "approve" | "block") => {
    if (!activeAppeal.value || isProcessingAction.value) return;
    isProcessingAction.value = true;

    try {
      await apiFetch(`/moderator/incidents/${activeAppeal.value.id}/resolve`, {
        method: "POST",
        body: { action },
      }).catch(() => {});

      showInfo(
        "Notificación",
        action === "approve"
          ? "Vacante aprobada y reactivada en el Job Board."
          : "Vacante sancionada y cerrada definitivamente.",
      );

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("incident-sync", {
            detail: { appealId: activeAppeal.value?.id, action },
          }),
        );
      }
      appeals.value = appeals.value.filter(
        (a) => a.id !== activeAppeal.value?.id,
      );
      selectedAppealId.value = appeals.value[0]?.id || null;
    } catch (e) {
      console.error("Error resolving vacancy appeal:", e);
      showError(
        "Error",
        "Hubo un error al procesar la resolución de la vacante.",
      );
    } finally {
      isProcessingAction.value = false;
    }
  };

  const sendHttpFallback = async (
    appealId: string,
    companyId: string,
    text: string,
    attachment: MessageAttachment,
    messageId?: string,
  ) => {
    try {
      const token = session.value?.idToken || session.value?.accessToken || "";
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      await $fetch(
        `${config.public.apiUrl}/moderator/appeals/${appealId}/messages`,
        {
          method: "POST",
          headers,
          body: {
            text: text || "",
            companyId: companyId,
            senderId: userId.value,
            messageId: messageId || undefined,
            attachmentUrl: asString(attachment.url) || undefined,
            attachmentType: asString(attachment.type) || undefined,
            attachmentName: asString(attachment.name) || undefined,
          },
        },
      );
    } catch (e) {
      console.warn("HTTP appeal message post notice:", e);
    }
  };

  const sendMessage = async (
    newMessageText: string,
    pendingAttachment: MessageAttachment | AppealAttachment | null,
  ) => {
    const text = newMessageText.trim();
    const attachment = asAttachment(pendingAttachment);
    if ((!text && !pendingAttachment) || !activeAppeal.value || isSending.value)
      return;

    const appealId = activeAppeal.value.id;
    const companyId = activeAppeal.value.companyId;
    if (!appealId) return;

    isSending.value = true;
    try {
      const now = new Date().toISOString();
      const timeStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const messageId = crypto.randomUUID();

      if (!activeAppeal.value.messages) {
        activeAppeal.value.messages = [];
      }
      activeAppeal.value.messages.push({
        id: `m-mod-${Date.now()}`,
        messageId,
        senderId: userId.value,
        sender: "MODERATOR",
        text,
        attachmentUrl: asString(attachment.url) || null,
        attachmentType: asString(attachment.type) || null,
        attachmentName: asString(attachment.name) || null,
        createdAt: now,
        time: timeStr,
      } as unknown as AppealMessageView);

      if (socket.value && socket.value.readyState === WebSocket.OPEN) {
        try {
          socket.value.send(
            JSON.stringify({
              action: "sendMessage",
              appealId: appealId,
              appealCompanyId: companyId,
              messageId,
              text: text || "",
              attachmentUrl: asString(attachment.url) || null,
              attachmentType: asString(attachment.type) || null,
              attachmentName: asString(attachment.name) || null,
            }),
          );
        } catch (wsErr) {
          console.warn(
            "WebSocket send exception, executing HTTP fallback:",
            wsErr,
          );
          await sendHttpFallback(
            appealId,
            companyId,
            text,
            attachment,
            messageId,
          );
        }
      } else {
        await sendHttpFallback(
          appealId,
          companyId,
          text,
          attachment,
          messageId,
        );
      }

      scrollToBottom();
    } finally {
      isSending.value = false;
    }
  };

  const closeWebSocket = () => {
    shouldReconnect = false;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (socket.value) {
      socket.value.onopen = null;
      socket.value.onmessage = null;
      socket.value.onclose = null;
      socket.value.close();
      socket.value = null;
    }
    wsConnected.value = false;
  };

  return {
    searchQuery,
    filterType,
    appeals,
    selectedAppealId,
    isLoading,
    isLoadingMessages,
    isSending,
    isProcessingAction,
    wsConnected,
    filteredAppeals,
    activeAppeal,
    orgMessageCount,
    chatContainer,
    fetchAppeals,
    connectWebSocket,
    closeWebSocket,
    selectAppeal,
    resolveOrgAppeal,
    resolveVacancyAppeal,
    sendMessage,
    isModeratorSender,
  };
};
