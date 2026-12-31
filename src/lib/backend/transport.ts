import type { ApiErrorShape } from "../../shared/contracts/api.ts";

const messages: Record<string, string> = {
  SESSION_EXPIRED: "Your session has expired. Sign in again.",
  AUTHENTICATION_REQUIRED: "Sign in to continue.",
  FORBIDDEN: "This account cannot access this record.",
  NOT_FOUND: "This record is unavailable.",
  VERSION_CONFLICT: "This record changed. Reload before retrying. Your unsaved form is preserved.",
  RATE_LIMITED: "Too many requests. Wait before trying again.",
  MAINTENANCE: "Room Point is undergoing maintenance. Try again shortly.",
  INVALID_RESPONSE: "The service returned an unexpected response. Reload to confirm the current state.",
  BACKEND_UNAVAILABLE: "The service is temporarily unavailable. Your changes have not been confirmed.",
  REQUEST_TIMEOUT: "The request timed out. Reload to confirm its result before retrying.",
  VALIDATION_ERROR: "Check the form values and try again.",
};

export class BackendApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;
  constructor(status: number, error: ApiErrorShape, retryAfterSeconds?: number) {
    super(messages[error.code] || (status === 401 ? messages.SESSION_EXPIRED : status === 403 ? messages.FORBIDDEN
      : status === 404 ? messages.NOT_FOUND : status === 409 ? messages.VERSION_CONFLICT
      : status === 429 ? messages.RATE_LIMITED : status >= 500 ? messages.BACKEND_UNAVAILABLE : messages.VALIDATION_ERROR));
    this.name = "BackendApiError";
    this.status = status;
    this.code = error.code;
    this.requestId = error.request_id;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** A definitive authorization/resource denial must remove previously loaded data. */
export function shouldClearPrivateData(error: unknown) {
  return error instanceof BackendApiError && [401,403,404,410].includes(error.status);
}

export type ApiEnvelope<T> = { data: T; meta: Record<string, unknown> };
type Settings = {
  baseUrl: string;
  publishableKey: string;
  accessToken: () => Promise<string | null>;
  configure?: () => void;
  onUnauthorized?: () => void;
  fetcher?: typeof fetch;
  timeoutMs?: number;
};
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

/** Private bearer transport. Writes are never retried automatically. */
export function createApiTransport(settings: Settings) {
  const fetcher = settings.fetcher || fetch;
  return async function request<T>(path: string, init: RequestInit = {}, validate?: (value: unknown) => T): Promise<ApiEnvelope<T>> {
    settings.configure?.();
    const base = new URL(settings.baseUrl);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
    if ((base.protocol !== "https:" && !(local && base.protocol === "http:")) || base.username || base.password || base.search || base.hash
      || !path.startsWith("/v1/") || /[\\\u0000-\u0020]/.test(path) || /%(?:2f|5c|2e)/i.test(path.split("?")[0])) {
      throw new BackendApiError(503, { code: "BACKEND_UNAVAILABLE", message: "" });
    }
    const url = new URL(base.href.replace(/\/$/, "") + path);
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname.replace(/\/$/, "") + "/v1/")) {
      throw new BackendApiError(503, { code: "BACKEND_UNAVAILABLE", message: "" });
    }
    const method = (init.method || "GET").toUpperCase();
    const incomingId = new Headers(init.headers).get("x-request-id");
    const correlation = incomingId && /^[0-9a-f-]{36}$/i.test(incomingId) ? incomingId : crypto.randomUUID();
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    if (init.body) headers.set("Content-Type", "application/json");
    headers.set("apikey", settings.publishableKey);
    headers.set("x-request-id", correlation);
    headers.delete("Authorization");
    const token = await settings.accessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const attempts = method === "GET" ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      init.signal?.throwIfAborted();
      const timeout = AbortSignal.timeout(settings.timeoutMs || 15000);
      const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
      let response: Response;
      let json: unknown;
      try {
        response = await fetcher(url.href, { ...init, method, headers, signal, cache: "no-store", credentials: "omit",
          redirect: "error", referrerPolicy: "no-referrer" });
        json = await response.json();
      } catch {
        init.signal?.throwIfAborted();
        if (attempt + 1 < attempts && !timeout.aborted) continue;
        throw new BackendApiError(503, { code: timeout.aborted ? "REQUEST_TIMEOUT" : "BACKEND_UNAVAILABLE", message: "", request_id: correlation });
      }
      if ([502, 503, 504].includes(response.status) && attempt + 1 < attempts) continue;
      const meta = object(json) && object(json.meta) ? json.meta : {};
      const requestId = typeof meta.request_id === "string" && /^[0-9a-f-]{36}$/i.test(meta.request_id) ? meta.request_id : correlation;
      if (!response.ok || (object(json) && json.error)) {
        if (response.status === 401) settings.onUnauthorized?.();
        const error = object(json) && object(json.error) ? json.error : {};
        const code = typeof error.code === "string" && /^[A-Z][A-Z_]{1,79}$/.test(error.code) ? error.code
          : response.status === 401 ? "SESSION_EXPIRED" : response.status === 429 ? "RATE_LIMITED" : "BACKEND_UNAVAILABLE";
        const retry = Number(response.headers.get("Retry-After"));
        throw new BackendApiError(response.status, { code, message: "", request_id: requestId },
          Number.isFinite(retry) && retry > 0 ? Math.min(86400, retry) : undefined);
      }
      if (!object(json) || !("data" in json) || !object(json.meta)) {
        throw new BackendApiError(502, { code: "INVALID_RESPONSE", message: "", request_id: requestId });
      }
      try { return { data: validate ? validate(json.data) : json.data as T, meta }; }
      catch { throw new BackendApiError(502, { code: "INVALID_RESPONSE", message: "", request_id: requestId }); }
    }
    throw new BackendApiError(503, { code: "BACKEND_UNAVAILABLE", message: "" });
  };
}
