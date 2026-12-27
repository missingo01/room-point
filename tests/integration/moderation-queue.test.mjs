import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { authorizationWorkspace } from "./authorization-environment.mjs";

const gateway = process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
assert.match(gateway || "", /^http:\/\/127\.0\.0\.1:\d+$/);
const key = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY, service = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
assert.ok(key && service);
const workspaceValue = authorizationWorkspace();
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

test("Stage 5.1 queue with actual Auth, Data API and Edge; synthetic disposable data only", { skip: !workspaceValue, timeout: 120000 }, async (t) => {
  const workspace = resolve(workspaceValue);
  assert.equal(resolve(workspace, ".."), resolve(tmpdir()));
  assert.match(basename(workspace), /^room-point-auth-/);
  const config = readFileSync(join(workspace, "supabase/config.toml"), "utf8");
  const project = /^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(config)?.[1];
  assert.ok(project && config.includes("port = " + new URL(gateway).port));
  function sql(statement) {
    const r = spawnSync("docker", ["exec", "-i", "supabase_db_" + project, "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"],
      { input: statement, encoding: "utf8", timeout: 20000 });
    assert.equal(r.error, undefined);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  }
  const admin = createClient(gateway, service, options), accounts = {}, fixtures = [];
  const password = "Synthetic-" + crypto.randomUUID() + "-8x!";
  async function request(actor, query = "", authorization) {
    const headers = { apikey: key, Origin: "http://localhost:3001" };
    if (actor) headers.Authorization = "Bearer " + accounts[actor].token;
    if (authorization) headers.Authorization = authorization;
    const response = await fetch(gateway + "/functions/v1/api/v1/moderation/listings" + query, { headers, signal: AbortSignal.timeout(20000) });
    assert.deepEqual(response.headers.get("cache-control").split(/,\s*/).sort(), ["no-store", "private"]);
    return { status: response.status, headers: response.headers, payload: await response.json() };
  }
  try {
    // Earlier media cases deliberately open only this disposable stack's gate.
    // Establish the queue's closed-gate baseline before testing read-only behavior.
    sql("update public.media_capacity set uploads_enabled=false where id;");
    for (const actor of ["owner", "student", "moderator", "admin"]) {
      const email = "queue-" + actor + "-" + crypto.randomUUID() + "@example.test";
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true,
        user_metadata: { account_type: actor === "owner" ? "owner" : "student", full_name: "PRIVATE CONTACT CANARY", staff_role: "admin" } });
      assert.equal(created.error, null);
      const sdk = createClient(gateway, key, options), session = await sdk.auth.signInWithPassword({ email, password });
      assert.equal(session.error, null);
      accounts[actor] = { id: created.data.user.id, sdk, token: session.data.session.access_token };
    }
    for (const role of ["moderator", "admin"]) sql(`select private.grant_staff_membership('${accounts[role].id}','${role}',null,'Synthetic queue test','TEST-QUEUE-EDGE');`);
    const helper = readFileSync("supabase/tests/helpers/domain.inc", "utf8") + readFileSync("supabase/tests/helpers/moderation.inc", "utf8");
    for (const [category, published, time] of [["pg", false, "01:00:00.123456"], ["shop", false, "01:00:00.123456"], ["pg", true, "02:00:00"]]) {
      fixtures.push(JSON.parse(sql(helper + `select pg_temp.queue_fixture('${accounts.owner.id}','queue-edge-${crypto.randomUUID()}',
        '2026-12-27T${time}Z','${category}',${published});`)));
    }
    sql(`update public.listings set broad_landmark='PRIVATE LOCATION CANARY',rejection_reason='PRIVATE REVIEW CANARY' where owner_id='${accounts.owner.id}';`);
    sql(`insert into public.listing_reports(listing_id,reporter_id,category,explanation)
      values('${fixtures[2].listing_id}','${accounts.student.id}','other_concern','PRIVATE REPORT BODY CANARY');`);

    await t.test("anonymous/malformed credentials and forged metadata cannot read the queue", async () => {
      assert.equal((await request(null)).status, 401);
      assert.equal((await request(null, "", "Bearer not-a-session")).status, 401);
      for (const actor of ["owner", "student"]) {
        const r = await request(actor);
        assert.equal(r.status, 403);
        assert.equal(r.payload.error.code, "STAFF_REQUIRED");
      }
    });
    await t.test("moderator/admin receive only the safe pending-candidate contract", async () => {
      for (const actor of ["moderator", "admin"]) {
        const r = await request(actor);
        assert.equal(r.status, 200);
        assert.equal(r.payload.data.length, 3);
        assert.equal(r.payload.meta.limit, 20);
        assert.equal(r.payload.meta.has_more, false);
        assert.equal(r.payload.meta.next_cursor, null);
        assert.equal(JSON.stringify(r.payload).includes("PRIVATE"), false);
        const changed = r.payload.data.find(v => v.listing_status === "published");
        assert.equal(changed.rent, 8765);
        assert.equal(changed.locality, "Modipuram");
        for (const item of r.payload.data) {
          assert.equal(item.owner_label, "Property owner");
          assert.equal(item.is_own_listing, false);
          assert.equal(item.photo_processing.status, "ready");
          assert.ok(item.listing_version > 0 && item.revision_version > 0);
          assert.equal(Object.keys(item).length, 14);
        }
      }
    });
    await t.test("keyset pages retain tied microseconds without duplicates and filters use candidate facts", async () => {
      let query = "?limit=1", seen = [], cursors = [];
      for (let i = 0; i < 3; i++) {
        const r = await request("moderator", query);
        assert.equal(r.status, 200);
        assert.equal(r.payload.data.length, 1);
        seen.push(r.payload.data[0].revision_id);
        assert.equal(r.payload.meta.has_more, i < 2);
        if (i < 2) {
          cursors.push(r.payload.meta.next_cursor);
          query = "?limit=1&cursor=" + r.payload.meta.next_cursor;
        } else assert.equal(r.payload.meta.next_cursor, null);
      }
      assert.equal(new Set(seen).size, 3);
      assert.deepEqual(new Set(seen), new Set(fixtures.map(f => f.revision_id)));
      assert.equal((await request("moderator", "?category=shop")).payload.data.length, 1);
      const locality = await admin.from("localities").select("id").eq("name", "Modipuram").single();
      assert.equal(locality.error, null);
      assert.equal((await request("moderator", "?locality_id=" + locality.data.id)).payload.data.length, 1);
      assert.equal((await request("moderator", "?category=shop&cursor=" + cursors[0])).status, 400);
      for (const q of ["?limit=51", "?limit=2&limit=3", "?status=published", "?reports=true", "?cursor=bad", "?locality_id=not-uuid"]) assert.equal((await request("moderator", q)).status, 400);
    });
    await t.test("Data API cannot bypass staff checks or impersonate an actor", async () => {
      assert.equal((await accounts.owner.sdk.rpc("moderation_queue")).error?.code, "42501");
      assert.equal((await createClient(gateway, key, options).rpc("moderation_queue")).error?.code, "42501");
      assert.equal((await admin.rpc("moderation_queue")).error?.code, "42501");
      const direct = await accounts.moderator.sdk.rpc("moderation_queue");
      assert.equal(direct.error, null);
      assert.equal(direct.data.length, 3);
      assert.equal(JSON.stringify(direct.data).includes("PRIVATE"), false);
    });
    await t.test("rate limiting is enforced and unavailable rate storage fails closed", async () => {
      sql(`do $$begin for i in 1..61 loop perform public.consume_rate_limit('moderation-queue:${accounts.admin.id}',60,60); end loop; end$$;`);
      const limited = await request("admin");
      assert.equal(limited.status, 429);
      assert.ok(Number(limited.headers.get("retry-after")) > 0);
      sql("revoke execute on function public.consume_rate_limit(text,integer,integer) from service_role;");
      try { assert.equal((await request("moderator")).status, 503); }
      finally { sql("grant execute on function public.consume_rate_limit(text,integer,integer) to service_role;"); }
    });
    await t.test("suspension and membership revocation affect the same existing staff JWT", async () => {
      sql(`update public.profiles set status='suspended' where id='${accounts.moderator.id}';`);
      assert.equal((await request("moderator")).status, 403);
      sql(`update public.profiles set status='active' where id='${accounts.moderator.id}';`);
      assert.equal((await request("moderator")).status, 200);
      sql(`select private.revoke_staff_membership((select id from public.staff_memberships where user_id='${accounts.moderator.id}' and active),null,'Synthetic queue test revoke','TEST-QUEUE-EDGE');`);
      assert.equal((await request("moderator")).status, 403);
      assert.equal((await accounts.moderator.sdk.rpc("moderation_queue")).error?.code, "42501");
    });
    await t.test("queue reads leave the upload kill switch closed and public content unchanged", async () => {
      assert.equal(sql("select uploads_enabled from public.media_capacity where id;"), "f");
      const published = await admin.from("public_listings").select("title,monthly_rent").eq("id", fixtures[2].listing_id).single();
      assert.equal(published.error, null);
      assert.equal(published.data.monthly_rent, 5000);
      assert.equal(published.data.title, "Submitted queue candidate");
    });
  } finally {
    if (accounts.owner) sql(`delete from public.listing_reports where listing_id in (select id from public.listings where owner_id='${accounts.owner.id}');
      delete from public.listings where owner_id='${accounts.owner.id}';`);
    for (const account of Object.values(accounts)) {
      assert.equal((await admin.auth.admin.deleteUser(account.id)).error, null);
      await account.sdk.auth.dispose();
    }
    await admin.auth.dispose();
  }
});
