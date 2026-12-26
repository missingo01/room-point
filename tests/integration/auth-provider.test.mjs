import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createAuthProvider } from "../../src/features/auth/provider.ts";
import { createStaticSessionOptions, staticSessionPolicy } from "../../src/features/auth/session.ts";

const gateway = process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
const mailbox = process.env.ROOM_POINT_AUTH_TEST_MAIL;
for (const url of [gateway, mailbox]) {
  assert.match(url || "", /^http:\/\/127\.0\.0\.1:\d+$/, "Start the disposable Auth harness first.");
}
const publicKey = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY;
const serviceKey = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
assert.ok(publicKey && serviceKey, "The disposable test credentials are required.");

const stores = new WeakMap();
function client(tab = new Map()) {
  const store = createStaticSessionOptions({
    appUrl: "http://localhost:3001", supabaseUrl: gateway, enabled: true,
    tabStorage: () => ({
      getItem: (key) => tab.get(key) || null,
      setItem: (key, value) => tab.set(key, value),
      removeItem: (key) => tab.delete(key),
    }),
  });
  const sdk = createClient(gateway, publicKey, { auth: store.auth });
  stores.set(sdk, store);
  return sdk;
}

async function emailCallback(email, purpose) {
  for (let attempt = 0; attempt < 35; attempt++) {
    const inboxResponse = await fetch(mailbox + "/api/v1/messages", { signal: AbortSignal.timeout(5000) });
    assert.equal(inboxResponse.status, 200);
    const inbox = await inboxResponse.json();
    for (const message of inbox.messages || []) {
      if (!message.To?.some((recipient) => recipient.Address === email)) continue;
      const response = await fetch(mailbox + "/api/v1/message/" + message.ID);
      const content = await response.json();
      const links = (content.HTML || content.Text || "").match(/https?:[^\s"<>]+/g) || [];
      for (const raw of links) {
        const url = new URL(raw.replaceAll("&amp;", "&"));
        if (url.origin !== gateway || url.pathname !== "/auth/v1/verify" || url.searchParams.get("type") !== purpose) continue;
        const verification = await fetch(url, { redirect: "manual" });
        assert.ok([302, 303].includes(verification.status), "Provider email verification should redirect.");
        const redirect = verification.headers.get("location");
        assert.ok(redirect, "Provider should return an application callback.");
        return redirect;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Expected synthetic confirmation or recovery email did not arrive.");
}

test("Supabase Auth lifecycle on a disposable project", { timeout: 90000 }, async (t) => {
  const tab = new Map();
  let sdk = client(tab);
  const makeProvider = () => createAuthProvider(sdk, {
    appUrl: "http://localhost:3001", enabled: true, sessionStore: stores.get(sdk),
  });
  let provider = makeProvider();
  const admin = createClient(gateway, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = "stage21-" + crypto.randomUUID() + "@example.test";
  const password = "Synthetic-" + crypto.randomUUID() + "-9a!";
  const replacement = "Changed-" + crypto.randomUUID() + "-7b!";
  let userId;
  let refreshedToken;
  const events = [];
  let unsubscribe = provider.onSessionChange((event) => events.push(event));
  async function nextDocument() {
    unsubscribe();
    provider.dispose();
    await sdk.auth.dispose();
    sdk = client(tab);
    provider = makeProvider();
    unsubscribe = provider.onSessionChange((event) => events.push(event));
  }
  try {
    await t.test("registration requires confirmation and cannot log in before email verification", async () => {
      const result = await provider.signUp({ email, password, displayName: "Synthetic Auth Student", accountType: "student" });
      assert.equal(result.confirmationRequired, true);
      assert.equal(await provider.getSession(), null);
      await assert.rejects(provider.signIn(email, password), { code: "EMAIL_NOT_CONFIRMED" });
    });

    await t.test("confirmation email exchanges the PKCE callback exactly once", async () => {
      const callback = await emailCallback(email, "signup");
      await nextDocument();
      const staticCallback = new URL(callback);
      staticCallback.pathname += "/";
      const result = await provider.completeCallback(staticCallback.href);
      userId = result.user.id;
      assert.equal(result.user.email, email);
      assert.equal(result.returnTo, "/listings");
      assert.ok(result.user.email_confirmed_at);
      assert.ok((await provider.getSession())?.user.id === userId);
      await assert.rejects(provider.completeCallback(callback), { code: "INVALID_CALLBACK" });
    });

    await t.test("login validates credentials and refresh returns a new token", async () => {
      await assert.rejects(provider.signIn(email, password + "wrong"), { code: "INVALID_CREDENTIALS" });
      const session = await provider.signIn(email, password);
      assert.equal(session?.user.id, userId);
      assert.equal(session?.expires_in, staticSessionPolicy.accessTokenLifetimeSeconds);
      const renewed = await provider.refreshSession();
      assert.equal(renewed?.user.id, userId);
      assert.ok(renewed?.refresh_token !== session?.refresh_token);
      refreshedToken = renewed?.refresh_token;
      assert.ok(events.includes("SIGNED_IN") && events.includes("TOKEN_REFRESHED"));
    });

    await t.test("the SDK automatically rotates a session approaching expiry", async () => {
      const current = await provider.getSession();
      const store = stores.get(sdk);
      // Advance only the SDK's scheduling metadata. The actual provider-issued
      // access and refresh tokens remain untouched and are renewed by Auth.
      store.auth.storage.setItem(store.auth.storageKey, JSON.stringify({
        ...current, expires_at: Math.floor(Date.now() / 1000) + 30,
      }));
      let subscription;
      let timer;
      const refresh = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error("SDK did not proactively refresh")), 5000);
        subscription = sdk.auth.onAuthStateChange((event, session) => {
          if (event === "TOKEN_REFRESHED") resolve(session);
        }).data.subscription;
      });
      try {
        await sdk.auth.startAutoRefresh();
        const renewed = await refresh;
        assert.equal(renewed.user.id, userId);
        assert.notEqual(renewed.refresh_token, current.refresh_token);
        assert.equal(renewed.expires_in, staticSessionPolicy.accessTokenLifetimeSeconds);
      } finally { clearTimeout(timer); subscription.unsubscribe(); }
    });

    await t.test("password changes require recovery and recovery uses the emailed PKCE flow", async () => {
      await assert.rejects(provider.updateRecoveredPassword(replacement), { code: "RECOVERY_REQUIRED" });
      await provider.requestPasswordRecovery(email);
      const callback = await emailCallback(email, "recovery");
      await nextDocument();
      await provider.completeCallback(callback);
      assert.ok(events.includes("PASSWORD_RECOVERY"));
      await provider.updateRecoveredPassword(replacement);
      assert.equal(await provider.getSession(), null);
      await assert.rejects(provider.signIn(email, password), { code: "INVALID_CREDENTIALS" });
      assert.equal((await provider.signIn(email, replacement))?.user.id, userId);
    });

    await t.test("recovery requests give the same neutral response for unknown accounts", async () => {
      const result = await provider.requestPasswordRecovery("missing-" + crypto.randomUUID() + "@example.test");
      assert.deepEqual(result, { message: "If the account is eligible, password recovery instructions will arrive." });
    });

    await t.test("global sign-out clears memory and revokes refresh in independently signed-in tabs", async () => {
      const other = client();
      const otherLogin = await other.auth.signInWithPassword({ email, password: replacement });
      assert.equal(otherLogin.error, null);
      refreshedToken = (await provider.getSession())?.refresh_token;
      const isolated = client();
      try {
        await provider.signOut();
        assert.equal(await provider.getSession(), null);
        assert.equal(tab.size, 0, "Account-link material must be removed on logout.");
        await assert.rejects(provider.refreshSession(), { code: "SESSION_EXPIRED" });
        const { error } = await isolated.auth.refreshSession({ refresh_token: refreshedToken });
        assert.ok(error, "The signed-out refresh token should be rejected.");
        const revoked = await other.auth.refreshSession();
        assert.ok(revoked.error, "Global logout must revoke the second tab's refresh token.");
      } finally { await isolated.auth.dispose(); await other.auth.dispose(); }
      assert.ok(events.includes("SIGNED_OUT"));
    });

    await t.test("a full document reload loses login tokens and Web Storage contains no session", async () => {
      const session = await provider.signIn(email, replacement);
      const disk = JSON.stringify([...tab]);
      assert.equal(disk.includes(session.access_token), false);
      assert.equal(disk.includes(session.refresh_token), false);
      await nextDocument();
      assert.equal(await provider.getSession(), null);
    });

    await t.test("a disabled account cannot sign in or refresh", async () => {
      const session = await provider.signIn(email, replacement);
      assert.ok(session);
      const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: "24h" });
      assert.equal(error, null);
      await assert.rejects(provider.getSession(), { code: "ACCOUNT_DISABLED" });
      await assert.rejects(provider.refreshSession(), (failure) =>
        ["ACCOUNT_DISABLED", "SESSION_EXPIRED"].includes(failure.code));
      await assert.rejects(provider.signIn(email, replacement), { code: "ACCOUNT_DISABLED" });
      assert.equal(await provider.getSession(), null);
    });
  } finally {
    unsubscribe();
    provider.dispose();
    if (userId) await admin.auth.admin.deleteUser(userId);
    await sdk.auth.dispose();
    await admin.auth.dispose();
  }
});
