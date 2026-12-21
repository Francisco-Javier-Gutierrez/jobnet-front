import { ref, computed } from "vue";
import { useAuth, useRuntimeConfig } from "#imports";
import { apiFetch } from "~/composables/useApiClient";
import { useAppFeedback } from "~/composables/useAppFeedback";
import { extractApiErrorMessage, getApiErrorStatus } from "~/utils/apiError";
import { WebSocketClient, type WebSocketStatus } from "~/utils/wsClient";
import type {
  SupportTicket,
  SupportTicketMessage,
  CreateTicketDTO,
  TicketAttachment,
} from "~/types/support";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNullableString(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return value;
  return typeof value === "string" ? value : String(value);
}

export const CLOSED_SUPPORT_STATUSES = [
  "RESUELTO",
  "CERRADO",
  "RECHAZADO",
  "APROBADO",
  "BLOQUEADO",
] as const;

export function isSupportTicketClosed(
  ticket?: Partial<SupportTicket> | null,
): boolean {
  if (!ticket) return false;
  const normalized = String(ticket.status || "")
    .trim()
    .toUpperCase();
  return (CLOSED_SUPPORT_STATUSES as readonly string[]).includes(normalized);
}

export function isSupportTicketLocked(
  ticket?: Partial<SupportTicket> | null,
): boolean {
  if (!ticket) return false;
  return Boolean(ticket.chatBlocked || isSupportTicketClosed(ticket));
}

export function useSupportTickets() {
  const { data: session } = useAuth();
  const { showSuccess, showError } = useAppFeedback();
  const config = useRuntimeConfig();

  const tickets = ref<SupportTicket[]>([]);
  const activeTicket = ref<SupportTicket | null>(null);
  const messages = ref<SupportTicketMessage[]>([]);

  const isLoadingTickets = ref(false);
  const isLoadingMessages = ref(false);
  const isSending = ref(false);
  const isProcessingAction = ref(false);
  const isCreatingTicket = ref(false);

  // Real-time WebSocket connection state
  const wsStatus = ref<WebSocketStatus>("disconnected");
  const wsConnected = computed(() => wsStatus.value === "connected");
  let wsClient: WebSocketClient | null = null;

  const userId = computed(() => {
    const s = session.value;
    return s?.user?.id || s?.user?.uuid || s?.user?.sub || "";
  });

  const userName = computed(() => {
    const s = session.value;
    return (
      s?.user?.name ||
      s?.user?.nombre ||
      s?.user?.email?.split("@")[0] ||
      "Usuario"
    );
  });

  const userRole = computed(() => {
    const s = session.value;
    const r = (s?.user?.tipoUsuario || s?.user?.role || "").toUpperCase();
    return r === "MODERATOR" ? "MODERADOR" : r;
  });

  const isModerator = computed(() => {
    return userRole.value === "MODERADOR" || userRole.value === "ADMIN";
  });

  const isAssignedToMe = computed(() => {
    if (!activeTicket.value || !activeTicket.value.assignedModeratorId)
      return false;
    return activeTicket.value.assignedModeratorId === userId.value;
  });

  const isAssignedToOther = computed(() => {
    if (!activeTicket.value || !activeTicket.value.assignedModeratorId)
      return false;
    return activeTicket.value.assignedModeratorId !== userId.value;
  });

  const assignedModeratorName = computed(() => {
    return activeTicket.value?.assignedModeratorName || null;
  });

  const isTicketClosed = computed(() =>
    isSupportTicketClosed(activeTicket.value),
  );

  const isChatLocked = computed(() =>
    isSupportTicketLocked(activeTicket.value),
  );

  const isChatBlockedByMod = computed(() =>
    Boolean(activeTicket.value?.chatBlocked && !isTicketClosed.value),
  );

  /**
   * Fetch tickets created by the active user (Candidato / Organización)
   */
  const fetchMyTickets = async (silent = false): Promise<SupportTicket[]> => {
    if (!silent) isLoadingTickets.value = true;
    try {
      const res = await apiFetch<
        SupportTicket[] | { tickets?: SupportTicket[] }
      >("/support/my-tickets");
      const list: SupportTicket[] = Array.isArray(res)
        ? res
        : Array.isArray(res?.tickets)
          ? res.tickets
          : [];
      tickets.value = list;
      return list;
    } catch (err) {
      console.error("Error al obtener tickets de soporte:", err);
      showError(
        "Error de soporte",
        extractApiErrorMessage(err, "Error al cargar tus reportes de soporte."),
      );
      return [];
    } finally {
      if (!silent) isLoadingTickets.value = false;
    }
  };

  /**
   * Fetch all tickets for moderators and admins
   */
  const fetchAllTickets = async (
    statusFilter?: string,
    silent = false,
  ): Promise<SupportTicket[]> => {
    if (!silent) isLoadingTickets.value = true;
    try {
      const query =
        statusFilter && statusFilter !== "ALL" && statusFilter !== "MINE"
          ? `?status=${encodeURIComponent(statusFilter)}`
          : "";
      const res = await apiFetch<
        SupportTicket[] | { tickets?: SupportTicket[] }
      >(`/support/tickets${query}`);
      const list: SupportTicket[] = Array.isArray(res)
        ? res
        : Array.isArray(res?.tickets)
          ? res.tickets
          : [];
      tickets.value = list;
      return list;
    } catch (err) {
      console.error("Error al obtener cola de tickets:", err);
      showError(
        "Error de soporte",
        extractApiErrorMessage(
          err,
          "Error al cargar la cola de moderación de tickets.",
        ),
      );
      return [];
    } finally {
      if (!silent) isLoadingTickets.value = false;
    }
  };

  /**
   * Fetch conversation history for a specific ticket
   */
  const fetchTicketMessages = async (ticketId: string, silent = false) => {
    if (!silent) isLoadingMessages.value = true;
    try {
      const res = await apiFetch<
        { messages?: unknown; ticket?: SupportTicket } | SupportTicketMessage[]
      >(`/support/tickets/${ticketId}/messages`);
      const rawMsgs: unknown = Array.isArray(res) ? res : res?.messages;
      const rawList = Array.isArray(rawMsgs) ? rawMsgs : [];
      const msgs: SupportTicketMessage[] = rawList.map((entry) => {
        const m = isRecord(entry) ? entry : {};
        return {
          ...m,
          text: asString(m.text) || extractApiErrorMessage(m, ""),
          message: asString(m.message) || asString(m.text) || "",
        } as unknown as SupportTicketMessage;
      });
      messages.value = msgs;
      const latestTicket = !Array.isArray(res) ? res?.ticket : undefined;
      if (latestTicket) {
        // Sync active ticket with latest metadata (assignment, status)
        activeTicket.value = latestTicket;
        const idx = tickets.value.findIndex(
          (t) => (t.id || t.ticketId) === ticketId,
        );
        if (idx !== -1) {
          const currentTicket = tickets.value[idx];
          if (currentTicket) {
            tickets.value[idx] = { ...currentTicket, ...latestTicket };
          }
        }
      }
      return messages.value;
    } catch (err) {
      console.error("Error al cargar mensajes del ticket:", err);
      showError(
        "Error al cargar",
        extractApiErrorMessage(
          err,
          "No se pudieron cargar los mensajes del ticket.",
        ),
      );
      return [];
    } finally {
      if (!silent) isLoadingMessages.value = false;
    }
  };

  /**
   * Select a ticket and load its thread
   */
  const selectTicket = async (ticket: SupportTicket, silent = false) => {
    activeTicket.value = ticket;
    const ticketId = ticket.id || ticket.ticketId;
    await fetchTicketMessages(ticketId, silent);
  };

  /**
   * Create a new support ticket / problem report
   */
  const createTicket = async (
    payload: CreateTicketDTO,
  ): Promise<SupportTicket | null> => {
    isCreatingTicket.value = true;
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>(
        "/support/tickets",
        {
          method: "POST",
          body: {
            ...payload,
            userName: userName.value,
          },
        },
      );

      if (res?.ticket) {
        tickets.value.unshift(res.ticket);
        activeTicket.value = res.ticket;
        const ticketId = res.ticket.id || res.ticket.ticketId;
        await fetchTicketMessages(ticketId, true);
        showSuccess(
          "Reporte Enviado",
          "Reporte de problema enviado. Un moderador atenderá tu caso pronto.",
        );
        return res.ticket;
      }
      return null;
    } catch (err) {
      console.error("Error al crear reporte de soporte:", err);
      showError(
        "Error al enviar",
        extractApiErrorMessage(err, "Error al enviar el reporte de problema."),
      );
      return null;
    } finally {
      isCreatingTicket.value = false;
    }
  };

  const appendMessageSafe = (rawMsg: Partial<SupportTicketMessage>) => {
    const rawRecord = rawMsg as unknown as Record<string, unknown>;
    const normalizedMsg: SupportTicketMessage = {
      ...rawMsg,
      text: rawMsg.text || asString(rawRecord.message) || "",
      message: asString(rawRecord.message) || rawMsg.text || "",
    } as unknown as SupportTicketMessage;

    const isDuplicate = messages.value.some(
      (m) =>
        (m.messageId &&
          normalizedMsg.messageId &&
          m.messageId === normalizedMsg.messageId) ||
        (m.createdAt &&
          normalizedMsg.createdAt &&
          m.createdAt === normalizedMsg.createdAt &&
          m.senderId === normalizedMsg.senderId) ||
        (m.senderId &&
          normalizedMsg.senderId &&
          m.senderId === normalizedMsg.senderId &&
          (m.message || m.text) ===
            (normalizedMsg.message || normalizedMsg.text) &&
          Math.abs(
            new Date(m.createdAt || 0).getTime() -
              new Date(normalizedMsg.createdAt || 0).getTime(),
          ) < 3000),
    );
    if (!isDuplicate) {
      messages.value = [...messages.value, normalizedMsg];
    }
    return normalizedMsg;
  };

  /**
   * Send a message in the active ticket thread
   */
  const sendMessage = async (
    ticketId: string,
    text: string,
    attachments?: TicketAttachment[],
  ): Promise<boolean> => {
    if (isSending.value) return false;
    if (!text.trim() && (!attachments || attachments.length === 0))
      return false;

    if (isSupportTicketLocked(activeTicket.value)) {
      const lockMsg = activeTicket.value?.chatBlocked
        ? "Esta conversación ha sido bloqueada por moderación y es de solo lectura."
        : "Este ticket ya fue resuelto/cerrado y es de solo lectura.";
      showError("Chat en Solo Lectura", lockMsg);
      return false;
    }

    // Concurrency check for moderators
    if (isModerator.value && isAssignedToOther.value) {
      showError(
        "Caso Bloqueado",
        `Este caso está asignado a ${assignedModeratorName.value || "otro moderador"}. No puedes responder concurrentemente.`,
      );
      return false;
    }

    isSending.value = true;
    try {
      const res = await apiFetch<{
        message?: SupportTicketMessage | string;
        msg?: SupportTicketMessage;
        assignedModeratorId?: string;
        assignedModeratorName?: string;
      }>(`/support/tickets/${ticketId}/messages`, {
        method: "POST",
        body: {
          text: text.trim(),
          message: text.trim(),
          attachments,
          senderName: userName.value,
        },
      });

      const resMessage = res?.message;
      const sentMsg: SupportTicketMessage | null =
        res?.msg ||
        (typeof resMessage === "object" && resMessage !== null
          ? (resMessage as SupportTicketMessage)
          : null);

      if (sentMsg) {
        const sentRecord = sentMsg as unknown as Record<string, unknown>;
        const normalizedMsg = appendMessageSafe({
          ...sentMsg,
          text: sentMsg.text || asString(sentRecord.message) || text.trim(),
          message: asString(sentRecord.message) || sentMsg.text || text.trim(),
        });

        // Update activeTicket auto-assignment if newly assigned
        if (activeTicket.value) {
          activeTicket.value.lastMessage = text.trim();
          activeTicket.value.lastMessageAt =
            normalizedMsg.createdAt || new Date().toISOString();
          if (res.assignedModeratorId) {
            activeTicket.value.assignedModeratorId = res.assignedModeratorId;
            activeTicket.value.assignedModeratorName =
              res.assignedModeratorName;
            activeTicket.value.status = "EN_PROCESO";
          }
        }

        // Update in list
        const idx = tickets.value.findIndex(
          (t) => (t.id || t.ticketId) === ticketId,
        );
        if (idx !== -1 && activeTicket.value) {
          const currentTicket = tickets.value[idx];
          if (currentTicket) {
            tickets.value[idx] = {
              ...currentTicket,
              ...activeTicket.value,
            };
          }
        }
      }
      return true;
    } catch (err) {
      console.error("Error al enviar mensaje:", err);
      const errMsg = extractApiErrorMessage(
        err,
        "No se pudo enviar el mensaje.",
      );
      if (getApiErrorStatus(err) === 403) {
        await fetchTicketMessages(ticketId, true);
      }
      showError("No se pudo enviar", errMsg);
      return false;
    } finally {
      isSending.value = false;
    }
  };

  /**
   * Blocks or unblocks sending new messages in a support ticket conversation (read-only lock)
   */
  const toggleTicketBlock = async (
    ticketId: string,
    blocked: boolean,
    reason?: string,
  ): Promise<boolean> => {
    if (isProcessingAction.value) return false;
    if (isModerator.value && isAssignedToOther.value) {
      showError(
        "Caso Bloqueado",
        `Solo ${assignedModeratorName.value || "el moderador asignado"} o un Administrador puede modificar el bloqueo de este chat.`,
      );
      return false;
    }

    isProcessingAction.value = true;
    try {
      const cleanReason = typeof reason === "string" ? reason.trim() : "";
      const res = await apiFetch<{
        ticketId: string;
        chatBlocked: boolean;
        blockedReason?: string | null;
        systemMessage?: SupportTicketMessage;
      }>(`/support/tickets/${ticketId}/block`, {
        method: "POST",
        body: {
          blocked,
          reason: cleanReason || undefined,
          moderatorName: userName.value,
        },
      });

      const nextBlocked =
        res?.chatBlocked !== undefined ? Boolean(res.chatBlocked) : blocked;
      const nextReason =
        res?.blockedReason !== undefined
          ? res.blockedReason
          : nextBlocked
            ? cleanReason || null
            : null;

      if (
        activeTicket.value &&
        (activeTicket.value.id === ticketId ||
          activeTicket.value.ticketId === ticketId)
      ) {
        activeTicket.value.chatBlocked = nextBlocked;
        activeTicket.value.blockedReason = nextReason;
        if (res?.systemMessage) {
          activeTicket.value.lastMessage =
            res.systemMessage.text || res.systemMessage.message;
        }
      }

      if (res?.systemMessage) {
        appendMessageSafe(res.systemMessage);
      }

      const idx = tickets.value.findIndex(
        (t) => (t.id || t.ticketId) === ticketId,
      );
      if (idx !== -1 && activeTicket.value) {
        const currentTicket = tickets.value[idx];
        if (currentTicket) {
          tickets.value[idx] = { ...currentTicket, ...activeTicket.value };
        }
      }

      showSuccess(
        nextBlocked ? "Chat Bloqueado" : "Chat Desbloqueado",
        nextBlocked
          ? "El ticket quedó en modo de solo lectura para ambas partes."
          : "Se rehabilitó el envío de mensajes en el ticket.",
      );
      return true;
    } catch (err) {
      console.error("Error al actualizar bloqueo del chat:", err);
      showError(
        "Error de bloqueo",
        extractApiErrorMessage(
          err,
          "No se pudo actualizar el estado del chat.",
        ),
      );
      return false;
    } finally {
      isProcessingAction.value = false;
    }
  };

  /**
   * Claim or release a ticket (moderator exclusive)
   */
  const claimTicket = async (
    ticketId: string,
    action: "CLAIM" | "RELEASE",
  ): Promise<boolean> => {
    if (isProcessingAction.value) return false;
    isProcessingAction.value = true;
    try {
      const res = await apiFetch<{
        ticketId: string;
        assignedModeratorId: string | null;
        assignedModeratorName: string | null;
        status: string;
      }>(`/support/tickets/${ticketId}/claim`, {
        method: "POST",
        body: { action, moderatorName: userName.value },
      });

      if (
        activeTicket.value &&
        (activeTicket.value.id === ticketId ||
          activeTicket.value.ticketId === ticketId)
      ) {
        activeTicket.value.assignedModeratorId = res.assignedModeratorId;
        activeTicket.value.assignedModeratorName = res.assignedModeratorName;
        activeTicket.value.status = res.status as SupportTicket["status"];
      }

      const idx = tickets.value.findIndex(
        (t) => (t.id || t.ticketId) === ticketId,
      );
      if (idx !== -1 && activeTicket.value) {
        const currentTicket = tickets.value[idx];
        if (currentTicket) {
          tickets.value[idx] = { ...currentTicket, ...activeTicket.value };
        }
      }

      showSuccess(
        action === "CLAIM" ? "Caso Tomado" : "Caso Liberado",
        action === "CLAIM"
          ? "Has tomado el caso. Ahora está asignado exclusivamente a ti."
          : "Caso liberado a la cola general de moderadores.",
      );
      return true;
    } catch (err) {
      console.error("Error al gestionar asignación del ticket:", err);
      showError(
        "Error de asignación",
        extractApiErrorMessage(
          err,
          "Error al modificar la asignación del ticket.",
        ),
      );
      return false;
    } finally {
      isProcessingAction.value = false;
    }
  };

  /**
   * Resolve and close a ticket
   */
  const resolveTicket = async (
    ticketId: string,
    resolutionNotes?: string,
  ): Promise<boolean> => {
    if (isProcessingAction.value) return false;
    isProcessingAction.value = true;
    try {
      const notes = resolutionNotes || "Caso resuelto satisfactoriamente.";
      const res = await apiFetch<{
        ticketId: string;
        status: string;
        resolutionNotes: string;
        resolutionMessage?: SupportTicketMessage;
      }>(`/support/tickets/${ticketId}/resolve`, {
        method: "POST",
        body: { resolutionNotes: notes, notes },
      });

      if (
        activeTicket.value &&
        (activeTicket.value.id === ticketId ||
          activeTicket.value.ticketId === ticketId)
      ) {
        activeTicket.value.status = "RESUELTO";
        activeTicket.value.resolutionNotes = res.resolutionNotes || notes;
        activeTicket.value.lastMessage = `[Caso Resuelto]: ${notes}`;
      }

      if (res?.resolutionMessage) {
        appendMessageSafe({
          ...res.resolutionMessage,
          text:
            res.resolutionMessage.text ||
            res.resolutionMessage.message ||
            `[Caso Resuelto]: ${notes}`,
          message:
            res.resolutionMessage.message ||
            res.resolutionMessage.text ||
            `[Caso Resuelto]: ${notes}`,
        });
      }

      const idx = tickets.value.findIndex(
        (t) => (t.id || t.ticketId) === ticketId,
      );
      if (idx !== -1 && activeTicket.value) {
        const currentTicket = tickets.value[idx];
        if (currentTicket) {
          tickets.value[idx] = { ...currentTicket, ...activeTicket.value };
        }
      }

      showSuccess("Caso Resuelto", "Ticket marcado como resuelto.");
      return true;
    } catch (err) {
      console.error("Error al resolver ticket:", err);
      showError(
        "Error al resolver",
        extractApiErrorMessage(err, "Error al resolver el ticket."),
      );
      return false;
    } finally {
      isProcessingAction.value = false;
    }
  };

  /**
   * Real-time WebSocket dispatch handler
   */
  const handleWsMessage = (payload: Record<string, unknown>) => {
    if (!payload || typeof payload !== "object") return;

    const action = payload.action || payload.type;

    // 1. New Message received in a Ticket thread
    if (
      action === "receiveSupportMessage" ||
      action === "SUPPORT_TICKET_MESSAGE"
    ) {
      const rawMessage = isRecord(payload.message) ? payload.message : null;
      const ticketId =
        asString(payload.ticketId) || asString(rawMessage?.ticketId);
      if (!ticketId || !rawMessage) return;

      const incomingMsg = {
        ...rawMessage,
        text:
          asString(rawMessage.text) || extractApiErrorMessage(rawMessage, ""),
        message:
          asString(rawMessage.message) || asString(rawMessage.text) || "",
      } as unknown as SupportTicketMessage;

      // If this ticket is currently active, push message if not duplicate
      const currentActiveId =
        activeTicket.value?.id || activeTicket.value?.ticketId;
      if (activeTicket.value && currentActiveId === ticketId) {
        const isDuplicate = messages.value.some(
          (m) =>
            (m.messageId &&
              incomingMsg.messageId &&
              m.messageId === incomingMsg.messageId) ||
            (m.createdAt &&
              incomingMsg.createdAt &&
              m.createdAt === incomingMsg.createdAt &&
              m.senderId === incomingMsg.senderId) ||
            (m.senderId &&
              incomingMsg.senderId &&
              m.senderId === incomingMsg.senderId &&
              (m.message || m.text) ===
                (incomingMsg.message || incomingMsg.text) &&
              Math.abs(
                new Date(m.createdAt || 0).getTime() -
                  new Date(incomingMsg.createdAt || 0).getTime(),
              ) < 3000),
        );
        if (!isDuplicate) {
          messages.value = [...messages.value, incomingMsg];
        }

        // Update activeTicket metadata in real time
        activeTicket.value.lastMessage = incomingMsg.text || "Archivo adjunto";
        activeTicket.value.lastMessageAt =
          incomingMsg.createdAt || new Date().toISOString();
        if (payload.assignedModeratorId) {
          activeTicket.value.assignedModeratorId = asNullableString(
            payload.assignedModeratorId,
          );
          activeTicket.value.assignedModeratorName = asNullableString(
            payload.assignedModeratorName,
          );
        }
        if (payload.status) {
          activeTicket.value.status = asString(
            payload.status,
          ) as SupportTicket["status"];
        }
      }

      // Update metadata in the tickets list and move to top
      const idx = tickets.value.findIndex(
        (t) => (t.id || t.ticketId) === ticketId,
      );
      if (idx !== -1) {
        const currentTicket = tickets.value[idx];
        if (!currentTicket) return;
        const updatedTicket: SupportTicket = {
          ...currentTicket,
          lastMessage: incomingMsg.text || "Archivo adjunto",
          lastMessageAt: incomingMsg.createdAt || new Date().toISOString(),
          assignedModeratorId:
            asNullableString(payload.assignedModeratorId) ||
            currentTicket.assignedModeratorId,
          assignedModeratorName:
            asNullableString(payload.assignedModeratorName) ||
            currentTicket.assignedModeratorName,
          status: (asString(payload.status) ||
            currentTicket.status) as SupportTicket["status"],
        };
        tickets.value = [
          updatedTicket,
          ...tickets.value.filter((t) => (t.id || t.ticketId) !== ticketId),
        ];
      } else if (isModerator.value) {
        // Moderator received an update for a ticket not yet in local queue
        fetchAllTickets(undefined, true);
      }
    }

    // 2. New Ticket Created
    if (
      action === "receiveSupportTicketCreated" ||
      action === "SUPPORT_TICKET_CREATED"
    ) {
      const newTicketRecord = isRecord(payload.ticket) ? payload.ticket : null;
      if (!newTicketRecord) return;
      const newTicket = newTicketRecord as unknown as SupportTicket;
      const tId =
        asString(newTicketRecord.id) || asString(newTicketRecord.ticketId);
      const exists = tickets.value.some((t) => (t.id || t.ticketId) === tId);
      if (!exists) {
        tickets.value = [newTicket, ...tickets.value];
      }
    }

    // 3. Ticket Claimed or Released
    if (
      action === "receiveSupportTicketClaimed" ||
      action === "SUPPORT_TICKET_CLAIMED"
    ) {
      const ticketId = asString(payload.ticketId);
      if (!ticketId) return;

      const currentActiveId =
        activeTicket.value?.id || activeTicket.value?.ticketId;
      if (currentActiveId === ticketId && activeTicket.value) {
        activeTicket.value.assignedModeratorId = asNullableString(
          payload.assignedModeratorId,
        );
        activeTicket.value.assignedModeratorName = asNullableString(
          payload.assignedModeratorName,
        );
        if (payload.status) {
          activeTicket.value.status = asString(
            payload.status,
          ) as SupportTicket["status"];
        }
      }

      const idx = tickets.value.findIndex(
        (t) => (t.id || t.ticketId) === ticketId,
      );
      if (idx !== -1) {
        tickets.value = tickets.value.map((t) =>
          (t.id || t.ticketId) === ticketId
            ? {
                ...t,
                assignedModeratorId: asNullableString(
                  payload.assignedModeratorId,
                ),
                assignedModeratorName: asNullableString(
                  payload.assignedModeratorName,
                ),
                status: (asString(payload.status) ||
                  t.status) as SupportTicket["status"],
              }
            : t,
        );
      }
    }

    // 4. Ticket Resolved
    if (
      action === "receiveSupportTicketResolved" ||
      action === "SUPPORT_TICKET_RESOLVED"
    ) {
      const ticketId = asString(payload.ticketId);
      if (!ticketId) return;
      const resolutionNotes = asNullableString(payload.resolutionNotes);

      const currentActiveId =
        activeTicket.value?.id || activeTicket.value?.ticketId;
      if (currentActiveId === ticketId && activeTicket.value) {
        activeTicket.value.status = "RESUELTO";
        activeTicket.value.resolutionNotes = resolutionNotes;
        const resolutionMessage = isRecord(payload.resolutionMessage)
          ? payload.resolutionMessage
          : null;
        if (resolutionMessage) {
          const resMsg = {
            ...resolutionMessage,
            text:
              asString(resolutionMessage.text) ||
              asString(resolutionMessage.message) ||
              `[Caso Resuelto]: ${resolutionNotes}`,
            message:
              asString(resolutionMessage.message) ||
              asString(resolutionMessage.text) ||
              `[Caso Resuelto]: ${resolutionNotes}`,
          } as unknown as SupportTicketMessage;
          const isDup = messages.value.some(
            (m) => m.messageId === resMsg.messageId,
          );
          if (!isDup) {
            messages.value = [...messages.value, resMsg];
          }
        }
      }

      const idx = tickets.value.findIndex(
        (t) => (t.id || t.ticketId) === ticketId,
      );
      if (idx !== -1) {
        tickets.value = tickets.value.map((t) =>
          (t.id || t.ticketId) === ticketId
            ? {
                ...t,
                status: "RESUELTO",
                resolutionNotes,
                lastMessage: `[Caso Resuelto]: ${asString(payload.resolutionNotes) || "Problema atendido."}`,
              }
            : t,
        );
      }
    }

    // 5. Ticket Chat Blocked / Unblocked
    if (
      action === "receiveSupportTicketBlockChanged" ||
      action === "SUPPORT_TICKET_BLOCK_CHANGED"
    ) {
      const ticketId = asString(payload.ticketId);
      if (!ticketId) return;

      const nextBlocked = Boolean(payload.chatBlocked);
      const nextReason = asNullableString(payload.blockedReason) ?? null;
      const systemMessage = isRecord(payload.systemMessage)
        ? payload.systemMessage
        : null;

      const currentActiveId =
        activeTicket.value?.id || activeTicket.value?.ticketId;
      if (currentActiveId === ticketId && activeTicket.value) {
        activeTicket.value.chatBlocked = nextBlocked;
        activeTicket.value.blockedReason = nextReason;
        if (systemMessage) {
          appendMessageSafe(
            systemMessage as unknown as Partial<SupportTicketMessage>,
          );
          activeTicket.value.lastMessage =
            asString(systemMessage.text) || asString(systemMessage.message);
        }
      }

      const idx = tickets.value.findIndex(
        (t) => (t.id || t.ticketId) === ticketId,
      );
      if (idx !== -1) {
        tickets.value = tickets.value.map((t) =>
          (t.id || t.ticketId) === ticketId
            ? {
                ...t,
                chatBlocked: nextBlocked,
                blockedReason: nextReason,
                lastMessage:
                  asString(systemMessage?.text) ||
                  asString(systemMessage?.message) ||
                  t.lastMessage,
              }
            : t,
        );
      }
    }
  };

  /**
   * Connect to WebSocket for real-time ticket messaging and concurrency updates
   */
  const connectWebSocket = () => {
    if (typeof window === "undefined") return;
    const s = session.value;
    const token = s?.idToken || s?.accessToken || "";
    if (!token) {
      console.warn("No token available for support WebSocket connection.");
      return;
    }

    if (wsClient) {
      wsClient.disconnect();
      wsClient = null;
    }

    const roleParam = isModerator.value ? "&role=MODERATOR" : "";
    const wsUrl = `${config.public.wsUrl}?token=${token}${roleParam}`;

    wsClient = new WebSocketClient({
      url: wsUrl,
      reconnect: true,
      maxReconnectAttempts: 15,
      baseReconnectDelay: 2000,
      onMessage: handleWsMessage,
      onStatusChange: (status) => {
        wsStatus.value = status;
      },
    });

    wsClient.connect();
  };

  /**
   * Disconnect from WebSocket
   */
  const closeWebSocket = () => {
    if (wsClient) {
      wsClient.disconnect();
      wsClient = null;
    }
    wsStatus.value = "disconnected";
  };

  return {
    tickets,
    activeTicket,
    messages,
    isLoadingTickets,
    isLoadingMessages,
    isSending,
    isProcessingAction,
    isCreatingTicket,
    userId,
    userName,
    userRole,
    isModerator,
    isAssignedToMe,
    isAssignedToOther,
    assignedModeratorName,
    isTicketClosed,
    isChatLocked,
    isChatBlockedByMod,
    wsStatus,
    wsConnected,
    connectWebSocket,
    closeWebSocket,
    handleWsMessage,
    fetchMyTickets,
    fetchAllTickets,
    fetchTicketMessages,
    selectTicket,
    createTicket,
    sendMessage,
    claimTicket,
    toggleTicketBlock,
    resolveTicket,
  };
}
