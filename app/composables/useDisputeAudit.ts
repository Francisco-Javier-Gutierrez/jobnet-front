import { ref, computed } from "vue";
import type { Incident } from "~/types";
import { useAuth } from "#imports";
import { useActionLoading } from "~/composables/useActionLoading";
import { extractApiErrorMessage } from "~/utils/apiError";

export interface AuditMessage {
  id: string;
  senderId: string;
  senderRole: "CANDIDATO" | "ORGANIZACION" | "SISTEMA";
  senderName: string;
  text: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
  createdAt: string;
}

export function useDisputeAudit(onRefresh?: () => Promise<void> | void) {
  const isAuditModalOpen = ref(false);
  const selectedIncident = ref<Incident | null>(null);
  const chatMessages = ref<AuditMessage[]>([]);
  const isLoadingChat = ref(false);
  const isSubmittingDictum = ref(false);
  const { isPending, runWithLoading } = useActionLoading();
  const isOpeningAudit = (id: string) => isPending(`open-${id}`);
  const isInspectingAudit = (id: string) => isPending(`inspect-${id}`);
  const dictumAction = ref<
    "SANCION_ORGANIZACION" | "ADVERTENCIA" | "DESESTIMADA"
  >("SANCION_ORGANIZACION");
  const dictumNotes = ref("");
  const graceDays = ref(4);
  const successMsg = ref("");
  const errorMsg = ref("");

  const { data: sessionData } = useAuth();

  const userRole = computed(() => {
    return (sessionData.value?.user?.tipoUsuario || "").toUpperCase();
  });

  const isModerator = computed(() => {
    const r = userRole.value;
    return r === "MODERATOR" || r === "MODERADOR" || r === "ADMIN";
  });

  const getAuthHeaders = (): Record<string, string> => {
    const token =
      sessionData.value?.idToken || sessionData.value?.accessToken || "";
    const role =
      sessionData.value?.user?.tipoUsuario ||
      sessionData.value?.user?.role ||
      userRole.value ||
      "MODERATOR";
    const userId =
      sessionData.value?.user?.id || sessionData.value?.user?.uuid || "";

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-user-id": userId,
      "x-user-role": role,
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const loadChat = async (incidentId: string) => {
    isLoadingChat.value = true;
    errorMsg.value = "";
    try {
      const res = await $fetch<Record<string, unknown>>(
        `/api/moderator/incidents/${incidentId}/audit-chat`,
        {
          headers: getAuthHeaders(),
        },
      );
      const rawMessages = res?.messages;
      chatMessages.value = Array.isArray(rawMessages)
        ? (rawMessages as AuditMessage[])
        : [];
    } catch (err) {
      errorMsg.value = extractApiErrorMessage(
        err,
        "No se pudo cargar el historial de mensajes.",
      );
    } finally {
      isLoadingChat.value = false;
    }
  };

  /**
   * Fase 1: Apertura de Auditoría
   * Admite la incidencia formal, despacha notificación a ambas partes y supervisa el canal
   */
  const openAudit = async (incident: Incident) => {
    await runWithLoading(`open-${incident.id}`, async () => {
      errorMsg.value = "";
      try {
        const res = await $fetch<Record<string, unknown>>(
          `/api/moderator/incidents/${incident.id}/open-audit`,
          {
            method: "POST",
            headers: getAuthHeaders(),
            body: {
              notes: `Apertura formal de auditoría por controversia de ${incident.infraccion || "infracción grave"}.`,
            },
          },
        );

        incident.estatus = "AUDITORIA";
        incident.status = "AUDITORIA";
        incident.auditState = "AUDIT_ACTIVE";
        incident.supervisionStatus = "UNDER_AUDIT";

        successMsg.value = extractApiErrorMessage(
          res,
          "Fase 1 completada: Notificación formal despachada a ambas partes. Canal supervisado.",
        );

        // Automatically inspect the audit chat
        selectedIncident.value = incident;
        dictumAction.value = "SANCION_ORGANIZACION";
        dictumNotes.value = "";
        graceDays.value = 4;
        await loadChat(incident.id);
        isAuditModalOpen.value = true;

        setTimeout(() => (successMsg.value = ""), 6000);
        if (onRefresh) await onRefresh();
      } catch (err) {
        errorMsg.value = extractApiErrorMessage(
          err,
          "Error al abrir la auditoría de mensajería.",
        );
        setTimeout(() => (errorMsg.value = ""), 6000);
      }
    });
  };

  /**
   * Fase 2: Inspección de solo lectura del historial
   */
  const inspectAuditChat = async (incident: Incident) => {
    await runWithLoading(`inspect-${incident.id}`, async () => {
      selectedIncident.value = incident;
      dictumAction.value = "SANCION_ORGANIZACION";
      dictumNotes.value = "";
      graceDays.value = 4;
      await loadChat(incident.id);
      isAuditModalOpen.value = true;
    });
  };

  /**
   * Fase 2: Emisión del Dictamen Oficial del Moderador
   */
  const submitDictum = async () => {
    if (!selectedIncident.value) return;
    if (!dictumNotes.value.trim()) {
      errorMsg.value = "Debe proporcionar una justificación para el dictamen.";
      return;
    }

    isSubmittingDictum.value = true;
    errorMsg.value = "";
    try {
      const incidentId = selectedIncident.value.id;
      const res = await $fetch<Record<string, unknown>>(
        `/api/moderator/incidents/${incidentId}/audit-dictum`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: {
            dictum: dictumAction.value,
            notes: dictumNotes.value.trim(),
            graceDays: graceDays.value,
          },
        },
      );

      if (selectedIncident.value) {
        selectedIncident.value.estatus = "RESUELTO";
        selectedIncident.value.status = "RESUELTO";
        selectedIncident.value.auditState = "AUDIT_CONCLUDED";
        selectedIncident.value.auditDictum = dictumAction.value;
        selectedIncident.value.auditDictumNotes = dictumNotes.value.trim();
        selectedIncident.value.supervisionStatus = "CONCLUDED";
      }

      successMsg.value = extractApiErrorMessage(
        res,
        "Dictamen oficial registrado con éxito. Expediente concluido.",
      );
      isAuditModalOpen.value = false;

      setTimeout(() => (successMsg.value = ""), 6000);
      if (onRefresh) await onRefresh();
    } catch (err) {
      errorMsg.value = extractApiErrorMessage(
        err,
        "Error al emitir el dictamen de auditoría.",
      );
    } finally {
      isSubmittingDictum.value = false;
    }
  };

  const closeAuditModal = () => {
    isAuditModalOpen.value = false;
  };

  return {
    isModerator,
    userRole,
    isAuditModalOpen,
    selectedIncident,
    chatMessages,
    isLoadingChat,
    isSubmittingDictum,
    isOpeningAudit,
    isInspectingAudit,
    dictumAction,
    dictumNotes,
    graceDays,
    successMsg,
    errorMsg,
    openAudit,
    inspectAuditChat,
    submitDictum,
    closeAuditModal,
  };
}
