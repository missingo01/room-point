import type { ApiErrorShape, ApiPayload } from "@/shared/contracts/api";
import { isJsonObject } from "@/shared/validation/json";
import { apiBaseUrl, assertBackendConfiguration } from "./config";
import { getSupabaseBrowserClient } from "./client";

export type { ApiErrorShape } from "@/shared/contracts/api";

export class BackendApiError extends Error {
  status: number;
  code: string;
  requestId?: string;

  constructor(status: number, error: ApiErrorShape) {
    super(error.message);
    this.name = "BackendApiError";
    this.status = status;
    this.code = error.code;
    this.requestId = error.request_id;
  }
}

function requestId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `web-${Date.now()}`;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}) {
  assertBackendConfiguration();
  const client = getSupabaseBrowserClient();
  const { data: { session } } = await client.auth.getSession();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Content-Type", "application/json");
  headers.set("apikey", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "");
  headers.set("x-request-id", requestId());
  if (session?.access_token) headers.set("Authorization", `Bearer ${session.access_token}`);
  const response = await fetch(`${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`, {
    ...init, headers, cache: "no-store", credentials: "omit", redirect: "error",
  });
  const json: unknown = await response.json().catch(() => null);
  const payload: ApiPayload<T> = isJsonObject(json) ? json : {};
  if (!response.ok || payload.error) {
    throw new BackendApiError(response.status, payload.error || { code: "BACKEND_ERROR", message: "The backend request failed." });
  }
  return payload.data as T;
}

