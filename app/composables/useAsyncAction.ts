import { extractApiErrorMessage } from "~/utils/apiError";

function toErrorRecord(error: unknown): Record<string, unknown> {
  if (typeof error === "object" && error !== null) {
    return error as Record<string, unknown>;
  }
  return { message: typeof error === "string" ? error : String(error ?? "") };
}

export interface AsyncActionOptions<T> {
  successTitle?: string;
  successMessage?: string | ((result: T) => string);
  errorTitle?: string;
  errorMessage?: string | ((error: Record<string, unknown>) => string);
  showSuccessFeedback?: boolean;
  showErrorFeedback?: boolean;
  onSuccess?: (result: T) => void;
  onError?: (error: Record<string, unknown>) => void;
}

export function useAsyncAction<T = unknown>() {
  const isLoading = ref(false);
  const error = ref<Record<string, unknown> | null>(null);
  const data = ref<T | null>(null);

  async function execute(
    asyncFn: () => Promise<T>,
    options: AsyncActionOptions<T> = {},
  ): Promise<T | null> {
    const {
      successTitle = "Éxito",
      successMessage,
      errorTitle = "Error",
      errorMessage,
      showSuccessFeedback = true,
      showErrorFeedback = true,
      onSuccess,
      onError,
    } = options;

    const { showSuccess, showError } = useAppFeedback();

    isLoading.value = true;
    error.value = null;

    try {
      const res = await asyncFn();
      data.value = res;

      if (showSuccessFeedback && (successMessage || successTitle)) {
        const msg =
          typeof successMessage === "function"
            ? successMessage(res)
            : successMessage || "Operación realizada correctamente";
        showSuccess(successTitle, msg);
      }

      if (onSuccess) {
        onSuccess(res);
      }

      return res;
    } catch (err) {
      const errorRecord = toErrorRecord(err);
      error.value = errorRecord;
      console.error("Async Action Error:", err);

      if (showErrorFeedback) {
        const msg =
          typeof errorMessage === "function"
            ? errorMessage(errorRecord)
            : errorMessage ||
              extractApiErrorMessage(
                err,
                "Ocurrió un error al procesar la solicitud",
              );
        showError(errorTitle, msg);
      }

      if (onError) {
        onError(errorRecord);
      }

      return null;
    } finally {
      isLoading.value = false;
    }
  }

  return {
    isLoading,
    error,
    data,
    execute,
  };
}
