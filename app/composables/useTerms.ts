import { ref } from "vue";
import { useRuntimeConfig } from "#imports";
import { extractApiErrorMessage } from "~/utils/apiError";
import { getAuthHeaders } from "~/composables/useApiClient";

export interface TermsVersionData {
  version: string;
  title: string;
  summary: string;
  effectiveDate: string;
  updatedAt?: string;
  updatedBy?: string;
  changelog?: string[] | string;
}

interface TermsVersionResponse {
  version?: string;
  title?: string;
  summary?: string;
  effectiveDate?: string;
  updatedAt?: string;
  updatedBy?: string;
  changelog?: string[] | string;
}

interface TermsHistoryResponse {
  history?: TermsVersionData[];
}

export function useTerms() {
  const config = useRuntimeConfig();
  const apiUrl = config.public.apiUrl;

  const currentTerms = ref<TermsVersionData>({
    version: "1.0.0",
    title: "Términos y Condiciones de Uso",
    summary:
      "Términos y condiciones oficiales de la plataforma de empleo y red profesional JobNet.",
    effectiveDate: "13 de agosto de 2026",
  });

  const history = ref<TermsVersionData[]>([]);
  const loading = ref(false);
  const updating = ref(false);
  const error = ref<string | null>(null);

  const fetchCurrentTerms = async () => {
    loading.value = true;
    error.value = null;
    try {
      const res = await $fetch<TermsVersionResponse>(
        `${apiUrl}/terms/version`,
        {
          method: "GET",
        },
      );
      if (res && res.version) {
        currentTerms.value = {
          version: res.version,
          title: res.title || "Términos y Condiciones de Uso",
          summary: res.summary || "",
          effectiveDate: res.effectiveDate || "13 de agosto de 2026",
          updatedAt: res.updatedAt,
          updatedBy: res.updatedBy,
          changelog: res.changelog,
        };
      }
    } catch (err) {
      console.warn(
        "No se pudo cargar la versión de términos desde la API, usando versión base:",
        err,
      );
      // Fallback base local
    } finally {
      loading.value = false;
    }
  };

  const fetchTermsHistory = async () => {
    loading.value = true;
    error.value = null;
    try {
      const res = await $fetch<TermsHistoryResponse>(
        `${apiUrl}/admin/terms/history`,
        {
          method: "GET",
          headers: getAuthHeaders(),
        },
      );
      if (res && Array.isArray(res.history)) {
        history.value = res.history;
      }
    } catch (err) {
      console.error("Error al consultar histórico de términos:", err);
      error.value = extractApiErrorMessage(err, "Error al obtener histórico");
    } finally {
      loading.value = false;
    }
  };

  const updateTermsAndBroadcast = async (payload: {
    version: string;
    title?: string;
    summary: string;
    effectiveDate: string;
    notifyUsers?: boolean;
    changelog?: string[] | string;
  }) => {
    updating.value = true;
    error.value = null;
    try {
      const res = await $fetch<Record<string, unknown>>(
        `${apiUrl}/admin/terms/update`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: payload,
        },
      );

      // Refrescar versión actual local
      await fetchCurrentTerms();
      return res;
    } catch (err) {
      console.error("Error al actualizar términos:", err);
      const msg = extractApiErrorMessage(err, "Error al actualizar términos");
      error.value = msg;
      throw new Error(msg);
    } finally {
      updating.value = false;
    }
  };

  return {
    currentTerms,
    history,
    loading,
    updating,
    error,
    fetchCurrentTerms,
    fetchTermsHistory,
    updateTermsAndBroadcast,
  };
}
