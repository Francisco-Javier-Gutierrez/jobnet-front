import { getAuthHeaders } from "./useApiClient";

export interface CvInteractionOptions {
  action?: "VIEW" | "DOWNLOAD" | "OPEN";
  recruiterName?: string;
  companyName?: string;
  vacancyTitle?: string;
}

export function useCvInteraction() {
  const auth = typeof useAuth === "function" ? useAuth() : { data: ref(null) };
  const session = auth.data;

  const notifyCvInteraction = async (
    candidateId: string,
    options: CvInteractionOptions = {},
  ): Promise<{ success: boolean; sentPush?: boolean }> => {
    if (!candidateId) return { success: false };

    const recruiterUser = session.value?.user;
    const rawRole = (
      recruiterUser?.tipoUsuario ||
      recruiterUser?.role ||
      session.value?.tipoUsuario ||
      ""
    ).toUpperCase();

    // Solo notificar si la interacción la realiza una ORGANIZACIÓN/EMPRESA
    // Nunca notificar si es un CANDIDATO o si el usuario interactúa con su propio CV
    const isCandidate = rawRole === "CANDIDATO";
    const currentUserId =
      recruiterUser?.id || recruiterUser?.uuid || recruiterUser?.sub;
    if (
      isCandidate ||
      (currentUserId &&
        String(currentUserId).toLowerCase() ===
          String(candidateId).toLowerCase())
    ) {
      return { success: false };
    }

    const action = options.action || "VIEW";
    const recruiterName =
      options.recruiterName ||
      recruiterUser?.name ||
      recruiterUser?.nombre ||
      "";
    const companyName =
      options.companyName ||
      recruiterUser?.companyName ||
      recruiterUser?.nombreComercial ||
      recruiterUser?.empresa ||
      "Organización Reclutadora";
    const vacancyTitle = options.vacancyTitle || "";

    const payload = {
      action,
      recruiterName,
      companyName,
      vacancyTitle,
      timestamp: new Date().toISOString(),
    };

    const authHeaders = getAuthHeaders();

    try {
      // El proxy Nitro es la única ruta autorizada: autentica la sesión,
      // reenvía al backend y propaga errores reales sin fabricar éxito.
      const response = await $fetch<{ success?: boolean; sentPush?: boolean }>(
        `/api/candidates/${encodeURIComponent(candidateId)}/cv-interaction`,
        {
          method: "POST",
          body: payload,
          headers: authHeaders,
        },
      );
      if (!response?.success) return { success: false };
      return { success: true, sentPush: Boolean(response.sentPush) };
    } catch (e) {
      console.warn(
        "[useCvInteraction] Error dispatching interaction notification:",
        e,
      );
      return { success: false };
    }
  };

  return {
    notifyCvInteraction,
  };
}
