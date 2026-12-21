import { createError } from "h3";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value;
    }
  }
  return "";
}

/**
 * Returns a printable message for logs from an unknown thrown value.
 */
export function getErrorDebugMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (isRecord(error)) {
    const message = firstString(error.message, error.statusMessage);
    if (message) return message;
  }
  return String(error);
}

/**
 * Extrae el código de error (Cognito/AWS usa `__type`, JS usa `name`/`code`).
 */
export function getErrorCode(error: unknown): string {
  if (!isRecord(error)) return "";
  const data = isRecord(error.data) ? error.data : {};
  return firstString(
    error.__type,
    error.name,
    error.code,
    data.code,
    data.__type,
    data.name,
  );
}

/**
 * Extrae el código HTTP de un error (`statusCode` o `status`).
 */
export function getErrorStatus(error: unknown): number | undefined {
  if (!isRecord(error)) return undefined;
  for (const candidate of [error.statusCode, error.status]) {
    if (typeof candidate === "number") return candidate;
  }
  return undefined;
}

/**
 * Extrae el mensaje legible de un error (`statusMessage` o `message`).
 */
export function getErrorStatusMessage(error: unknown): string {
  if (isRecord(error)) return firstString(error.statusMessage, error.message);
  return typeof error === "string" ? error : "";
}

/**
 * Normalizes list-shaped backend responses: either a plain array or `{ data: [...] }`.
 */
export function unwrapListResponse(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (isRecord(data) && Array.isArray(data.data)) return data.data;
  return [];
}

/**
 * Forwards backend errors from Nitro API proxy routes while preserving
 * both the nested `data` payload and a single-line human-readable `statusMessage`.
 */
export function throwBackendProxyError(
  error: unknown,
  fallbackMessage: string,
): never {
  const err = isRecord(error) ? error : {};
  const data = isRecord(err.data) ? err.data : {};
  const rawMsg =
    firstString(data.error, data.message, err.statusMessage) || fallbackMessage;

  const cleanStatusMessage = String(rawMsg)
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 300);

  throw createError({
    statusCode: typeof err.statusCode === "number" ? err.statusCode : 500,
    statusMessage: cleanStatusMessage || fallbackMessage,
    data,
  });
}
