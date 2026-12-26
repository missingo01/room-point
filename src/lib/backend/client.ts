import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assertBackendConfiguration, supabasePublishableKey, supabaseUrl } from "./config";
import { realLoginEnabled } from "../../features/auth/provider";

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient() {
  assertBackendConfiguration();
  if (!browserClient) {
    browserClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: realLoginEnabled,
        autoRefreshToken: realLoginEnabled,
        detectSessionInUrl: false,
        flowType: "pkce",
      },
    });
  }
  return browserClient;
}

