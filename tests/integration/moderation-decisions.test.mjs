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
const key = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY;
const service = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
assert.ok(key && service);
const workspaceValue = authorizationWorkspace();
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const reviewer = "e1300000-0000-4000-8000-000000000099";
const reason = "PRIVATE DECISION REASON CANARY";
const resultKeys = ["id", "version", "status", "revision_id", "revision_version", "published_revision_id",
  "report_id", "report_version", "report_status"].sort();

test("Stage 5.2 decisions with actual Auth, Data API and Edge; synthetic disposable metadata only", {
  skip: !workspaceValue, timeout: 300000,
}, async (t) => {
  const workspace = resolve(workspaceValue);
  assert.equal(resolve(workspace, ".."), resolve(tmpdir()));
  assert.match(basename(workspace), /^room-point-auth-/);
  const config = readFileSync(join(workspace, "supabase/config.toml"), "utf8");
  const project = /^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(config)?.[1];
  assert.ok(project && config.includes("port = " + new URL(gateway).port));
  function sql(statement) {
    const r = spawnSync("docker", ["exec", "-i", "supabase_db_" + project, "psql", "-XqAt", "-U", "postgres",
      "-d", "postgres", "-v", "ON_ERROR_STOP=1"], { input: statement, encoding: "utf8", timeout: 20000 });
    assert.equal(r.error, undefined);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  }
  const literal = value => "'" + String(value).replaceAll("'", "''") + "'";
  const json = statement => JSON.parse(sql(statement));
  const admin = createClient(gateway, service, options);
  const anonymous = createClient(gateway, key, options);
  const accounts = {};
  const helper = readFileSync("supabase/tests/helpers/domain.inc", "utf8")
    + readFileSync("supabase/tests/helpers/moderation.inc", "utf8");
  // Earlier integration files can intentionally leave this known fixture user.
  // Compare with the baseline, and only remove it if this file created it.
  const baseline = json(`select jsonb_build_object(
    'users',(select count(*) from auth.users),'profiles',(select count(*) from public.profiles),
    'reviewer',exists(select 1 from auth.users where id='${reviewer}'),
    'gate',(select to_jsonb(c) from public.media_capacity c where id),
    'objects',(select count(*) from storage.objects));`);
  let usedPublishHelper = false;

  function resetRates() {
    const ids = Object.values(accounts).map(a => literal("moderation-decision:" + a.id));
    if (ids.length) sql(`delete from public.rate_limit_buckets where bucket_key in (${ids.join(",")});`);
  }
  t.beforeEach(resetRates);
  function fixture({ published = false, category = "pg" } = {}) {
    if (published) usedPublishHelper = true;
    // These helpers attest synthetic metadata only. No image or Storage bytes
    // are created, fetched, uploaded or presented as image-processing evidence.
    const f = json(helper + `select pg_temp.queue_fixture('${accounts.owner.id}',
      'decision-${crypto.randomUUID()}','2026-12-28T02:30:00Z','${category}',${published});`);
    sql(`update public.listings set broad_landmark='PRIVATE LOCATION CANARY',
      rejection_reason='PRIVATE OLD REVIEW CANARY' where id='${f.listing_id}';`);
    return f;
  }
  function state(f, revision = f.revision_id) {
    return json(`select jsonb_build_object('id',l.id,'status',l.status,'listing_version',l.version,
      'revision_id',r.id,'revision_version',r.version,'revision_status',r.status,
      'published_revision_id',l.published_revision_id) from public.listings l
      join public.listing_revisions r on r.listing_id=l.id where l.id='${f.listing_id}' and r.id='${revision}';`);
  }
  function snapshot(f) {
    return json(`select jsonb_build_object('listing',to_jsonb(l),
      'revisions',(select jsonb_agg(to_jsonb(r) order by r.revision_number) from public.listing_revisions r where r.listing_id=l.id),
      'media',(select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.listing_id=l.id),
      'reports',(select jsonb_agg(to_jsonb(r) order by r.id) from public.listing_reports r where r.listing_id=l.id),
      'audit',(select count(*) from public.audit_events a where a.target_id=l.id or a.target_id in
        (select id from public.listing_reports where listing_id=l.id))) from public.listings l where l.id='${f.listing_id}';`);
  }
  function command(f, action = "approve", extra = {}, revision = f.revision_id) {
    const s = state(f, revision);
    return { action, expected_state: s.status, revision_id: s.revision_id,
      listing_version: s.listing_version, revision_version: s.revision_version,
      ...(action === "approve" ? {} : { reason }), ...extra };
  }
  function rpcArgs(f, body) {
    return { p_listing_id: f.listing_id, p_revision_id: body.revision_id,
      p_expected_listing_version: body.listing_version, p_expected_revision_version: body.revision_version,
      p_expected_state: body.expected_state, p_action: body.action, p_reason: body.reason ?? null,
      p_report_id: body.report_id ?? null, p_expected_report_version: body.report_version ?? null,
      p_report_outcome: body.report_outcome ?? null, p_request_id: crypto.randomUUID() };
  }
  async function request(actor, f, body, { headers: extra = {}, query = "", raw, method = "POST" } = {}) {
    const headers = { apikey: key, Origin: "http://localhost:3001", "Content-Type": "application/json" };
    if (actor) headers.Authorization = "Bearer " + accounts[actor].token;
    Object.assign(headers, extra);
    const response = await fetch(gateway + `/functions/v1/api/v1/moderation/listings/${f.listing_id}/decisions` + query,
      { method, headers, ...(method === "GET" ? {} : { body: raw ?? JSON.stringify(body) }), signal: AbortSignal.timeout(20000) });
    assert.deepEqual((response.headers.get("cache-control") || "").split(/,\s*/).sort(), ["no-store", "private"]);
    const payload = await response.json();
    assert.equal(JSON.stringify(payload).includes("PRIVATE"), false, "Private review, report and contact canaries must not escape");
    return { status: response.status, headers: response.headers, payload };
  }
  function safeResult(data, f, revision = f.revision_id, report = null) {
    assert.deepEqual(Object.keys(data).sort(), resultKeys);
    const s = state(f, revision);
    assert.deepEqual(data, { id: f.listing_id, version: s.listing_version, status: s.status,
      revision_id: revision, revision_version: s.revision_version, published_revision_id: s.published_revision_id,
      report_id: report?.id ?? null, report_version: report?.version ?? null, report_status: report?.status ?? null });
    assert.ok(Number.isSafeInteger(data.version) && data.version > 0);
    assert.ok(Number.isSafeInteger(data.revision_version) && data.revision_version > 0);
    assert.equal(JSON.stringify(data).includes("PRIVATE"), false);
  }
  async function decide(actor, f, action, extra = {}, revision = f.revision_id) {
    const response = await request(actor, f, command(f, action, extra, revision));
    assert.equal(response.status, 200, JSON.stringify(response.payload));
    safeResult(response.payload.data, f, revision);
    return response.payload.data;
  }
  async function publicRows(f) {
    // Browse through the guarded public Data API RPC. The barrier view's
    // can_access helper deliberately has no direct anonymous EXECUTE grant.
    const slug = sql(`select slug from public.listings where id='${f.listing_id}';`);
    const r = await anonymous.rpc("browse_listings", { p_slug: slug, p_limit: 1 });
    assert.equal(r.error, null);
    assert.equal(JSON.stringify(r.data).includes("PRIVATE"), false);
    return r.data;
  }
  function report(f, reporter = "student") {
    return json(`with r as (insert into public.listing_reports(listing_id,reporter_id,category,explanation)
      values('${f.listing_id}','${accounts[reporter].id}','other_concern','PRIVATE REPORT BODY CANARY')
      returning id,version,status) select to_jsonb(r) from r;`);
  }
  function reportState(r) {
    return json(`select jsonb_build_object('id',id,'version',version,'status',status) from public.listing_reports where id='${r.id}';`);
  }
  function reportCommand(f, r, outcome = "resolved", extra = {}) {
    return command(f, "resolve_report", { report_id: r.id, report_version: r.version, report_outcome: outcome, ...extra });
  }
  function addDraft(f, { legacy = false, older = false } = {}) {
    return sql(`insert into public.listing_revisions(listing_id,submitted_by,payload,status,schema_version,attested_at,created_at)
      select listing_id,submitted_by,payload,'draft',${legacy ? 0 : 1},now(),${older ? "now()-interval '1 year'" : "now()"}
      from public.listing_revisions where id='${f.revision_id}' returning id;`);
  }

  try {
    for (const actor of ["owner", "student", "forged", "moderator", "admin"]) {
      const email = "decision-" + actor + "-" + crypto.randomUUID() + "@example.test";
      const password = "Synthetic-" + crypto.randomUUID() + "-8x!";
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true,
        user_metadata: { account_type: actor === "owner" ? "owner" : "student", full_name: "PRIVATE CONTACT CANARY",
          staff_role: "admin", role: "service_role", is_staff: true, app_metadata: { staff_role: "admin" } } });
      assert.equal(created.error, null);
      const sdk = createClient(gateway, key, options);
      accounts[actor] = { id: created.data.user.id, sdk };
      const login = await sdk.auth.signInWithPassword({ email, password });
      assert.equal(login.error, null);
      accounts[actor].token = login.data.session.access_token;
    }
    for (const actor of ["moderator", "admin"]) sql(`select private.grant_staff_membership('${accounts[actor].id}',
      '${actor}',null,'Synthetic moderation decisions','TEST-DECISION-EDGE');`);

    await t.test("anonymous, invalid credentials, owners, students and forged metadata cannot decide", async () => {
      const f = fixture(), body = command(f), before = snapshot(f);
      assert.equal((await request(null, f, body)).status, 401);
      assert.equal((await request(null, f, body, { headers: { Authorization: "Bearer not-a-session" } })).status, 401);
      for (const actor of ["owner", "student", "forged"]) {
        const r = await request(actor, f, body, { headers: { "x-actor-id": accounts.admin.id, "x-staff-role": "admin" } });
        assert.equal(r.status, 403);
        assert.equal(r.payload.error.code, "STAFF_REQUIRED");
      }
      assert.deepEqual(snapshot(f), before);
    });

    await t.test("Data API denies anonymous, service and nonstaff callers and has no actor argument", async () => {
      const f = fixture(), args = rpcArgs(f, command(f)), before = snapshot(f);
      for (const sdk of [anonymous, admin, accounts.owner.sdk, accounts.student.sdk, accounts.forged.sdk]) {
        assert.equal((await sdk.rpc("moderation_decision", args)).error?.code, "42501");
      }
      for (const actorKey of ["p_actor_id", "p_actor"]) {
        const r = await accounts.owner.sdk.rpc("moderation_decision", { ...args, [actorKey]: accounts.moderator.id });
        assert.equal(r.error?.code, "PGRST202", "No impersonating overload may exist");
      }
      assert.deepEqual(snapshot(f), before);
    });

    await t.test("unknown actor, state and projection fields and all query parameters are rejected", async () => {
      const f = fixture(), body = command(f), before = snapshot(f);
      for (const [field, value] of Object.entries({ actor_id: accounts.admin.id, p_actor_id: accounts.admin.id,
        owner_id: accounts.owner.id, staff_role: "admin", status: "published", approved: true,
        published_revision_id: f.revision_id, payload: {}, request_id: crypto.randomUUID(), extra: true })) {
        assert.equal((await request("moderator", f, { ...body, [field]: value })).status, 400, field);
      }
      for (const query of ["?actor_id=" + accounts.admin.id, "?action=approve", "?expected_state=pending_review", "?extra=1&extra=2"]) {
        assert.equal((await request("moderator", f, body, { query })).status, 400, query);
      }
      assert.deepEqual(snapshot(f), before);
    });

    await t.test("required fields, positive integer versions, UUIDs, states and actions are strict", async () => {
      const f = fixture(), body = command(f), before = snapshot(f);
      for (const field of ["action", "expected_state", "revision_id", "listing_version", "revision_version"]) {
        const omitted = { ...body }; delete omitted[field];
        assert.equal((await request("moderator", f, omitted)).status, 400, field);
      }
      for (const field of ["listing_version", "revision_version"]) {
        for (const value of [0, -1, 1.5, "1", null, Number.MAX_SAFE_INTEGER + 1]) {
          assert.equal((await request("moderator", f, { ...body, [field]: value })).status, 400, `${field}:${value}`);
        }
      }
      for (const extra of [{ revision_id: "not-uuid" }, { revision_id: null }, { expected_state: "approved" },
        { expected_state: {} }, { action: "publish" }, { action: "APPROVE" }]) {
        assert.equal((await request("moderator", f, { ...body, ...extra })).status, 400);
      }
      assert.deepEqual(snapshot(f), before);
    });

    await t.test("reasons are trimmed and bounded, with report fields restricted to report decisions", async () => {
      const f = fixture(), before = snapshot(f);
      for (const action of ["reject", "hide", "restore", "reopen", "keep_unavailable", "resolve_report"]) {
        const body = command(f, action); delete body.reason;
        assert.equal((await request("moderator", f, body)).status, 400, action);
      }
      for (const value of ["", " \t\n ", "x".repeat(501), null, 9, {}]) {
        assert.equal((await request("moderator", f, command(f, "reject", { reason: value }))).status, 400);
      }
      for (const extra of [{ report_id: crypto.randomUUID() }, { report_version: 1 }, { report_outcome: "resolved" }]) {
        assert.equal((await request("moderator", f, command(f, "approve", extra))).status, 400);
      }
      assert.deepEqual(snapshot(f), before);
      await decide("moderator", f, "reject", { reason: "  " + "x".repeat(500) + "  " });
      assert.equal(sql(`select char_length(review_reason) from public.listing_revisions where id='${f.revision_id}';`), "500");
    });

    await t.test("malformed and non-JSON bodies and bodies over 4096 UTF-8 bytes fail without writes", async () => {
      const f = fixture(), body = command(f), before = snapshot(f);
      for (const raw of ["", "{", "null", "[]", "true", "123", '"decision"', JSON.stringify(body) + " garbage"]) {
        assert.equal((await request("moderator", f, body, { raw })).status, 400);
      }
      for (const type of ["", "text/plain", "application/x-www-form-urlencoded"]) {
        assert.equal((await request("moderator", f, body, { headers: { "Content-Type": type } })).status, 400);
      }
      const exact = JSON.stringify(body).padEnd(4096, " ");
      for (const raw of [exact + " ", JSON.stringify({ ...body, reason: "x".repeat(4096) }),
        JSON.stringify(body) + " ".repeat(4096)]) {
        assert.ok(Buffer.byteLength(raw, "utf8") > 4096);
        assert.equal((await request("moderator", f, body, { raw })).status, 400);
      }
      // A Unicode reason can have fewer than 4096 code units but exceed the byte bound.
      const unicode = JSON.stringify({ ...body, reason: "😀".repeat(500) }).padEnd(3100, " ");
      assert.ok(unicode.length < 4096 && Buffer.byteLength(unicode, "utf8") > 4096);
      assert.equal((await request("moderator", f, body, { raw: unicode })).status, 400);
      assert.deepEqual(snapshot(f), before);
      const accepted = await request("moderator", f, body, { raw: exact });
      assert.equal(accepted.status, 200, JSON.stringify(accepted.payload));
      safeResult(accepted.payload.data, f);
    });

    await t.test("stale listing/state/revision versions and cross-listing or missing revisions conflict", async () => {
      const f = fixture(), other = fixture(), body = command(f), before = snapshot(f);
      for (const extra of [{ listing_version: body.listing_version + 1 }, { revision_version: body.revision_version + 1 },
        { expected_state: "published" }, { revision_id: other.revision_id }, { revision_id: crypto.randomUUID() }]) {
        const r = await request("moderator", f, { ...body, ...extra });
        assert.equal(r.status, 409);
        assert.equal(r.payload.error.code, "VERSION_CONFLICT");
        assert.deepEqual(snapshot(f), before);
      }
      const direct = await accounts.admin.sdk.rpc("moderation_decision", rpcArgs(f, { ...body, expected_state: "hidden" }));
      assert.equal(direct.error?.code, "40001");
      assert.deepEqual(snapshot(f), before);
    });

    await t.test("staff cannot review their own listing through Edge or direct authenticated RPC", async () => {
      const f = fixture(), body = command(f), before = snapshot(f);
      const membership = sql(`select private.grant_staff_membership('${accounts.owner.id}','moderator',null,
        'Synthetic self-review denial','TEST-DECISION-SELF');`);
      try {
        assert.equal((await request("owner", f, body)).status, 403);
        assert.equal((await accounts.owner.sdk.rpc("moderation_decision", rpcArgs(f, body))).error?.code, "42501");
        assert.deepEqual(snapshot(f), before);
      } finally {
        sql(`select private.revoke_staff_membership('${membership}',null,'Synthetic self-review complete','TEST-DECISION-SELF');`);
      }
    });

    await t.test("suspended, provider-banned and revoked staff lose access with the same existing JWT", async () => {
      const f = fixture(), body = command(f), before = snapshot(f);
      const token = accounts.moderator.token;
      async function denied() {
        assert.equal(accounts.moderator.token, token);
        assert.equal((await request("moderator", f, body)).status, 403);
        assert.equal((await accounts.moderator.sdk.rpc("moderation_decision", rpcArgs(f, body))).error?.code, "42501");
        assert.deepEqual(snapshot(f), before);
      }
      sql(`update public.profiles set status='suspended' where id='${accounts.moderator.id}';`);
      try { await denied(); }
      finally { sql(`update public.profiles set status='active' where id='${accounts.moderator.id}';`); }
      sql(`update auth.users set banned_until=now()+interval '1 hour' where id='${accounts.moderator.id}';`);
      try {
        const r = await request("moderator", f, body);
        assert.ok([401, 403].includes(r.status), "Auth can reject a provider-banned bearer before the staff check");
        assert.equal((await accounts.moderator.sdk.rpc("moderation_decision", rpcArgs(f, body))).error?.code, "42501");
      } finally { sql(`update auth.users set banned_until=null where id='${accounts.moderator.id}';`); }
      sql(`select private.revoke_staff_membership((select id from public.staff_memberships
        where user_id='${accounts.moderator.id}' and active),null,'Synthetic live-JWT revocation','TEST-DECISION-REVOKE');`);
      try { await denied(); }
      finally { sql(`select private.grant_staff_membership('${accounts.moderator.id}','moderator',null,
        'Synthetic live-JWT restoration','TEST-DECISION-REVOKE');`); }
      await decide("moderator", f, "approve");
    });

    await t.test("moderators approve initial pending revisions with safe versions and caller-bound audit", async () => {
      const f = fixture(), before = state(f), body = command(f), requestId = crypto.randomUUID();
      assert.deepEqual(await publicRows(f), []);
      const r = await request("moderator", f, body, { headers: { "x-request-id": requestId } });
      assert.equal(r.status, 200, JSON.stringify(r.payload));
      safeResult(r.payload.data, f);
      assert.equal(r.payload.data.status, "published");
      assert.equal(r.payload.data.published_revision_id, f.revision_id);
      assert.ok(r.payload.data.version > before.listing_version && r.payload.data.revision_version > before.revision_version);
      assert.equal((await publicRows(f))[0].monthly_rent, 5000);
      const audit = json(`select jsonb_build_object('actor_id',actor_id,'request_id',request_id) from public.audit_events
        where target_id='${f.listing_id}' and action='listing.approve' order by created_at desc limit 1;`);
      assert.deepEqual(audit, { actor_id: accounts.moderator.id, request_id: requestId });
      assert.equal(r.payload.meta.request_id, requestId);
      assert.equal((await request("admin", f, body)).status, 409);
    });

    await t.test("admins can decide shop candidates directly with an authenticated JWT and safe projection", async () => {
      const f = fixture({ category: "shop" });
      const r = await accounts.admin.sdk.rpc("moderation_decision", rpcArgs(f, command(f)));
      assert.equal(r.error, null);
      safeResult(r.data, f);
      assert.equal(r.data.status, "published");
      assert.equal(state(f).revision_status, "approved");
      assert.equal((await publicRows(f)).length, 1);
    });

    await t.test("initial rejection is private, versioned and stores only the trimmed private reason", async () => {
      const f = fixture(), before = state(f);
      const r = await decide("moderator", f, "reject", { reason: " \n" + reason + "\t " });
      assert.equal(r.status, "rejected");
      assert.equal(r.published_revision_id, null);
      assert.ok(r.version > before.listing_version && r.revision_version > before.revision_version);
      assert.equal(state(f).revision_status, "rejected");
      assert.equal(sql(`select review_reason from public.listing_revisions where id='${f.revision_id}';`), reason);
      assert.deepEqual(await publicRows(f), []);
    });

    await t.test("pending public edits preserve the approved snapshot and rejection preserves public content", async () => {
      const f = fixture({ published: true }), before = state(f), visible = await publicRows(f);
      assert.equal(visible[0].monthly_rent, 5000);
      assert.equal(visible[0].title, "Submitted queue candidate");
      assert.notEqual(before.published_revision_id, f.revision_id);
      const staleAnchor = command(f, "reject", {}, before.published_revision_id);
      assert.equal((await request("moderator", f, staleAnchor)).status, 409);
      const r = await decide("moderator", f, "reject");
      assert.equal(r.status, "published");
      assert.equal(r.published_revision_id, before.published_revision_id);
      assert.equal(state(f).revision_status, "rejected");
      assert.deepEqual(await publicRows(f), visible);
    });

    await t.test("approving a public pending edit switches only to the reviewed candidate snapshot", async () => {
      const f = fixture({ published: true }), before = state(f);
      assert.equal((await publicRows(f))[0].monthly_rent, 5000);
      const r = await decide("admin", f, "approve");
      assert.notEqual(r.published_revision_id, before.published_revision_id);
      assert.equal(r.published_revision_id, f.revision_id);
      const rows = await publicRows(f);
      assert.equal(rows[0].monthly_rent, 8765);
      assert.equal(rows[0].title, "Changed pending candidate");
      assert.equal(rows[0].locality_name, "Modipuram");
      assert.deepEqual(rows[0].approved_photo_ids, [f.media_id]);
    });

    await t.test("publication requires complete photo provenance and failed approval rolls back atomically", async () => {
      for (const change of ["delete from public.media_variants where variant='thumbnail' and media_id=",
        "update public.listing_media set moderation_state='rejected' where id="]) {
        const f = fixture();
        sql(change + `'${f.media_id}';`);
        const before = snapshot(f), r = await request("moderator", f, command(f));
        assert.equal(r.status, 422, JSON.stringify(r.payload));
        assert.equal(r.payload.error.code, "INVALID_APPROVAL");
        assert.deepEqual(snapshot(f), before);
        assert.deepEqual(await publicRows(f), []);
      }
    });

    await t.test("two independent staff making concurrent decisions yield exactly one success and one conflict", async () => {
      const f = fixture(), body = command(f), before = state(f);
      const responses = await Promise.all([request("moderator", f, body),
        request("admin", f, { ...body, action: "reject", reason })]);
      assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
      const winner = responses.find(r => r.status === 200);
      safeResult(winner.payload.data, f);
      const s = state(f);
      assert.ok(s.listing_version > before.listing_version && s.revision_version > before.revision_version);
      assert.ok(["approved", "rejected"].includes(s.revision_status));
      assert.equal(sql(`select count(*) from public.audit_events where target_id='${f.listing_id}'
        and action in ('listing.approve','listing.reject');`), "1");
      assert.equal((await publicRows(f)).length, s.revision_status === "approved" ? 1 : 0);
    });

    await t.test("hide rejects pending edits and reopen needs a fresh owner submission and independent review", async () => {
      const f = fixture({ published: true }), original = state(f), oldApproval = command(f);
      const hidden = await decide("moderator", f, "hide");
      assert.equal(hidden.status, "hidden");
      assert.equal(state(f).revision_status, "rejected");
      assert.equal(hidden.published_revision_id, original.published_revision_id);
      assert.deepEqual(await publicRows(f), []);
      assert.equal((await request("admin", f, oldApproval)).status, 409);
      await decide("admin", f, "reopen", {}, original.published_revision_id);
      assert.deepEqual(await publicRows(f), []);
      assert.equal(state(f).status, "paused");
      assert.equal((await request("moderator", f, command(f, "approve", {}, original.published_revision_id))).status, 409);
      const payload = json(`select payload from public.listing_revisions where id='${f.revision_id}';`);
      const saved = await admin.rpc("transition_listing", { p_actor_id: accounts.owner.id, p_listing_id: f.listing_id,
        p_expected_version: state(f).listing_version, p_action: "save_revision", p_snapshot: payload });
      assert.equal(saved.error, null);
      const revision = saved.data.revision_id, media = crypto.randomUUID();
      sql(helper + `insert into public.listing_media(id,listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size)
        values('${media}','${f.listing_id}','${revision}','${accounts.owner.id}','synthetic-decision/${media}.jpg','image/jpeg',100);
        select pg_temp.attest_media_fixture('${media}');`);
      const s = state(f, revision);
      const submitted = await admin.rpc("transition_listing", { p_actor_id: accounts.owner.id, p_listing_id: f.listing_id,
        p_expected_version: s.listing_version, p_revision_id: revision, p_expected_revision_version: s.revision_version, p_action: "submit" });
      assert.equal(submitted.error, null);
      assert.deepEqual(await publicRows(f), []);
      assert.equal(state(f, revision).status, "pending_review");
      const approved = await decide("moderator", f, "approve", {}, revision);
      assert.equal(approved.status, "published");
      assert.equal(approved.published_revision_id, revision);
      assert.notEqual(revision, original.published_revision_id);
      assert.equal((await publicRows(f))[0].monthly_rent, 8765);
    });

    await t.test("restore and reopen from every allowed state produce paused listings without publication", async () => {
      for (const action of ["restore", "reopen"]) {
        for (const status of ["hidden", "paused", "unavailable", "rejected"]) {
          const f = fixture();
          await decide("moderator", f, "reject");
          sql(`update public.listings set status='${status}' where id='${f.listing_id}';`);
          const r = await decide("admin", f, action);
          assert.equal(r.status, "paused", `${action}:${status}`);
          assert.equal(r.published_revision_id, null);
          assert.equal(state(f).revision_status, "rejected");
          assert.deepEqual(await publicRows(f), []);
        }
      }
    });

    await t.test("reopen and restore cannot bypass an outstanding pending revision", async () => {
      const f = fixture();
      sql(`update public.listings set status='hidden' where id='${f.listing_id}';`);
      const before = snapshot(f);
      for (const action of ["reopen", "restore"]) {
        assert.equal((await request("moderator", f, command(f, action))).status, 409);
        assert.equal((await accounts.admin.sdk.rpc("moderation_decision", rpcArgs(f, command(f, action)))).error?.code, "55000");
      }
      assert.deepEqual(snapshot(f), before);
      assert.deepEqual(await publicRows(f), []);
    });

    await t.test("nonpending anchors prefer the published pointer then the latest schema-1 revision number", async () => {
      for (const published of [true, false]) {
        const f = fixture({ published });
        await decide("moderator", f, "reject");
        const draft = addDraft(f, { older: true });
        addDraft(f, { legacy: true });
        sql(`update public.listings set status='hidden' where id='${f.listing_id}';`);
        const anchor = published ? state(f).published_revision_id : draft;
        const wrong = published ? draft : f.revision_id, before = snapshot(f);
        assert.equal((await request("admin", f, command(f, "restore", {}, wrong))).status, 409);
        assert.deepEqual(snapshot(f), before);
        const r = await decide("admin", f, "restore", {}, anchor);
        assert.equal(r.status, "paused");
        assert.deepEqual(await publicRows(f), []);
      }
    });

    await t.test("keep_unavailable rejects the pending proposal and cannot revive the old public snapshot", async () => {
      const f = fixture({ published: true }), before = state(f), approval = command(f);
      const r = await decide("moderator", f, "keep_unavailable");
      assert.equal(r.status, "unavailable");
      assert.equal(r.published_revision_id, before.published_revision_id);
      assert.equal(state(f).revision_status, "rejected");
      assert.deepEqual(await publicRows(f), []);
      assert.equal((await request("admin", f, approval)).status, 409);
      const restored = await decide("admin", f, "restore", {}, before.published_revision_id);
      assert.equal(restored.status, "paused");
      assert.deepEqual(await publicRows(f), []);
      assert.equal((await request("moderator", f, command(f, "approve", {}, before.published_revision_id))).status, 409);
    });

    await t.test("report resolution requires reason, outcome, report identity and a positive report version", async () => {
      const f = fixture({ published: true }), r = report(f), body = reportCommand(f, r), before = snapshot(f);
      for (const field of ["reason", "report_id", "report_version", "report_outcome"]) {
        const omitted = { ...body }; delete omitted[field];
        assert.equal((await request("moderator", f, omitted)).status, 400, field);
      }
      for (const extra of [{ report_id: "bad" }, { report_version: 0 }, { report_version: "1" },
        { report_version: 1.5 }, { report_outcome: "open" }, { report_outcome: null }, { reason: " \n " }]) {
        assert.equal((await request("moderator", f, { ...body, ...extra })).status, 400);
      }
      assert.deepEqual(snapshot(f), before);
    });

    await t.test("report resolution checks listing ownership, reporter independence and stale report versions", async () => {
      const f = fixture({ published: true }), other = fixture({ published: true });
      const r = report(f), foreign = report(other), self = report(f, "moderator");
      const before = snapshot(f), otherBefore = snapshot(other);
      assert.equal((await request("admin", f, reportCommand(f, foreign))).status, 403);
      assert.equal((await request("moderator", f, reportCommand(f, self))).status, 403);
      assert.equal((await accounts.moderator.sdk.rpc("moderation_decision", rpcArgs(f, reportCommand(f, self)))).error?.code, "42501");
      const stale = reportCommand(f, r, "resolved", { report_version: r.version + 1 });
      assert.equal((await request("admin", f, stale)).status, 409);
      assert.equal((await accounts.admin.sdk.rpc("moderation_decision", rpcArgs(f, stale))).error?.code, "40001");
      const membership = sql(`select private.grant_staff_membership('${accounts.owner.id}','admin',null,
        'Synthetic report owner denial','TEST-DECISION-REPORT');`);
      try {
        assert.equal((await request("owner", f, reportCommand(f, r))).status, 403);
        assert.equal((await accounts.owner.sdk.rpc("moderation_decision", rpcArgs(f, reportCommand(f, r)))).error?.code, "42501");
      } finally {
        sql(`select private.revoke_staff_membership('${membership}',null,'Synthetic report owner complete','TEST-DECISION-REPORT');`);
      }
      assert.deepEqual(snapshot(f), before);
      assert.deepEqual(snapshot(other), otherBefore);
    });

    await t.test("resolved and dismissed outcomes are private and versioned without changing visibility or reviews", async () => {
      for (const outcome of ["resolved", "dismissed"]) {
        const f = fixture({ published: true }), r = report(f), body = reportCommand(f, r, outcome);
        const visible = await publicRows(f), before = snapshot(f);
        const response = await request("admin", f, body);
        assert.equal(response.status, 200, JSON.stringify(response.payload));
        const after = reportState(r);
        assert.equal(after.status, outcome);
        assert.ok(after.version > r.version);
        safeResult(response.payload.data, f, f.revision_id, after);
        const listingAfter = snapshot(f);
        for (const field of ["listing", "revisions", "media"]) assert.deepEqual(listingAfter[field], before[field]);
        assert.deepEqual(await publicRows(f), visible);
        assert.equal(sql(`select resolution_reason from public.listing_reports where id='${r.id}';`), reason);
        assert.equal((await request("moderator", f, body)).status, 409, "Old report version must conflict");
        assert.equal((await request("moderator", f, reportCommand(f, after, outcome))).status, 409, "A closed report cannot be resolved twice");
        assert.deepEqual(snapshot(f), listingAfter);
      }
    });

    await t.test("the thirtieth staff request is allowed and the next is 429 with Retry-After and no write", async () => {
      const f = fixture(), body = command(f, "approve", { listing_version: state(f).listing_version + 1 });
      sql(`do $$begin for i in 1..29 loop perform public.consume_rate_limit(
        'moderation-decision:${accounts.admin.id}',30,60); end loop; end$$;`);
      const before = snapshot(f);
      assert.equal((await request("admin", f, body)).status, 409);
      const limited = await request("admin", f, command(f));
      assert.equal(limited.status, 429);
      assert.equal(limited.payload.error.code, "RATE_LIMITED");
      assert.ok(Number(limited.headers.get("retry-after")) > 0);
      assert.ok(Number(limited.headers.get("retry-after")) <= 60);
      assert.equal(sql(`select request_count from public.rate_limit_buckets where bucket_key='moderation-decision:${accounts.admin.id}';`), "30");
      assert.deepEqual(snapshot(f), before);
      await decide("moderator", f, "approve");
    });

    await t.test("unavailable rate storage fails closed with 503 and the original function is restored", async () => {
      const f = fixture(), before = snapshot(f);
      const original = sql("select pg_get_functiondef('public.consume_rate_limit(text,integer,integer)'::regprocedure);");
      try {
        sql(`create or replace function public.consume_rate_limit(p_bucket_key text,p_limit integer,p_window_seconds integer)
          returns table(allowed boolean,retry_after_seconds integer) language plpgsql security definer set search_path=public
          as $$begin raise exception using errcode='58000',message='SYNTHETIC_RATE_STORAGE_UNAVAILABLE'; end;$$;`);
        const r = await request("admin", f, command(f));
        assert.equal(r.status, 503);
        assert.equal(r.payload.error.code, "MODERATION_UNAVAILABLE");
        assert.deepEqual(snapshot(f), before);
      } finally { sql(original); }
      assert.equal(sql("select pg_get_functiondef('public.consume_rate_limit(text,integer,integer)'::regprocedure);"), original);
      await decide("admin", f, "approve");
    });

    await t.test("all decision paths leave the media gate and Storage object baseline unchanged", () => {
      const after = json(`select jsonb_build_object('gate',(select to_jsonb(c) from public.media_capacity c where id),
        'objects',(select count(*) from storage.objects));`);
      assert.deepEqual(after.gate, baseline.gate);
      assert.equal(after.objects, baseline.objects);
      assert.equal(sql(`select count(*) from auth.users where id='${reviewer}';`), "1");
    });
  } finally {
    resetRates();
    if (accounts.owner) sql(`delete from public.listing_reports where listing_id in
      (select id from public.listings where owner_id='${accounts.owner.id}');
      delete from public.listings where owner_id='${accounts.owner.id}';`);
    for (const account of Object.values(accounts)) {
      try { assert.equal((await admin.auth.admin.deleteUser(account.id)).error, null); }
      finally { await account.sdk.auth.dispose(); }
    }
    try {
      if (usedPublishHelper && !baseline.reviewer) sql(`delete from auth.users where id='${reviewer}';`);
      const after = json(`select jsonb_build_object('users',(select count(*) from auth.users),
        'profiles',(select count(*) from public.profiles),
        'reviewer',exists(select 1 from auth.users where id='${reviewer}'));`);
      assert.equal(after.users, baseline.users);
      assert.equal(after.profiles, baseline.profiles);
      assert.equal(after.reviewer, baseline.reviewer);
    } finally {
      await anonymous.auth.dispose();
      await admin.auth.dispose();
    }
  }
});
