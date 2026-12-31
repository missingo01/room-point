import { apiBaseUrl, assertBackendConfiguration, supabasePublishableKey } from "./config";
import { getSupabaseBrowserClient } from "./client";
import { createApiTransport } from "./transport";

export type { ApiErrorShape } from "@/shared/contracts/api";

export { BackendApiError, shouldClearPrivateData } from "./transport";

export const apiRequest = createApiTransport({
  baseUrl: apiBaseUrl,
  publishableKey: supabasePublishableKey,
  configure: assertBackendConfiguration,
  accessToken: async () => {
    const { data, error } = await getSupabaseBrowserClient().auth.getSession();
    if (error) throw error;
    return data.session?.access_token || null;
  },
  onUnauthorized: () => { window.dispatchEvent(new Event("room-point:session-expired")); },
});

export async function apiFetch<T>(path: string, init: RequestInit = {}, validate?: (value: unknown) => T) {
  return (await apiRequest<T>(path, init, validate)).data;
}

