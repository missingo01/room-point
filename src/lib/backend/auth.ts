import { createAuthProvider, AccountAuthError, realLoginEnabled } from "../../features/auth/provider";
import { getSupabaseBrowserClient, getSupabaseSessionStore } from "./client";
import { invalidatePublicViews } from "../../features/discovery/consistency";

let provider: ReturnType<typeof createAuthProvider> | null = null;

export function getAccountAuth() {
  if (!realLoginEnabled) throw new AccountAuthError("AUTH_DISABLED");
  if (!provider) {
    provider = createAuthProvider(getSupabaseBrowserClient(), {
      enabled: realLoginEnabled,
      appUrl: process.env.NEXT_PUBLIC_APP_URL || "",
      sessionStore: getSupabaseSessionStore(),
      onSessionCleared: invalidatePublicViews,
    });
  }
  return provider;
}
