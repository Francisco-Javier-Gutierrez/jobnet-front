const GENERIC_HTTP_MESSAGES = new Set([
  "bad request",
  "unauthorized",
  "forbidden",
  "not found",
  "conflict",
  "internal server error",
  "unprocessable entity",
  "too many requests",
  "service unavailable",
  "error",
]);

function pickNonGenericString(
  val: unknown,
  allowGeneric: boolean = false,
): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (!allowGeneric && GENERIC_HTTP_MESSAGES.has(trimmed.toLowerCase())) {
    return null;
  }
  return trimmed;
}

function extractFromObject(
  obj: unknown,
  allowGeneric: boolean = false,
): string | null {
  if (!obj) return null;
  if (typeof obj === "string") {
    return pickNonGenericString(obj, allowGeneric);
  }
  if (typeof obj !== "object") return null;

  const rec = obj as Record<string, unknown>;
  const candidates = [
    rec.error,
    rec.message,
    rec.statusMessage,
    rec.detail,
    rec.reason,
  ];
  for (const candidate of candidates) {
    const picked = pickNonGenericString(candidate, allowGeneric);
    if (picked) return picked;
  }
  return null;
}

/**
 * Extracts a human-readable backend error message from FetchError / Nitro createError
 * responses without ever coercing boolean `{ error: true }` into `"true"`.
 */
export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;
  if (typeof err === "string") {
    return pickNonGenericString(err) || fallback;
  }
  if (typeof err !== "object") return fallback;

  const e = err as Record<string, unknown>;
  const eData = e.data as Record<string, unknown> | undefined;
  const eResponse = e.response as Record<string, unknown> | undefined;
  const eResponseData = eResponse?._data as Record<string, unknown> | undefined;
  const eUnderscoreData = e._data as Record<string, unknown> | undefined;

  // 1. Nested Nitro createError payload: err.data.data / err.response._data.data
  const nestedContainers = [
    eData?.data,
    eResponseData?.data,
    eUnderscoreData?.data,
  ];
  for (const container of nestedContainers) {
    const found = extractFromObject(container, true);
    if (found) return found;
  }

  // 2. Direct payload: err.data / err.response._data / err._data
  const directContainers = [eData, eResponseData, eUnderscoreData];
  for (const container of directContainers) {
    const found = extractFromObject(container, false);
    if (found) return found;
  }

  // 3. Top-level statusMessage / message (ignoring FetchError URL boilerplate)
  const topLevel = [e.statusMessage, e.message];
  for (const candidate of topLevel) {
    const picked = pickNonGenericString(candidate, false);
    if (picked && !/^\[[A-Z]+\]\s+"[^"]+":\s+\d+/.test(picked)) {
      return picked;
    }
  }

  return fallback;
}

/**
 * Devuelve el payload `error.data` como registro seguro para inspeccionar
 * campos específicos del backend (p. ej. `cooldown`, `remainingSeconds`).
 */
export function getApiErrorData(error: unknown): Record<string, unknown> {
  if (typeof error !== "object" || error === null) return {};
  const data = (error as Record<string, unknown>).data;
  return typeof data === "object" && data !== null
    ? (data as Record<string, unknown>)
    : {};
}

/**
 * Extrae el código HTTP de un error de fetch/ofetch venga en `statusCode`,
 * `status` o `response.status`.
 */
export function getApiErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const e = error as Record<string, unknown>;
  const response =
    typeof e.response === "object" && e.response !== null
      ? (e.response as Record<string, unknown>)
      : {};
  for (const candidate of [e.statusCode, e.status, response.status]) {
    if (typeof candidate === "number") return candidate;
  }
  return undefined;
}
