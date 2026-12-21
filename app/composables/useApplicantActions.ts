import type { ApplicantCandidate } from "~/types";
import { apiClient } from "./useApiClient";
import { useActionLoading } from "~/composables/useActionLoading";
import { useAppFeedback } from "~/composables/useAppFeedback";
import { extractApiErrorMessage } from "~/utils/apiError";

const successMsg = ref("");
const pendingCandidateItem = ref<ApplicantCandidate | null>(null);

const isInterviewModalOpen = ref(false);
const interviewDetails = ref("");

const isRejectModalOpen = ref(false);
const rejectionReason = ref("");

const { isPending, runWithLoading } = useActionLoading();
const isSubmittingModal = ref(false);

export const useApplicantActions = () => {
  const { showError } = useAppFeedback();

  const getStatusLabel = (st: string) => {
    switch (st) {
      case "PENDIENTE":
        return "Pendiente";
      case "EN_CONTACTO":
        return "En Contacto";
      case "SELECCIONADO":
        return "Seleccionado";
      case "RECHAZADO":
        return "Rechazado";
      case "CONTRATADO":
        return "Contratado";
      default:
        return st;
    }
  };

  const getStatusBadgeClass = (st: string) => {
    switch (st) {
      case "PENDIENTE":
        return "bg-amber-500/10 text-amber-600 border border-amber-500/20";
      case "EN_CONTACTO":
        return "bg-sky-500/10 text-sky-600 border border-sky-500/20";
      case "SELECCIONADO":
        return "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20";
      case "CONTRATADO":
        return "bg-indigo-500/10 text-indigo-600 border border-indigo-500/20";
      case "RECHAZADO":
        return "bg-rose-500/10 text-rose-600 border border-rose-500/20";
      default:
        return "bg-slate-500/10 text-slate-600 border border-slate-500/20";
    }
  };

  const isCandidateUpdating = (candidateId?: string | number | null) =>
    Boolean(candidateId && isPending(`stage-${candidateId}`));

  const submitStatusUpdate = async (
    candidate: ApplicantCandidate,
    backendStatus: string,
    details?: string,
  ): Promise<boolean> => {
    let updated = false;
    await runWithLoading(`stage-${candidate.id}`, async () => {
      try {
        await apiClient.put(
          `/applications/${candidate.jobId}/${candidate.id}/status`,
          {
            status: backendStatus,
            detallesEntrevista: details || null,
          },
        );
        candidate.status = backendStatus;
        successMsg.value = `Estado de candidato ${candidate.name} actualizado con éxito a ${getStatusLabel(backendStatus)}.`;
        setTimeout(() => (successMsg.value = ""), 4500);
        updated = true;
      } catch (e) {
        console.error("Error updating candidate application status:", e);
        showError(
          "Error",
          extractApiErrorMessage(
            e,
            "No se pudo actualizar el estado del candidato.",
          ),
        );
      }
    });
    return updated;
  };

  const advanceCandidateStage = (candidate: ApplicantCandidate) => {
    pendingCandidateItem.value = candidate;
    if (candidate.status === "PENDIENTE") {
      interviewDetails.value = "";
      isInterviewModalOpen.value = true;
    } else if (candidate.status === "EN_CONTACTO") {
      submitStatusUpdate(candidate, "SELECCIONADO");
    } else if (candidate.status === "SELECCIONADO") {
      submitStatusUpdate(candidate, "CONTRATADO");
    }
  };

  const submitInterviewTransition = async () => {
    if (!pendingCandidateItem.value || isSubmittingModal.value) return;
    isSubmittingModal.value = true;
    try {
      const updated = await submitStatusUpdate(
        pendingCandidateItem.value,
        "EN_CONTACTO",
        interviewDetails.value,
      );
      if (updated) {
        isInterviewModalOpen.value = false;
        pendingCandidateItem.value = null;
      }
    } finally {
      isSubmittingModal.value = false;
    }
  };

  const triggerReject = (candidate: ApplicantCandidate) => {
    pendingCandidateItem.value = candidate;
    rejectionReason.value = "";
    isRejectModalOpen.value = true;
  };

  const submitRejection = async () => {
    if (!pendingCandidateItem.value || isSubmittingModal.value) return;
    const candidate = pendingCandidateItem.value;
    isSubmittingModal.value = true;
    try {
      await apiClient.put(
        `/applications/${candidate.jobId}/${candidate.id}/status`,
        {
          status: "RECHAZADO",
          motivoRechazo: rejectionReason.value,
        },
      );
      candidate.status = "RECHAZADO";
      successMsg.value = `Candidato ${candidate.name} descartado con éxito. Se le ha enviado un correo automático.`;
      setTimeout(() => (successMsg.value = ""), 4500);
      isRejectModalOpen.value = false;
      pendingCandidateItem.value = null;
    } catch (e) {
      console.error("Error rejecting candidate application:", e);
      showError(
        "Error",
        extractApiErrorMessage(e, "No se pudo descartar al candidato."),
      );
    } finally {
      isSubmittingModal.value = false;
    }
  };

  return {
    successMsg,
    pendingCandidateItem,
    isInterviewModalOpen,
    interviewDetails,
    isRejectModalOpen,
    rejectionReason,
    isSubmittingModal,
    isCandidateUpdating,
    getStatusLabel,
    getStatusBadgeClass,
    advanceCandidateStage,
    submitInterviewTransition,
    triggerReject,
    submitRejection,
  };
};
