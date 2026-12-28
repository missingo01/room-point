import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { authorizationWorkspace } from "./authorization-environment.mjs";

const workspaceValue = authorizationWorkspace();
const gateway = process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
const key = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY;
const service = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const reviewer = "e1300000-0000-4000-8000-000000000099";
const reason = "PRIVATE OWNER CORRECTION 🧪";

test("Stage 5.4 revision safety through actual Auth, RLS, Data API and Edge", {
  skip: !workspaceValue, timeout: 300000,
}, async t => {
  const workspace = resolve(workspaceValue);
  assert.equal(resolve(workspace, ".."), resolve(tmpdir()));
  assert.match(basename(workspace), /^room-point-auth-/);
  assert.match(gateway || "", /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.ok(key && service);
  const config = readFileSync(join(workspace, "supabase/config.toml"), "utf8");
  const project = /^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(config)?.[1];
  assert.ok(project && config.includes("port = " + new URL(gateway).port));
  function sql(statement) {
    const result = spawnSync("docker", ["exec", "-i", "supabase_db_" + project, "psql", "-XqAt", "-U", "postgres",
      "-d", "postgres", "-v", "ON_ERROR_STOP=1"], { input: statement, encoding: "utf8", timeout: 20000 });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  const json = statement => JSON.parse(sql(statement));
  const admin = createClient(gateway, service, options), anonymous = createClient(gateway, key, options);
  const actors = {};
  const helper = readFileSync("supabase/tests/helpers/domain.inc", "utf8")
    + readFileSync("supabase/tests/helpers/moderation.inc", "utf8");
  const inventory = () => json(`select jsonb_build_object('users',(select count(*) from auth.users),
    'profiles',(select count(*) from public.profiles),'reviewer',exists(select 1 from auth.users where id='${reviewer}'),
    'capacity',(select to_jsonb(c) from public.media_capacity c where id),'objects',(select count(*) from storage.objects));`);
  const baseline = inventory();
  function fixture(category = "pg") {
    // Metadata-only proof in an isolated stack; never open uploads or add bytes.
    return json(helper + `select pg_temp.queue_fixture('${actors.owner.id}',
      'revision-${crypto.randomUUID()}',now(),'${category}',true);`);
  }
  function snapshot(f) {
    return json(`select jsonb_build_object('listing',to_jsonb(l),
      'revisions',(select jsonb_agg(to_jsonb(r) order by r.revision_number) from public.listing_revisions r where r.listing_id=l.id),
      'media',(select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.listing_id=l.id),
      'audit',(select jsonb_agg(to_jsonb(a) order by a.id) from public.audit_events a where a.target_id=l.id))
      from public.listings l where l.id='${f.listing_id}';`);
  }
  function command(s, action, revision) {
    const r = s.revisions.find(r => r.id === (revision || s.revisions.find(r => r.status === "pending_review")?.id
      || s.listing.published_revision_id || s.revisions.at(-1).id));
    return { action, expected_state: s.listing.status, revision_id: r.id,
      listing_version: s.listing.version, revision_version: r.version, ...(action === "approve" ? {} : { reason: "  " + reason + "  " }) };
  }
  async function request(f, body) {
    const response = await fetch(gateway + `/functions/v1/api/v1/moderation/listings/${f.listing_id}/decisions`, {
      method: "POST", headers: { apikey: key, Authorization: "Bearer " + actors.staff.token,
        Origin: "http://localhost:3001", "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
    });
    assert.match(response.headers.get("cache-control") || "", /private, no-store/);
    const data = await response.json();
    assert.equal(JSON.stringify(data).includes(reason), false);
    return { status: response.status, data };
  }
  async function decide(f, action, revision) {
    const result = await request(f, command(snapshot(f), action, revision));
    assert.equal(result.status, 200, JSON.stringify(result.data));
    return result.data.data;
  }
  async function ownerAction(f, action, { state = snapshot(f), payload, revision } = {}) {
    const r = state.revisions.find(r => r.id === revision) || state.revisions.at(-1);
    return admin.rpc("transition_listing", { p_actor_id: actors.owner.id, p_listing_id: f.listing_id,
      p_expected_version: state.listing.version, p_action: action,
      p_revision_id: action === "save_revision" && r.status !== "draft" ? null : r.id,
      p_expected_revision_version: r.version, p_snapshot: payload ?? null });
  }
  async function draft(f, title = "Private owner correction") {
    const s = snapshot(f), payload = { ...s.revisions.at(-1).payload, title, monthly_rent: 9900 };
    const saved = await ownerAction(f, "save_revision", { state: s, payload });
    assert.equal(saved.error, null);
    const id = saved.data.revision_id, media = crypto.randomUUID();
    sql(helper + `insert into public.listing_media(id,listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size)
      values('${media}','${f.listing_id}','${id}','${actors.owner.id}','synthetic-revision/${media}','image/jpeg',100);
      select pg_temp.attest_media_fixture('${media}');`);
    return id;
  }
  async function publicRows(f) {
    const result = await anonymous.rpc("browse_listings", { p_slug: snapshot(f).listing.slug, p_limit: 1 });
    assert.equal(result.error, null);
    assert.equal(JSON.stringify(result.data).includes(reason), false);
    return result.data;
  }
  async function publicEdge(f) {
    const response = await fetch(gateway + "/functions/v1/api/v1/listings/" + snapshot(f).listing.slug,
      { headers: { apikey: key }, signal: AbortSignal.timeout(15000) });
    const result = await response.json();
    assert.equal(JSON.stringify(result).includes(reason), false);
    return { status: response.status, result };
  }
  const readRevision = (actor, id) => actors[actor].sdk.from("listing_revisions")
    .select("id,status,payload,review_reason,version").eq("id", id);
  function denySql(statement) {
    return sql(`create function pg_temp.try_revision_edit() returns text language plpgsql as $$
      begin ${statement} raise exception using errcode='P9999',message='UNEXPECTED_SUCCESS';
      exception when others then return sqlstate; end;$$; select pg_temp.try_revision_edit();`);
  }
  try {
    for (const actor of ["owner", "other", "student", "staff"]) {
      const email = `revision-${actor}-${crypto.randomUUID()}@example.test`, password = "Synthetic-" + crypto.randomUUID() + "-9x!";
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true,
        user_metadata: { account_type: ["owner", "other"].includes(actor) ? "owner" : "student" } });
      assert.equal(created.error, null);
      const sdk = createClient(gateway, key, options);
      actors[actor] = { id: created.data.user.id, sdk };
      const session = await sdk.auth.signInWithPassword({ email, password });
      assert.equal(session.error, null);
      actors[actor].token = session.data.session.access_token;
    }
    sql(`select private.grant_staff_membership('${actors.staff.id}','moderator',null,
      'Synthetic revision safety acceptance','TEST-REVISION-SAFETY');`);

    for (const category of ["pg", "shop"]) {
      await t.test(`${category}: pending/rejected edits preserve public content and rejection feedback follows live owner RLS`, async () => {
        const f = fixture(category), original = snapshot(f), visible = await publicRows(f);
        assert.equal(visible[0].monthly_rent, 5000);
        assert.equal((await readRevision("owner", f.revision_id)).data[0].payload.monthly_rent, 8765);
        const pending = await publicEdge(f);
        assert.equal(pending.status, 200);
        assert.equal(JSON.stringify(pending.result).includes("Changed pending candidate"), false);
        await decide(f, "reject");
        assert.deepEqual(await publicRows(f), visible);
        assert.equal(snapshot(f).listing.published_revision_id, original.listing.published_revision_id);
        assert.equal((await readRevision("owner", f.revision_id)).data[0].review_reason, reason);
        assert.equal((await readRevision("staff", f.revision_id)).data[0].review_reason, reason);
        for (const actor of ["other", "student"]) assert.deepEqual((await readRevision(actor, f.revision_id)).data, []);
        assert.equal((await anonymous.from("listing_revisions").select("review_reason").eq("id", f.revision_id)).error?.code, "42501");
        assert.equal((await publicEdge(f)).status, 200);
        sql(`update public.profiles set status='suspended' where id='${actors.owner.id}';`);
        try { assert.deepEqual((await readRevision("owner", f.revision_id)).data, []); }
        finally { sql(`update public.profiles set status='active' where id='${actors.owner.id}';`); }
        assert.equal((await readRevision("owner", f.revision_id)).data[0].review_reason, reason);
        assert.deepEqual(await publicRows(f), visible);
      });

      await t.test(`${category}: approval selects only the candidate and approved history rejects every business edit`, async () => {
        const f = fixture(category), before = snapshot(f), original = before.listing.published_revision_id;
        await decide(f, "approve");
        const after = snapshot(f), visible = await publicRows(f);
        assert.equal(after.listing.published_revision_id, f.revision_id);
        assert.equal(visible[0].monthly_rent, 8765);
        assert.deepEqual(visible[0].approved_photo_ids, [f.media_id]);
        assert.deepEqual(after.revisions.find(r => r.id === original), before.revisions.find(r => r.id === original));
        for (const actor of ["owner", "other", "staff"]) {
          const result = await actors[actor].sdk.from("listing_revisions").update({ payload: { title: "UNREVIEWED" } }).eq("id", f.revision_id);
          assert.equal(result.error?.code, "42501");
        }
        const newProposal = await ownerAction(f, "save_revision", {
          payload: { ...after.revisions.at(-1).payload, title: "UNREVIEWED" } });
        assert.equal(newProposal.error, null);
        const newDraft = newProposal.data.revision_id;
        assert.notEqual(newDraft, f.revision_id);
        for (const id of [original, f.revision_id]) {
          assert.equal(denySql(`update public.listing_revisions set payload=payload||'{"title":"UNREVIEWED"}' where id='${id}';`), "23514");
          assert.equal(denySql(`update public.listing_revisions set status='draft',review_reason='UNREVIEWED' where id='${id}';`), "23514");
        }
        assert.deepEqual(snapshot(f).revisions.filter(r => [original, f.revision_id].includes(r.id)), after.revisions);
        assert.deepEqual(await publicRows(f), visible);
        const named = await admin.rpc("transition_listing", { p_actor_id: actors.owner.id, p_listing_id: f.listing_id,
          p_expected_version: snapshot(f).listing.version, p_action: "save_revision", p_revision_id: f.revision_id,
          p_expected_revision_version: after.revisions.at(-1).version, p_snapshot: after.revisions.at(-1).payload });
        assert.equal(named.error?.code, "55000");
      });

      await t.test(`${category}: hidden submission is denied atomically until staff reopen and a fresh independent review`, async () => {
        const f = fixture(category), old = snapshot(f).listing.published_revision_id;
        await decide(f, "reject"); await decide(f, "hide");
        const revision = await draft(f), before = snapshot(f);
        assert.equal((await ownerAction(f, "submit")).error?.code, "55000");
        assert.deepEqual(snapshot(f), before);
        assert.deepEqual(await publicRows(f), []);
        assert.equal((await publicEdge(f)).status, 404);
        await decide(f, "reopen");
        assert.equal(snapshot(f).listing.status, "paused");
        assert.deepEqual(await publicRows(f), []);
        assert.equal((await request(f, command(snapshot(f), "approve", old))).status, 409);
        assert.equal((await ownerAction(f, "submit", { revision })).error, null);
        assert.deepEqual(await publicRows(f), []);
        await decide(f, "approve", revision);
        assert.equal(snapshot(f).listing.published_revision_id, revision);
        assert.notEqual(revision, old);
        assert.equal((await publicRows(f))[0].monthly_rent, 9900);
      });

      await t.test(`${category}: pause cannot reuse a pre-pause approval proposal or the old public pointer`, async () => {
        const f = fixture(category), old = snapshot(f).listing.published_revision_id;
        const stale = command(snapshot(f), "approve");
        assert.equal((await ownerAction(f, "pause")).error, null);
        assert.deepEqual(await publicRows(f), []);
        assert.equal((await request(f, stale)).status, 409);
        assert.equal((await request(f, command(snapshot(f), "approve"))).status, 409);
        assert.equal(denySql(`update public.listings set status='published' where id='${f.listing_id}';`), "23514");
        await decide(f, "reject");
        const revision = await draft(f);
        assert.equal((await ownerAction(f, "submit")).error, null);
        assert.deepEqual(await publicRows(f), []);
        await decide(f, "approve", revision);
        assert.notEqual(snapshot(f).listing.published_revision_id, old);
        assert.equal((await publicRows(f))[0].monthly_rent, 9900);
      });
    }

    await t.test("two concurrent owner saves accept one version and preserve the published snapshot", async () => {
      const f = fixture(); await decide(f, "reject");
      const s = snapshot(f), visible = await publicRows(f), payload = { ...s.revisions.at(-1).payload, monthly_rent: 9900 };
      const results = await Promise.all([ownerAction(f, "save_revision", { state: s, payload }), ownerAction(f, "save_revision", { state: s, payload })]);
      assert.equal(results.filter(r => !r.error).length, 1);
      assert.equal(results.find(r => r.error).error.code, "40001");
      assert.equal(snapshot(f).revisions.filter(r => r.status === "draft").length, 1);
      assert.deepEqual(await publicRows(f), visible);
    });
    await t.test("owner edit versus submit cannot alter the captured pending snapshot", async () => {
      const f = fixture(); await decide(f, "reject"); await draft(f);
      const s = snapshot(f), visible = await publicRows(f), payload = { ...s.revisions.at(-1).payload, title: "Concurrent private correction" };
      const results = await Promise.all([ownerAction(f, "submit", { state: s }), ownerAction(f, "save_revision", { state: s, payload })]);
      assert.equal(results.filter(r => !r.error).length, 1);
      assert.equal(results.find(r => r.error).error.code, "40001");
      const after = snapshot(f).revisions.at(-1);
      assert.deepEqual(after.payload, results[0].error ? payload : s.revisions.at(-1).payload);
      assert.equal(after.status, results[0].error ? "draft" : "pending_review");
      assert.deepEqual(await publicRows(f), visible);
    });
    await t.test("owner submit versus staff hide has one winner and cannot implicitly reopen a hidden listing", async () => {
      const f = fixture(); await decide(f, "reject"); await draft(f);
      const s = snapshot(f), hide = command(s, "hide");
      const [submitted, hidden] = await Promise.all([ownerAction(f, "submit", { state: s }), request(f, hide)]);
      assert.equal(Number(!submitted.error) + Number(hidden.status === 200), 1);
      if (submitted.error) {
        assert.equal(submitted.error.code, "40001");
        assert.equal(snapshot(f).listing.status, "hidden");
        const before = snapshot(f);
        assert.equal((await ownerAction(f, "submit")).error?.code, "55000");
        assert.deepEqual(snapshot(f), before);
      } else {
        assert.equal(hidden.status, 409);
        assert.equal(snapshot(f).revisions.at(-1).status, "pending_review");
        await decide(f, "hide");
        assert.equal(snapshot(f).revisions.at(-1).status, "rejected");
      }
      assert.deepEqual(await publicRows(f), []);
    });
    await t.test("canonical draft IDs stay immutable before media attachment", async () => {
      const f = fixture(); await decide(f, "reject");
      const s = snapshot(f), saved = await ownerAction(f, "save_revision", { payload: s.revisions.at(-1).payload });
      assert.equal(saved.error, null);
      const before = snapshot(f);
      assert.equal(denySql(`update public.listing_revisions set id=gen_random_uuid() where id='${saved.data.revision_id}';`), "23514");
      assert.deepEqual(snapshot(f), before);
    });
  } finally {
    if (actors.owner) sql(`delete from public.listings where owner_id='${actors.owner.id}';
      delete from public.rate_limit_buckets where bucket_key='moderation-decision:${actors.staff?.id}';`);
    for (const actor of Object.values(actors)) {
      try { assert.equal((await admin.auth.admin.deleteUser(actor.id)).error, null); }
      finally { await actor.sdk.auth.dispose(); }
    }
    if (!baseline.reviewer) sql(`delete from auth.users where id='${reviewer}';`);
    assert.deepEqual(inventory(), baseline);
    await admin.auth.dispose(); await anonymous.auth.dispose();
  }
});
