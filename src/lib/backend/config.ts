export type BackendMode = "mock" | "staging" | "production";

const configuredMode = process.env.NEXT_PUBLIC_BACKEND_MODE;

export const backendMode: BackendMode = configuredMode === "staging" || configuredMode === "production" ? configuredMode : "mock";
export const isRealBackend = backendMode !== "mock";
export const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

export function assertBackendConfiguration() {
  if (!isRealBackend) return;
  if (!apiBaseUrl || !supabaseUrl || !supabasePublishableKey) {
    throw new Error("The selected backend environment is missing its public configuration.");
  }
}

