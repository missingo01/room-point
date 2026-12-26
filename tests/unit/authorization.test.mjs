import assert from "node:assert/strict";
import test from "node:test";
import { authorizationContext, bearerCredential, expectedVersion } from "../../supabase/functions/_shared/authorization.ts";
import { authorizationWorkspace } from "../integration/authorization-environment.mjs";

test("bearer parsing distinguishes absent credentials and rejects ambiguous or oversized headers", () => {
  assert.deepEqual(bearerCredential(null), { token: null, malformed: false });
  assert.deepEqual(bearerCredential("Bearer synthetic-token"), { token: "synthetic-token", malformed: false });
  for (const value of ["", "Basic token", "Bearer ", "Bearer one,two", "Bearer one two", "Bearer\ttoken", "Bearer " + "a".repeat(8193)]) {
    assert.equal(bearerCredential(value).malformed, true);
  }
});

test("authorization context is accepted only for the provider-verified UUID and constrained database roles", () => {
  const valid = { id: "verified", account_type: "owner", status: "active", staff_role: null };
  assert.deepEqual(authorizationContext(valid, "verified"), valid);
  for (const patch of [{ id: "forged" }, { account_type: "admin" }, { status: "suspended" },
    { staff_role: "superadmin" }, { staff_role: undefined }, { account_type: { toString: () => "owner" } }]) {
    assert.equal(authorizationContext({ ...valid, ...patch }, "verified"), null);
  }
  for (const value of [null, [], false, "admin"]) assert.equal(authorizationContext(value, "verified"), null);
});

test("concurrency tokens require a positive safe integer and matching strong If-Match/body values", () => {
  assert.equal(expectedVersion('"2"', undefined), 2);
  assert.equal(expectedVersion(null, 2), 2);
  assert.equal(expectedVersion('"2"', 2), 2);
  for (const [header, value] of [[null, undefined], [null, 0], [null, -1], [null, "2"], [null, 1.5],
    [null, Number.MAX_SAFE_INTEGER + 1], ['W/"2"', 2], ['*', undefined], ['"2","3"', 2], ['2', undefined], ['"2"', 3]]) {
    assert.equal(expectedVersion(header, value), null);
  }
});

test("required authorization acceptance cannot silently skip a missing backend workspace", () => {
  for (const value of [undefined, ""]) {
    assert.throws(() => authorizationWorkspace({ ROOM_POINT_AUTHORIZATION_ACCEPTANCE_REQUIRED: "true", ROOM_POINT_AUTH_TEST_WORKSPACE: value }),
      /Full authorization acceptance requires a disposable backend workspace/);
  }
  assert.equal(authorizationWorkspace({}), undefined, "The smaller Auth-only harness may explicitly omit Edge acceptance.");
  assert.equal(authorizationWorkspace({ ROOM_POINT_AUTHORIZATION_ACCEPTANCE_REQUIRED: "true", ROOM_POINT_AUTH_TEST_WORKSPACE: "synthetic-workspace" }), "synthetic-workspace");
});
