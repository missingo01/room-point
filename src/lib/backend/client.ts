import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assertBackendConfiguration, supabasePublishableKey, supabaseUrl } from "./config";
import { realLoginEnabled } from "../../features/auth/provider";
import { createStaticSessionOptions, type StaticSessionStore } from "../../features/auth/session";

let browserClient: SupabaseClient | null = null;
let sessionStore: StaticSessionStore | null = null;

export function getSupabaseBrowserClient() {
  assertBackendConfiguration();
  if (!browserClient) {
    sessionStore = createStaticSessionOptions({
      appUrl: process.env.NEXT_PUBLIC_APP_URL || window.location.origin,
      supabaseUrl,
      enabled: realLoginEnabled,
    });
    browserClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: sessionStore.auth,
    });
  }
  return browserClient;
}

export function getSupabaseSessionStore() {
  getSupabaseBrowserClient();
  return sessionStore!;
}

