import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createAuthProvider } from "../../src/features/auth/provider.ts";
import { createStaticSessionOptions, staticSessionPolicy } from "../../src/features/auth/session.ts";

const appUrl = "https://missingo01.github.io/room-point";
const supabaseUrl = "https://staging.example.test";
const verifier = JSON.stringify("a".repeat(56));
function options(tab = new Map(), overrides = {}) {
  return createStaticSessionOptions({
    appUrl, supabaseUrl, enabled: true,
    tabStorage: () => ({
      getItem: (key) => tab.get(key) || null,
      setItem: (key, value) => tab.set(key, value),
      removeItem: (key) => tab.delete(key),
    }),
    ...overrides,
  });
}

test("session tokens are memory-only while PKCE survives a new document in the same tab", () => {
  const tab = new Map();
  const first = options(tab);
  const key = first.auth.storageKey;
  first.auth.storage.setItem(key, '{"access_token":"synthetic-access","refresh_token":"synthetic-refresh"}');
  first.auth.storage.setItem(key + "-flow-abcdefgh1234-code-verifier", verifier);
  const next = options(tab);
  assert.notEqual(next.auth.storageKey, key, "SDK event channels must differ between documents.");
  assert.equal(next.auth.storage.getItem(next.auth.storageKey), null);
  assert.equal(first.auth.storage.getItem(key).includes("synthetic-access"), true);
  assert.equal(next.auth.storage.getItem(next.auth.storageKey + "-flow-abcdefgh1234-code-verifier"), verifier);
  assert.doesNotMatch(JSON.stringify([...tab]), /synthetic-access|synthetic-refresh|access_token|refresh_token/);
  assert.throws(() => first.auth.storage.setItem(key + "-code-verifier", '{"refresh_token":"synthetic-refresh"}'),
    { code: "AUTH_UNAVAILABLE" });
  next.auth.storage.removeItem(next.auth.storageKey + "-flow-abcdefgh1234-code-verifier");
  assert.equal(tab.size, 0);
});

test("PKCE expires after ten minutes without extending its lifetime on reads", () => {
  const tab = new Map();
  let clock = 1000;
  const first = options(tab, { now: () => clock });
  const key = first.auth.storageKey + "-code-verifier";
  first.auth.storage.setItem(key, verifier);
  clock += staticSessionPolicy.pkceLifetimeMs - 1;
  assert.equal(first.auth.storage.getItem(key), verifier);
  clock += 1;
  assert.equal(first.auth.storage.getItem(key), null);
  assert.equal(tab.size, 0, "Expired entries should be removed on access.");
  first.auth.storage.setItem(key, verifier);
  const diskKey = [...tab.keys()][0];
  tab.set(diskKey, '{"-code-verifier":{"value":"malformed","expiresAt":99999999999}}');
  assert.equal(first.auth.storage.getItem(key), null);
  assert.equal(tab.size, 0);
});

test("PKCE and login sessions are isolated by tab, project and Pages application path", () => {
  const tab = new Map();
  const first = options(tab);
  first.auth.storage.setItem(first.auth.storageKey + "-code-verifier", verifier);
  for (const other of [
    options(new Map()), options(tab, { supabaseUrl: "https://production.example.test" }),
    options(tab, { appUrl: "https://missingo01.github.io/another-project" }),
  ]) {
    assert.equal(other.auth.storage.getItem(other.auth.storageKey + "-code-verifier"), null);
    assert.equal(other.auth.storage.getItem(other.auth.storageKey), null);
  }
});

test("blocked browser storage fails account-link writes closed without a persistent-token fallback", () => {
  let calls = 0;
  const store = options(undefined, { tabStorage: () => { calls++; throw new Error("Storage disabled"); } });
  const key = store.auth.storageKey;
  store.auth.storage.setItem(key, "synthetic-memory-session");
  assert.equal(store.auth.storage.getItem(key), "synthetic-memory-session");
  assert.equal(calls, 0);
  assert.throws(() => store.auth.storage.setItem(key + "-code-verifier", verifier), { code: "AUTH_UNAVAILABLE" });
  assert.equal(store.auth.storage.getItem(key + "-code-verifier"), null);
  store.clearSession();
  assert.equal(store.auth.storage.getItem(key), null);
});

test("disabled Auth has no persistence, refresh, callback detection or tab-storage access", () => {
  const store = options(undefined, { enabled: false, tabStorage: () => { throw new Error("Unexpected browser storage"); } });
  assert.equal(store.auth.persistSession, false);
  assert.equal(store.auth.autoRefreshToken, false);
  assert.equal(store.auth.detectSessionInUrl, false);
  assert.equal(store.auth.storage.getItem(store.auth.storageKey + "-code-verifier"), null);
  store.auth.storage.removeItem(store.auth.storageKey + "-code-verifier");
  assert.throws(() => store.auth.storage.setItem(store.auth.storageKey + "-code-verifier", verifier), { code: "AUTH_UNAVAILABLE" });
});

test("the actual SDK rejects blocked PKCE storage before sending a signup request", async () => {
  const store = options(undefined, { tabStorage: () => { throw new Error("Storage disabled"); } });
  let requests = 0;
  const sdk = createClient(supabaseUrl, "synthetic-publishable-key", {
    auth: store.auth,
    global: { fetch: () => { requests++; throw new Error("Unexpected Auth request"); } },
  });
  const provider = createAuthProvider(sdk, { enabled: true, appUrl, sessionStore: store });
  try {
    await assert.rejects(provider.signUp({
      email: "synthetic@example.test", password: "synthetic-password", displayName: "Synthetic Student", accountType: "student",
    }), { code: "AUTH_UNAVAILABLE" });
    assert.equal(requests, 0);
  } finally { provider.dispose(); await sdk.auth.dispose(); }
});

test("failed global logout wipes local credentials, fences late refresh writes and reports unconfirmed revocation", async () => {
  const store = options();
  const key = store.auth.storageKey;
  const scopes = [];
  let offline = true;
  const client = { auth: {
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    getSession: async () => ({ data: { session: null }, error: null }),
    signOut: async ({ scope }) => {
      scopes.push(scope);
      return { error: offline && scope === "global" ? { status: 503 } : null };
    },
    signInWithPassword: async () => {
      store.auth.storage.setItem(key, "new-interactive-session");
      return { data: { session: null }, error: null };
    },
  } };
  const provider = createAuthProvider(client, { enabled: true, appUrl, sessionStore: store });
  store.auth.storage.setItem(key, "synthetic-old-session");
  try {
    await assert.rejects(provider.signOut(), { code: "AUTH_UNAVAILABLE" });
    assert.deepEqual(scopes, ["global", "local"]);
    assert.equal(store.auth.storage.getItem(key), null);
    store.auth.storage.setItem(key, "late-refresh-response");
    assert.equal(store.auth.storage.getItem(key), null);
    offline = false;
    await provider.signIn("synthetic@example.test", "synthetic-password");
    assert.equal(store.auth.storage.getItem(key), "new-interactive-session");
  } finally { provider.dispose(); }
});

test("the actual SDK clears its session and emits logout after the global endpoint fails", async () => {
  const store = options();
  let requests = 0;
  const sdk = createClient(supabaseUrl, "synthetic-publishable-key", {
    auth: store.auth,
    global: { fetch: async () => {
      requests++;
      return new Response(JSON.stringify({ message: "Synthetic service failure" }), {
        status: 503, headers: { "Content-Type": "application/json" },
      });
    } },
  });
  const provider = createAuthProvider(sdk, { enabled: true, appUrl, sessionStore: store });
  const events = [];
  const stop = provider.onSessionChange((event) => events.push(event));
  try {
    await sdk.auth.getSession();
    store.auth.storage.setItem(store.auth.storageKey, JSON.stringify({
      access_token: "synthetic-access", refresh_token: "synthetic-refresh", token_type: "bearer",
      expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600,
      user: { id: "synthetic-student" },
    }));
    await assert.rejects(provider.signOut(), { code: "AUTH_UNAVAILABLE" });
    assert.equal((await sdk.auth.getSession()).data.session, null);
    assert.equal(requests, 1, "The local fallback must not retry the failed remote operation.");
    assert.ok(events.includes("SIGNED_OUT"));
  } finally { stop(); provider.dispose(); await sdk.auth.dispose(); }
});
