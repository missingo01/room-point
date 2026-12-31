import assert from "node:assert/strict";
import test from "node:test";
import { auditQuery, auditCursor, auditItem, correlationId } from "../../supabase/functions/_shared/audit-history.ts";
const row = { id: crypto.randomUUID(), actor_id: crypto.randomUUID(), actor_role: "owner", action: "listing.submit", target_type: "listing",
  target_id: crypto.randomUUID(), revision_id: crypto.randomUUID(), created_at: "2026-12-28T15:00:00.123456+00:00", request_id: crypto.randomUUID(), event_version: 1,
  metadata: { version: 2, actor_role: "owner", reason_present: true } };
test("audit query rejects unbounded, duplicate, malformed and privileged filters", () => {
  assert.equal(auditQuery(new URLSearchParams()).limit, 20);
  assert.equal(auditQuery(new URLSearchParams("limit=50&action=media.deleted")).limit, 50);
  for (const s of ["limit=0", "limit=51", "limit=01", "limit=1.1", "limit=1&limit=2", "limit=", "target_type=profiles", "target_id=" + row.target_id,
    "target_type=listing&target_id=bad", "request_id=bad", "action=listing.submit%27", "actor_id=" + row.actor_id, "reason=private", "cursor=", "cursor=" + "a".repeat(1025)]) {
    assert.throws(() => auditQuery(new URLSearchParams(s)), /INVALID_AUDIT_QUERY/, s);
  }
});
test("audit keyset cursors retain microseconds and bind every filter", () => {
  const p = new URLSearchParams({ target_type: "listing", target_id: row.target_id, request_id: row.request_id, action: row.action });
  const q = auditQuery(p); p.set("cursor", auditCursor(row, q));
  assert.deepEqual(auditQuery(p).before, { id: row.id, created_at: row.created_at });
  for (const key of ["target_type", "target_id", "request_id", "action"]) {
    const changed = new URLSearchParams(p); changed.delete(key);
    assert.throws(() => auditQuery(changed), /INVALID_AUDIT_QUERY/);
  }
  for (const value of [null, {}, { v: 1, id: row.id, created_at: "infinity", target_type: null, target_id: null, request_id: null, action: null }]) {
    assert.throws(() => auditQuery(new URLSearchParams({ cursor: btoa(JSON.stringify(value)) })), /INVALID_AUDIT_QUERY/);
  }
});
test("audit projection removes private text, capabilities, nested and disguised metadata", () => {
  const projected = auditItem({ ...row, reason: "PRIVATE REASON", password: "PRIVATE PASSWORD", metadata: { ...row.metadata,
    access_token: "PRIVATE TOKEN", signed_url: "https://private.test/?token=secret", explanation: "PRIVATE REPORT BODY", message: "PRIVATE ENQUIRY",
    version: { private: "NESTED" }, listing_id: "PRIVATE EMAIL", status: "https://private.test", operator_context: "local:https://private.test/?token=secret" } });
  assert.deepEqual(projected.metadata, { actor_role: "owner", reason_present: true });
  assert.equal(JSON.stringify(projected).includes("PRIVATE"), false);
  assert.equal(JSON.stringify(projected).includes("https"), false);
  assert.equal(Object.hasOwn(projected, "reason"), false);
  for (const bad of [{ actor_role: "root" }, { created_at: "infinity" }, { id: "bad" }, { request_id: null }, { event_version: "1" }, { metadata: [] }]) {
    assert.throws(() => auditItem({ ...row, ...bad }), /INVALID_AUDIT_PROJECTION/);
  }
  assert.equal(auditItem({ ...row, actor_role: "legacy_unknown", request_id: null, event_version: 0 }).event_version, 0);
});
test("ingress correlation accepts UUID only and replaces untrusted header contents", () => {
  assert.equal(correlationId(row.request_id.toUpperCase()), row.request_id);
  for (const value of [null, "", "PRIVATE TOKEN", "https://private.test/?token=secret", "0000\r\nAuthorization: secret"]) {
    assert.match(correlationId(value), /^[0-9a-f-]{36}$/);
  }
});

test("operational audit envelopes remain readable without exposing administrator reasons",()=>{
  for(const target_type of ['platform','profile']){
    const value=auditItem({...row,actor_role:'admin',action:target_type==='platform'?'platform.maintenance_changed':'account.suspended',target_type,metadata:{reason_present:true,reason:'PRIVATE'}});
    assert.equal(value.target_type,target_type);assert.equal(JSON.stringify(value).includes('PRIVATE'),false);
    assert.equal(auditQuery(new URLSearchParams({target_type})).target_type,target_type);
  }
});
