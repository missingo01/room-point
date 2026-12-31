import { browserPublicKey } from "./public-key.ts";
export type BackendMode = "mock" | "staging" | "production" | "invalid";

const configuredMode = process.env.NEXT_PUBLIC_BACKEND_MODE;

// An unset local environment retains the labelled demo. A typo or empty value
// must fail closed instead of silently turning a real build into a demo.
export const backendMode: BackendMode = configuredMode === undefined || configuredMode === "mock" ? "mock"
  : configuredMode === "staging" || configuredMode === "production" ? configuredMode : "invalid";
export const isRealBackend = backendMode !== "mock";
export const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

export function assertBackendConfiguration() {
  if (!isRealBackend) return;
  const safeUrl = (value: string) => {
    try {
      const url = new URL(value);
      return (url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
        && !url.username && !url.password && !url.search && !url.hash;
    } catch { return false; }
  };
  if (backendMode === "invalid" || !safeUrl(apiBaseUrl) || !safeUrl(supabaseUrl)
    || !browserPublicKey(supabasePublishableKey, supabaseUrl)) {
    throw new Error("The selected backend environment is missing its public configuration.");
  }
}

