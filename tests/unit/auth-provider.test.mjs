import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { authRedirectUrl, createAuthProvider, realLoginEnabled, safeReturnTo } from "../../src/features/auth/provider.ts";

test("live Auth is disabled and the facade makes no network requests", async () => {
  let calls = 0;
  const client = createClient("https://room-point-auth.invalid", "publishable-test", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: () => { calls++; throw new Error("Unexpected hosted Auth request"); } },
  });
  const auth = createAuthProvider(client, { appUrl: "https://missingo01.github.io/room-point", enabled: false });
  try {
    assert.equal(realLoginEnabled, false);
    for (const call of [
      () => auth.signIn("student@example.test", "synthetic-password"),
      () => auth.signUp({ email: "student@example.test", password: "synthetic-password", displayName: "Test Student", accountType: "student" }),
      () => auth.signOut(),
      () => auth.requestPasswordRecovery("student@example.test"),
      () => auth.completeCallback("https://missingo01.github.io/room-point/auth/callback?code=test"),
      () => auth.updateRecoveredPassword("synthetic-password"),
      () => auth.refreshSession(),
    ]) await assert.rejects(call, { code: "AUTH_DISABLED" });
    assert.equal(await auth.getSession(), null);
    let user = "pending";
    const stop = auth.onSessionChange((_event, account) => { user = account; });
    assert.equal(user, null);
    stop();
    assert.equal(calls, 0);
  } finally {
    auth.dispose();
    await client.auth.dispose();
  }
});

test("redirects include the Pages base path and accept only named app areas", () => {
  const app = "https://missingo01.github.io/room-point";
  assert.equal(authRedirectUrl(app, "callback"), app + "/auth/callback");
  assert.equal(authRedirectUrl(app, "recovery"), app + "/reset-password");
  assert.equal(safeReturnTo("/room-point/student/enquiries?view=open", app), "/room-point/student/enquiries?view=open");
  for (const value of ["https://evil.invalid", "//evil.invalid", "/room-point-evil/student", "/room-point/admin",
    "/room-point/../student", "/room-point/student/%2e%2e/admin", "/room-point/student%2f..%2fadmin",
    "/room-point/owner\\evil", "/auth/callback"]) {
    assert.equal(safeReturnTo(value, app), "/room-point/listings");
  }
  assert.throws(() => authRedirectUrl("http://missingo01.github.io/room-point", "callback"));
  assert.throws(() => authRedirectUrl("https://user:password@example.test", "callback"));
});

test("callback validation, session expiry and recovery authorization fail closed", async () => {
  const session = { expires_at: 1, user: { id: "synthetic" } };
  const listeners = { subscription: { unsubscribe() {} } };
  const client = {
    supabaseUrl: "http://127.0.0.1:59999",
    auth: {
      onAuthStateChange() { return { data: listeners }; },
      getSession: async () => ({ data: { session }, error: null }),
      signOut: async () => ({ error: null }),
    },
  };
  const auth = createAuthProvider(client, { appUrl: "http://localhost:3001", enabled: true });
  try {
    await assert.rejects(auth.signUp({
      email: "synthetic@example.test", password: "synthetic-password",
      displayName: "Synthetic Admin", accountType: "admin",
    }), { code: "INVALID_INPUT" });
    await assert.rejects(auth.getSession(), { code: "SESSION_EXPIRED" });
    await assert.rejects(auth.completeCallback("http://evil.invalid/auth/callback?code=x"), { code: "INVALID_CALLBACK" });
    await assert.rejects(auth.completeCallback("not a URL"), { code: "INVALID_CALLBACK" });
    await assert.rejects(auth.completeCallback("http://localhost:3001/auth/callback?code=x&code=y"), { code: "INVALID_CALLBACK" });
  } finally { auth.dispose(); }
});
