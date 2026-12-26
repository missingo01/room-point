import type { SupabaseClientOptions } from "@supabase/supabase-js";

export const staticSessionPolicy = {
  accessTokenLifetimeSeconds: 3600,
  pkceLifetimeMs: 10 * 60 * 1000,
} as const;

type TabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Settings = {
  appUrl: string;
  supabaseUrl: string;
  enabled: boolean;
  tabStorage?: () => TabStorage;
  now?: () => number;
};
type LinkRecord = { value: string; expiresAt: number };

class AccountLinkStorageError extends Error {
  readonly code = "AUTH_UNAVAILABLE";
  constructor() {
    super("Account links need temporary browser storage. Allow it and try again.");
    this.name = "AccountLinkStorageError";
  }
}

/** Only PKCE material may cross a document navigation. Tokens stay in this closure. */
export function createStaticSessionOptions(settings: Settings) {
  const app = new URL(settings.appUrl);
  const project = new URL(settings.supabaseUrl);
  const namespace = `room-point:pkce:v1:${project.origin}:${app.pathname.replace(/\/$/, "")}`;
  // The SDK broadcasts full session events when persistSession is true. Give
  // each document its own channel so independent tabs never adopt its tokens.
  const storageKey = `room-point-document-${crypto.randomUUID()}`;
  const memory = new Map<string, string>();
  const now = settings.now || Date.now;
  const tabStorage = settings.tabStorage || (() => window.sessionStorage);
  let acceptSessionWrites = true;

  function suffix(key: string) {
    if (!key.startsWith(storageKey)) return null;
    const tail = key.slice(storageKey.length);
    return /^-(?:code-verifier|flows-code-verifier|flow-[a-zA-Z0-9_-]{8,64}-code-verifier)$/.test(tail) ? tail : null;
  }

  function validLink(tail: string, value: unknown): value is string {
    if (typeof value !== "string") return false;
    try {
      const parsed: unknown = JSON.parse(value);
      if (tail === "-flows-code-verifier") {
        return Array.isArray(parsed) && parsed.length <= 16 &&
          parsed.every((id) => typeof id === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(id));
      }
      return typeof parsed === "string" && /^[a-zA-Z0-9._~-]{43,128}(?:\/recovery)?$/.test(parsed);
    } catch { return false; }
  }

  function saveLinks(records: Record<string, LinkRecord>) {
    try {
      const storage = tabStorage();
      if (Object.keys(records).length) storage.setItem(namespace, JSON.stringify(records));
      else storage.removeItem(namespace);
    } catch { throw new AccountLinkStorageError(); }
  }

  function loadLinks(): Record<string, LinkRecord> {
    try {
      const raw = tabStorage().getItem(namespace);
      if (!raw) return {};
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        saveLinks({});
        return {};
      }
      const records: Record<string, LinkRecord> = {};
      for (const [tail, item] of Object.entries(parsed).slice(0, 18)) {
        if (suffix(storageKey + tail) !== tail || !item || typeof item !== "object") continue;
        const record = item as Partial<LinkRecord>;
        if (validLink(tail, record.value) && typeof record.expiresAt === "number" &&
            record.expiresAt > now() && record.expiresAt <= now() + staticSessionPolicy.pkceLifetimeMs) {
          records[tail] = { value: record.value, expiresAt: record.expiresAt };
        }
      }
      if (JSON.stringify(records) !== raw) saveLinks(records);
      return records;
    } catch {
      try { tabStorage().removeItem(namespace); } catch { /* Storage can be disabled. */ }
      return {};
    }
  }

  const storage = {
    getItem(key: string) {
      const tail = suffix(key);
      if (tail && !settings.enabled) return null;
      return tail ? loadLinks()[tail]?.value || null : memory.get(key) || null;
    },
    setItem(key: string, value: string) {
      const tail = suffix(key);
      if (!tail) {
        if (acceptSessionWrites) memory.set(key, value);
        return;
      }
      if (!settings.enabled || !validLink(tail, value)) throw new AccountLinkStorageError();
      const records = loadLinks();
      records[tail] = { value, expiresAt: now() + staticSessionPolicy.pkceLifetimeMs };
      saveLinks(records);
    },
    removeItem(key: string) {
      const tail = suffix(key);
      if (!tail) { memory.delete(key); return; }
      if (!settings.enabled) return;
      const records = loadLinks();
      delete records[tail];
      try { saveLinks(records); } catch { /* Removal is best effort in privacy modes. */ }
    },
  };

  const auth: NonNullable<SupabaseClientOptions<"public">["auth"]> = {
    // true selects our adapter. It never selects the SDK's localStorage default.
    persistSession: settings.enabled,
    autoRefreshToken: settings.enabled,
    detectSessionInUrl: false,
    flowType: "pkce",
    storageKey,
    storage,
    debug: false,
  };

  return {
    auth,
    clearSession() {
      acceptSessionWrites = false;
      memory.clear();
      try { tabStorage().removeItem(namespace); } catch { /* No persistent token exists. */ }
    },
    resumeSession() { acceptSessionWrites = true; },
  };
}

export type StaticSessionStore = ReturnType<typeof createStaticSessionOptions>;
