import type { AuthChangeEvent, Session, SupabaseClient, User } from "@supabase/supabase-js";
import type { StaticSessionStore } from "./session";

// Explicit build-time gate; provider-side signup/upload gates are independent.
export const realLoginEnabled = process.env.NEXT_PUBLIC_ENABLE_REAL_LOGIN === "true"
  && ["staging", "production"].includes(process.env.NEXT_PUBLIC_BACKEND_MODE || "");

type AuthCode = "AUTH_DISABLED" | "INVALID_INPUT" | "INVALID_CALLBACK" | "INVALID_CREDENTIALS" |
  "EMAIL_NOT_CONFIRMED" | "ACCOUNT_DISABLED" | "SESSION_EXPIRED" | "RECOVERY_REQUIRED" |
  "RATE_LIMITED" | "AUTH_UNAVAILABLE";

const messages: Record<AuthCode, string> = {
  AUTH_DISABLED: "Account access opens at launch.",
  INVALID_INPUT: "Check the account details and try again.",
  INVALID_CALLBACK: "This account link is invalid or has expired.",
  INVALID_CREDENTIALS: "The email or password is incorrect.",
  EMAIL_NOT_CONFIRMED: "Confirm your email before signing in.",
  ACCOUNT_DISABLED: "This account is unavailable.",
  SESSION_EXPIRED: "Your session has expired. Sign in again.",
  RECOVERY_REQUIRED: "Open a valid password recovery link first.",
  RATE_LIMITED: "Too many attempts. Try again later.",
  AUTH_UNAVAILABLE: "Account services are temporarily unavailable.",
};

export class AccountAuthError extends Error {
  code: AuthCode;
  constructor(code: AuthCode) {
    super(messages[code]);
    this.name = "AccountAuthError";
    this.code = code;
  }
}

function providerError(error: { code?: string; status?: number; name?: string } | null) {
  if (!error) return;
  if (error.status === 429) throw new AccountAuthError("RATE_LIMITED");
  if (error.code === "email_not_confirmed") throw new AccountAuthError("EMAIL_NOT_CONFIRMED");
  if (error.code === "user_banned") throw new AccountAuthError("ACCOUNT_DISABLED");
  if (error.code === "invalid_credentials") throw new AccountAuthError("INVALID_CREDENTIALS");
  if (error.name === "AuthSessionMissingError" || error.status === 401 ||
      ["refresh_token_not_found", "refresh_token_already_used", "session_not_found"].includes(error.code || "")) {
    throw new AccountAuthError("SESSION_EXPIRED");
  }
  throw new AccountAuthError("AUTH_UNAVAILABLE");
}

function applicationUrl(value: string) {
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
      url.username || url.password || url.search || url.hash) {
    throw new AccountAuthError("INVALID_INPUT");
  }
  url.pathname = url.pathname.replace(/\/$/, "");
  return url;
}

export function authRedirectUrl(appUrl: string, purpose: "callback" | "recovery") {
  const url = applicationUrl(appUrl);
  return url.origin + url.pathname.replace(/\/$/, "") + (purpose === "callback" ? "/auth/callback" : "/reset-password");
}

export function safeReturnTo(value: string | null, appUrl: string, fallback = "/listings") {
  const app = applicationUrl(appUrl);
  const base = app.pathname.replace(/\/$/, "");
  const defaultPath = base + fallback;
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return defaultPath;
  try {
    const target = new URL(value, app.origin);
    const path = target.pathname.startsWith(base + "/") ? target.pathname.slice(base.length) : "";
    if (target.origin !== app.origin || !/^\/(?:listings|shops|owner|student)(?:\/|$)/.test(path)) return defaultPath;
    if (/%(?:2f|5c|2e)/i.test(target.pathname)) return defaultPath;
    return target.pathname + target.search + target.hash;
  } catch {
    return defaultPath;
  }
}

type Settings = { appUrl: string; enabled: boolean; sessionStore?: StaticSessionStore; onSessionCleared?: () => void };
type Registration = { email: string; password: string; displayName: string; accountType: "student" | "owner" };

/**
 * Provider adapter. Current app entry points keep it disabled. Only the
 * disposable test harness constructs an enabled adapter in this release.
 */
export function createAuthProvider(client: SupabaseClient, settings: Settings) {
  const app = applicationUrl(settings.appUrl);
  let recoverySession: string | null = null;
  const recoveryListener = client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") recoverySession = null;
    if (event === "PASSWORD_RECOVERY") recoverySession = session?.user.id || null;
  });

  function enabled() {
    if (!settings.enabled) throw new AccountAuthError("AUTH_DISABLED");
  }

  async function clearSession(scope: "local" | "global" = "local") {
    recoverySession = null;
    // Clear rendered actor-associated data before a possibly slow/failed revoke.
    try { settings.onSessionCleared?.(); } catch { /* Display cleanup cannot block credential cleanup. */ }
    let error: { code?: string; status?: number; name?: string } | null = null;
    try {
      ({ error } = await client.auth.signOut({ scope }));
    } catch {
      error = { code: "unexpected_logout_error" };
    } finally {
      settings.sessionStore?.clearSession();
    }
    // On a network failure the SDK retains its session. After wiping our
    // adapter, a second local sign-out has no token to send and emits SIGNED_OUT.
    // It also fences any refresh that was in flight during the first attempt.
    if (error && settings.sessionStore) await client.auth.signOut({ scope: "local" });
    providerError(error);
  }

  async function checkedSession(session: Session | null) {
    if (!session) return null;
    if (!session.expires_at || session.expires_at <= Date.now() / 1000) {
      await clearSession();
      throw new AccountAuthError("SESSION_EXPIRED");
    }
    const { data, error } = await client.auth.getUser(session.access_token);
    if (error || !data.user) {
      await clearSession();
      providerError(error);
      throw new AccountAuthError("SESSION_EXPIRED");
    }
    const user = data.user;
    if (user.deleted_at || (user.banned_until && Date.parse(user.banned_until) > Date.now())) {
      await clearSession();
      throw new AccountAuthError("ACCOUNT_DISABLED");
    }
    return { ...session, user };
  }

  function credentials(email: string, password: string) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 8 || password.length > 128) {
      throw new AccountAuthError("INVALID_INPUT");
    }
    return { email: email.trim(), password };
  }

  return {
    async signUp(input: Registration) {
      enabled();
      const details = credentials(input.email, input.password);
      if (!["student", "owner"].includes(input.accountType) || input.displayName.trim().length < 2 ||
          input.displayName.trim().length > 80) throw new AccountAuthError("INVALID_INPUT");
      settings.sessionStore?.resumeSession();
      const { data, error } = await client.auth.signUp({
        ...details,
        options: {
          emailRedirectTo: authRedirectUrl(settings.appUrl, "callback"),
          data: { full_name: input.displayName.trim(), role: input.accountType },
        },
      });
      providerError(error);
      return { confirmationRequired: !data.session };
    },
    async signIn(email: string, password: string) {
      enabled();
      const details = credentials(email, password);
      settings.sessionStore?.resumeSession();
      const { data, error } = await client.auth.signInWithPassword(details);
      providerError(error);
      recoverySession = null;
      return checkedSession(data.session);
    },
    async signOut() {
      enabled();
      await clearSession("global");
    },
    async requestPasswordRecovery(email: string) {
      enabled();
      const { error } = await client.auth.resetPasswordForEmail(credentials(email, "validation-only").email, {
        redirectTo: authRedirectUrl(settings.appUrl, "recovery"),
      });
      providerError(error);
      return { message: "If the account is eligible, password recovery instructions will arrive." };
    },
    async completeCallback(value: string) {
      enabled();
      let url: URL;
      try { url = new URL(value); }
      catch { throw new AccountAuthError("INVALID_CALLBACK"); }
      const allowed = [authRedirectUrl(settings.appUrl, "callback"), authRedirectUrl(settings.appUrl, "recovery")];
      if (!allowed.includes(url.origin + url.pathname.replace(/\/$/, "")) || url.hash || url.searchParams.has("error") ||
          url.searchParams.getAll("code").length !== 1 || !url.searchParams.get("code") ||
          url.searchParams.getAll("sb_flow_id").length > 1 ||
          url.searchParams.getAll("returnTo").length > 1) throw new AccountAuthError("INVALID_CALLBACK");
      const flowId = url.searchParams.get("sb_flow_id");
      settings.sessionStore?.resumeSession();
      const { data, error } = await client.auth.exchangeCodeForSession(
        url.searchParams.get("code")!, flowId ? { flowId } : undefined,
      );
      if (error) { await clearSession(); throw new AccountAuthError("INVALID_CALLBACK"); }
      const session = await checkedSession(data.session);
      if (!session) throw new AccountAuthError("INVALID_CALLBACK");
      return { user: session.user, returnTo: safeReturnTo(url.searchParams.get("returnTo"), app.href) };
    },
    async updateRecoveredPassword(password: string) {
      enabled();
      const { data, error } = await client.auth.getSession();
      providerError(error);
      const session = await checkedSession(data.session);
      if (!session || recoverySession !== session.user.id) throw new AccountAuthError("RECOVERY_REQUIRED");
      if (password.length < 8 || password.length > 128) throw new AccountAuthError("INVALID_INPUT");
      const result = await client.auth.updateUser({ password });
      providerError(result.error);
      await clearSession("global");
    },
    async getSession() {
      if (!settings.enabled) return null;
      const { data, error } = await client.auth.getSession();
      providerError(error);
      return checkedSession(data.session);
    },
    async refreshSession() {
      enabled();
      const { data, error } = await client.auth.refreshSession();
      if (error) {
        await clearSession();
        providerError(error);
      }
      return checkedSession(data.session);
    },
    onSessionChange(callback: (event: AuthChangeEvent, user: User | null) => void) {
      if (!settings.enabled) { callback("INITIAL_SESSION", null); return () => {}; }
      const { data } = client.auth.onAuthStateChange((event, session) => callback(event, session?.user || null));
      return () => data.subscription.unsubscribe();
    },
    dispose() {
      recoveryListener.data.subscription.unsubscribe();
    },
  };
}
