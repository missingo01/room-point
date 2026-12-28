import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { authorizationWorkspace } from "./authorization-environment.mjs";

const workspaceValue = authorizationWorkspace();
const gateway = process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
const key = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY, service = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const reviewer = "e1300000-0000-4000-8000-000000000099";
test("Stage 5.5 immutable correlated audit through actual Auth, RLS, Data API and Edge", { skip: !workspaceValue, timeout: 300000 }, async t => {
  const workspace = resolve(workspaceValue);
  assert.equal(resolve(workspace, ".."), resolve(tmpdir()));
  assert.match(basename(workspace), /^room-point-auth-/);
  assert.match(gateway || "", /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.ok(key && service);
  const config = readFileSync(join(workspace, "supabase/config.toml"), "utf8");
  const project = /^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(config)?.[1];
  assert.ok(project && config.includes("port = " + new URL(gateway).port));
  function sql(statement) {
    const r = spawnSync("docker", ["exec", "-i", "supabase_db_" + project, "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"],
      { input: statement, encoding: "utf8", timeout: 20000 });
    assert.equal(r.error, undefined); assert.equal(r.status, 0, r.stderr); return r.stdout.trim();
  }
  const json = s => JSON.parse(sql(s));
  const admin = createClient(gateway, service, options), anonymous = createClient(gateway, key, options), actors = {};
  const helper = readFileSync("supabase/tests/helpers/domain.inc", "utf8") + readFileSync("supabase/tests/helpers/moderation.inc", "utf8");
  const inventory = () => json(`select jsonb_build_object('users',(select count(*) from auth.users),'profiles',(select count(*) from public.profiles),
    'reviewer',exists(select 1 from auth.users where id='${reviewer}'),'gate',(select to_jsonb(c) from public.media_capacity c where id),
    'objects',(select count(*) from storage.objects));`);
  const baseline = inventory();
  const fixture = (category = "pg") => json(helper + `select pg_temp.queue_fixture('${actors.owner.id}','audit-${crypto.randomUUID()}',now(),'${category}',true);`);
  const history = id => json(`select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc,a.id desc),'[]') from public.audit_events a where target_id='${id}';`);
  const resetRate = () => sql(`delete from public.rate_limit_buckets where bucket_key='audit-history:${actors.staff.id}';`);
  async function request(actor, query = "", path = "/moderation/audit-events", init = {}) {
    const response = await fetch(gateway + "/functions/v1/api/v1" + path + query, { method: "GET", ...init,
      headers: { apikey: key, Origin: "http://localhost:3001", ...(actor ? { Authorization: "Bearer " + actors[actor].token } : {}), ...init.headers }, signal: AbortSignal.timeout(20000) });
    if (path.startsWith("/moderation")) assert.deepEqual((response.headers.get("cache-control") || "").split(/,\s*/).sort(), ["no-store", "private"]);
    const payload = await response.json();
    assert.equal(JSON.stringify(payload).includes("PRIVATE"), false);
    assert.equal(JSON.stringify(payload).includes("token=secret"), false);
    return { response, payload, status: response.status };
  }
  let sample;
  try {
    for (const name of ["owner", "student", "staff"]) {
      const email = `audit-${name}-${crypto.randomUUID()}@example.test`, password = "Synthetic-" + crypto.randomUUID() + "-9x!";
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { account_type: name === "owner" ? "owner" : "student" } });
      assert.equal(created.error, null);
      const sdk = createClient(gateway, key, options);
      actors[name] = { id: created.data.user.id, sdk };
      const signed = await sdk.auth.signInWithPassword({ email, password }); assert.equal(signed.error, null);
      actors[name].token = signed.data.session.access_token;
    }
    sql(`select private.grant_staff_membership('${actors.staff.id}','moderator',null,'Synthetic audit acceptance','TEST-AUDIT');`);
    sample = fixture();
    await t.test("anonymous, ordinary account, forged role and service bypass cannot read history", async () => {
      assert.equal((await request(null)).status, 401);
      for (const name of ["owner", "student"]) {
        assert.equal((await request(name)).status, 403);
        const direct = await actors[name].sdk.rpc("audit_history"); assert.equal(direct.error.code, "42501");
        assert.deepEqual((await actors[name].sdk.from("audit_events").select("*")).data, []);
      }
      assert.equal((await anonymous.rpc("audit_history")).error.code, "42501");
      assert.equal((await admin.rpc("audit_history")).error.code, "42501");
      assert.equal((await actors.student.sdk.auth.updateUser({ data: { staff_role: "admin" } })).error, null);
      assert.equal((await request("student")).status, 403);
    });
    await t.test("report submission is atomic, correlated, safe and exactly once on HTTP retry", async () => {
      const correlation = crypto.randomUUID(), idempotency = "audit-" + crypto.randomUUID();
      const init = { method: "POST", headers: { "Content-Type": "application/json", "idempotency-key": idempotency, "x-request-id": correlation },
        body: JSON.stringify({ category: "other_concern", explanation: "PRIVATE REPORT BODY https://private.test/?token=secret" }) };
      const path = `/listings/${sample.listing_id}/reports`;
      const first = await request("student", "", path, init); assert.equal(first.status, 201, JSON.stringify(first.payload));
      assert.equal(first.payload.meta.request_id, correlation);
      const retry = await request("student", "", path, init); assert.equal(retry.status, 201); assert.deepEqual(retry.payload.data, first.payload.data);
      const records = history(sample.listing_id).filter(a => a.action === "listing.reported");
      assert.equal(records.length, 1); assert.equal(records[0].request_id, correlation); assert.equal(records[0].actor_role, "student");
      assert.equal(records[0].metadata.report_id, first.payload.data.id); assert.equal(JSON.stringify(records).includes("PRIVATE"), false);
      const result = await request("staff", "?request_id=" + correlation); assert.equal(result.status, 200); assert.equal(result.payload.data.length, 1);
      assert.equal(result.payload.data[0].id, records[0].id);
    });
    await t.test("listing event taxonomy has complete role/revision/time/correlation envelopes in both domains", async () => {
      for (const category of ["pg", "shop"]) {
        const f = fixture(category), requestId = crypto.randomUUID();
        const before = history(f.listing_id).length;
        const { response, payload } = await request("staff", "", `/moderation/listings/${f.listing_id}/decisions`, {
          method: "POST", headers: { "Content-Type": "application/json", "x-request-id": requestId }, body: JSON.stringify({ action: "reject",
            expected_state: "published", listing_version: Number(sql(`select version from public.listings where id='${f.listing_id}';`)),
            revision_id: f.revision_id, revision_version: Number(sql(`select version from public.listing_revisions where id='${f.revision_id}';`)), reason: "PRIVATE MODERATION REASON" }) });
        assert.equal(response.status, 200, JSON.stringify(payload));
        const records = history(f.listing_id); assert.equal(records.length, before + 1);
        const event = records[0]; assert.equal(event.action, "listing.reject"); assert.equal(event.actor_id, actors.staff.id);
        assert.equal(event.actor_role, "moderator"); assert.equal(event.revision_id, f.revision_id); assert.equal(event.request_id, requestId);
        assert.equal(event.reason, null); assert.equal(event.metadata.reason_present, true); assert.equal(event.event_version, 1);
        assert.ok(Number.isFinite(Date.parse(event.created_at))); assert.equal(JSON.stringify(event).includes("PRIVATE"), false);
      }
    });
    await t.test("both domains audit submit, approval, pause, reopen and hide with complete immutable envelopes", async () => {
      for (const category of ["pg", "shop"]) {
        const source = fixture(category);
        const payload = json(`select payload from public.listing_revisions where id='${source.revision_id}';`);
        const created = await admin.rpc("create_listing_draft", { p_actor_id: actors.owner.id, p_slug: "audit-lifecycle-" + crypto.randomUUID(), p_snapshot: payload });
        assert.equal(created.error, null); const lid = created.data.id;
        const state = rid => json(`select jsonb_build_object('lv',l.version,'rv',r.version,'status',l.status)
          from public.listings l left join public.listing_revisions r on r.id=${rid ? "'" + rid + "'::uuid" : "null::uuid"} where l.id='${lid}';`);
        async function owner(action, rid = null) {
          const s = state(rid);
          const result = await admin.rpc("transition_listing", { p_actor_id: actors.owner.id, p_listing_id: lid, p_expected_version: s.lv,
            p_action: action, p_revision_id: rid, p_expected_revision_version: s.rv, ...(action === "save_revision" ? { p_snapshot: payload } : {}) });
          assert.equal(result.error, null); return result.data;
        }
        async function decide(action, rid) {
          const s = state(rid);
          const r = await request("staff", "", `/moderation/listings/${lid}/decisions`, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action, expected_state: s.status, listing_version: s.lv, revision_id: rid, revision_version: s.rv,
              ...(action === "approve" ? {} : { reason: "PRIVATE DOMAIN REASON" }) }) });
          assert.equal(r.status, 200, JSON.stringify(r.payload));
        }
        function attest(rid) {
          const mid = crypto.randomUUID();
          sql(helper + `insert into public.listing_media(id,listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size)
            values('${mid}','${lid}','${rid}','${actors.owner.id}','synthetic-audit/${mid}','image/jpeg',100);
            select pg_temp.attest_media_fixture('${mid}');`);
        }
        const first = await owner("save_revision"); attest(first.revision_id); await owner("submit", first.revision_id);
        await decide("approve", first.revision_id); await owner("pause"); await decide("reopen", first.revision_id);
        const second = await owner("save_revision"); attest(second.revision_id); await owner("submit", second.revision_id);
        await decide("approve", second.revision_id); await decide("hide", second.revision_id);
        const events = history(lid);
        for (const action of ["listing.created", "listing.save_revision", "listing.submit", "listing.approve", "listing.pause", "listing.reopen", "listing.hide"]) {
          const matching = events.filter(a => a.action === action); assert.ok(matching.length, action);
          for (const a of matching) {
            assert.equal(a.event_version, 1); assert.match(a.request_id, /^[0-9a-f-]{36}$/); assert.ok(Number.isFinite(Date.parse(a.created_at)));
            const staff = ["listing.approve", "listing.reopen", "listing.hide"].includes(action);
            assert.equal(a.actor_id, staff ? actors.staff.id : actors.owner.id); assert.equal(a.actor_role, staff ? "moderator" : "owner");
            if (action !== "listing.created") assert.ok(a.revision_id);
            assert.equal(JSON.stringify(a).includes("PRIVATE"), false);
          }
        }
      }
    });
    await t.test("entity pagination is stable, bounded and filter-bound despite a concurrent append", async () => {
      resetRate(); const f = fixture(), filter = `target_type=listing&target_id=${f.listing_id}`;
      for (const action of ["pause", "unavailable"]) {
        const changed = await admin.rpc("transition_listing", { p_actor_id: actors.owner.id, p_listing_id: f.listing_id,
          p_expected_version: Number(sql(`select version from public.listings where id='${f.listing_id}';`)), p_action: action });
        assert.equal(changed.error, null);
      }
      const expected = history(f.listing_id).map(a => a.id); assert.ok(expected.length > 2);
      const first = await request("staff", "?limit=1&" + filter); assert.equal(first.status, 200); assert.equal(first.payload.data.length, 1);
      assert.equal(first.payload.meta.has_more, true);
      sql(`insert into public.audit_events(action,target_type,target_id) values('listing.concurrent','listing','${f.listing_id}');`);
      const ids = first.payload.data.map(a => a.id); let cursor = first.payload.meta.next_cursor;
      while (cursor) {
        const next = await request("staff", "?limit=1&" + filter + "&cursor=" + encodeURIComponent(cursor));
        assert.equal(next.status, 200); ids.push(...next.payload.data.map(a => a.id)); cursor = next.payload.meta.next_cursor;
        assert.ok(ids.length <= expected.length);
      }
      assert.deepEqual(ids, expected); assert.equal(new Set(ids).size, ids.length);
      assert.equal((await request("staff", "?limit=1&" + filter + "&action=listing.created&cursor=" + encodeURIComponent(first.payload.meta.next_cursor))).status, 400);
      const direct = await actors.staff.sdk.rpc("audit_history", { p_target_type: "listing", p_target_id: f.listing_id });
      assert.equal(direct.error, null); assert.equal(direct.data.length, expected.length + 1);
    });
    await t.test("malformed filters and caller-controlled correlation cannot leak header contents", async () => {
      for (const q of ["limit=0", "limit=51", "limit=1&limit=2", "cursor=bad", "request_id=PRIVATE", "target_id=" + sample.listing_id, "actor_id=" + actors.owner.id]) {
        assert.equal((await request("staff", "?" + q)).status, 400, q);
      }
      const r = await request("staff", "", "/moderation/audit-events", { headers: { "x-request-id": "PRIVATE TOKEN https://private.test/?token=secret" } });
      assert.equal(r.status, 200); assert.match(r.payload.meta.request_id, /^[0-9a-f-]{36}$/);
    });
    await t.test("staff who owns a listing cannot recover its report audit through either read boundary", async () => {
      sql(`select private.grant_staff_membership('${actors.owner.id}','admin',null,'Synthetic conflict acceptance','TEST-AUDIT-OWNER');`);
      const query = `?target_type=listing&target_id=${sample.listing_id}&action=listing.reported`;
      assert.deepEqual((await request("owner", query)).payload.data, []);
      assert.deepEqual((await actors.owner.sdk.from("audit_events").select("id").eq("target_id", sample.listing_id).eq("action", "listing.reported")).data, []);
      assert.equal((await request("staff", query)).payload.data.length, 1);
      const deleted = fixture();
      const submitted = await request("student", "", `/listings/${deleted.listing_id}/reports`, { method: "POST",
        headers: { "Content-Type": "application/json", "idempotency-key": "audit-deleted-" + crypto.randomUUID() },
        body: JSON.stringify({ category: "other_concern", explanation: "PRIVATE DELETED LISTING COMPLAINT" }) });
      assert.equal(submitted.status, 201);
      const retained = history(deleted.listing_id).find(a => a.action === "listing.reported");
      assert.equal(retained.conflict_owner_id, actors.owner.id);
      sql(`delete from public.listing_reports where listing_id='${deleted.listing_id}'; delete from public.listings where id='${deleted.listing_id}';`);
      const filter = `?target_type=listing&target_id=${deleted.listing_id}&action=listing.reported`;
      assert.deepEqual((await request("owner", filter)).payload.data, []);
      assert.deepEqual((await actors.owner.sdk.from("audit_events").select("id").eq("id", retained.id)).data, []);
      const staff = await request("staff", filter); assert.equal(staff.payload.data[0].id, retained.id);
      assert.equal(Object.hasOwn(staff.payload.data[0], "conflict_owner_id"), false);
      assert.deepEqual(history(deleted.listing_id).find(a => a.id === retained.id), retained);
    });
    await t.test("API roles cannot rewrite or remove existing audit records", async () => {
      const id = history(sample.listing_id)[0].id, before = history(sample.listing_id);
      for (const sdk of [admin, actors.staff.sdk, actors.owner.sdk]) {
        assert.equal((await sdk.from("audit_events").update({ metadata: {} }).eq("id", id)).error.code, "42501");
        assert.equal((await sdk.from("audit_events").delete().eq("id", id)).error.code, "42501");
      }
      assert.deepEqual(history(sample.listing_id), before);
    });
    await t.test("rate limit and unavailable audit storage fail closed with uncached replies", async () => {
      resetRate();
      sql(`select * from public.consume_rate_limit('audit-history:${actors.staff.id}',1,60); update public.rate_limit_buckets set request_count=60 where bucket_key='audit-history:${actors.staff.id}';`);
      const limited = await request("staff"); assert.equal(limited.status, 429); assert.ok(Number(limited.response.headers.get("retry-after")) > 0);
      resetRate();
      const definition = sql("select pg_get_functiondef('public.audit_history(integer,text,uuid,text,uuid,timestamptz,uuid)'::regprocedure);");
      assert.ok(definition.includes("if private.active_staff_role"));
      try {
        sql(definition.replace("if private.active_staff_role", "raise exception 'SYNTHETIC_STORAGE_UNAVAILABLE'; if private.active_staff_role"));
        const failed = await request("staff"); assert.equal(failed.status, 503); assert.equal(failed.payload.error.code, "AUDIT_UNAVAILABLE");
      } finally { sql(definition); }
      assert.equal((await request("staff")).status, 200);
    });
    await t.test("existing JWT loses audit access immediately on suspension and membership revocation", async () => {
      sql(`update public.profiles set status='suspended' where id='${actors.staff.id}';`);
      assert.equal((await request("staff")).status, 403);
      assert.equal((await actors.staff.sdk.rpc("audit_history")).error.code, "42501");
      sql(`update public.profiles set status='active' where id='${actors.staff.id}';`);
      assert.equal((await request("staff")).status, 200);
      const oldEvent = json(`select to_jsonb(a) from public.audit_events a where actor_id='${actors.staff.id}' limit 1;`);
      sql(`select private.revoke_staff_membership(id,null,'Synthetic revocation','TEST-AUDIT-REVOKE') from public.staff_memberships where user_id='${actors.staff.id}' and active;`);
      assert.equal((await request("staff")).status, 403); assert.equal((await actors.staff.sdk.rpc("audit_history")).error.code, "42501");
      assert.deepEqual(json(`select to_jsonb(a) from public.audit_events a where id='${oldEvent.id}';`), oldEvent);
    });
  } finally {
    if (actors.owner) sql(`delete from public.listing_reports where listing_id in (select id from public.listings where owner_id='${actors.owner.id}'); delete from public.listings where owner_id='${actors.owner.id}';`);
    if (actors.staff) sql(`delete from public.rate_limit_buckets where bucket_key='audit-history:${actors.staff.id}' or bucket_key='moderation-decision:${actors.staff.id}';`);
    for (const actor of Object.values(actors)) { try { assert.equal((await admin.auth.admin.deleteUser(actor.id)).error, null); } finally { await actor.sdk.auth.dispose(); } }
    if (!baseline.reviewer) sql(`delete from auth.users where id='${reviewer}';`);
    assert.deepEqual(inventory(), baseline);
    await admin.auth.dispose(); await anonymous.auth.dispose();
  }
});
