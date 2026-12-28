import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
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
const fixtureReviewer = "e1300000-0000-4000-8000-000000000099";

test("Stage 5.3 publication commit, rollback, visibility and evidence serialization", {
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
  const args = ["exec", "-i", "supabase_db_" + project, "psql", "-XqAt", "-U", "postgres",
    "-d", "postgres", "-v", "ON_ERROR_STOP=1"];
  function sql(statement) {
    const result = spawnSync("docker", args, { input: statement, encoding: "utf8", timeout: 15000 });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  const json = statement => JSON.parse(sql(statement));
  const sessions = new Set();
  // A persistent psql connection lets the real HTTP/Data API reader run while
  // approval is uncommitted. Sentinels, backend lock inspection and deadlines
  // avoid tests that infer serialization from arbitrary sleeps.
  function session() {
    const child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"] });
    let output = "", errors = "", pending, ended = false;
    const exit = new Promise(resolveExit => child.on("close", () => {
      ended = true;
      if (pending) { clearTimeout(pending.timer); pending.reject(new Error(errors || "SQL session closed")); pending = undefined; }
      resolveExit();
    }));
    child.on("error", error => {
      if (pending) { clearTimeout(pending.timer); pending.reject(error); pending = undefined; }
    });
    child.stderr.on("data", data => { errors += data.toString(); });
    child.stdout.on("data", data => {
      output += data.toString();
      if (!pending || !output.includes(pending.marker)) return;
      const [answer, rest] = output.split(pending.marker);
      output = rest;
      clearTimeout(pending.timer);
      const { resolve: done } = pending;
      pending = undefined;
      done(answer.trim());
    });
    const connection = {
      send(statement) {
        assert.equal(pending, undefined, "Only one SQL command may be pending on a connection");
        assert.equal(ended, false, errors);
        return new Promise((done, reject) => {
          const marker = "PUBLICATION_" + crypto.randomUUID();
          const timer = setTimeout(() => { child.kill(); reject(new Error("Publication SQL deadline exceeded")); }, 15000);
          pending = { marker, timer, resolve: done, reject };
          child.stdin.write(statement + "\n\\echo " + marker + "\n");
        });
      },
      async close() { child.stdin.end(); await exit; sessions.delete(connection); },
    };
    sessions.add(connection);
    return connection;
  }
  async function blockedBy(pid) {
    const deadline = Date.now() + 7000;
    while (Date.now() < deadline) {
      if (sql(`select exists(select 1 from pg_stat_activity where ${pid}=any(pg_blocking_pids(pid)));`) === "t") return;
      await new Promise(done => setTimeout(done, 25));
    }
    assert.fail("Expected a competing backend to wait on the held publication/evidence lock");
  }
  const admin = createClient(gateway, service, options);
  const anonymous = createClient(gateway, key, options);
  const accounts = {};
  const helpers = readFileSync("supabase/tests/helpers/domain.inc", "utf8")
    + readFileSync("supabase/tests/helpers/moderation.inc", "utf8");
  const baseline = json(`select jsonb_build_object('users',(select count(*) from auth.users),
    'profiles',(select count(*) from public.profiles),'reviewer',exists(select 1 from auth.users where id='${fixtureReviewer}'),
    'capacity',(select to_jsonb(c) from public.media_capacity c where id),'objects',(select count(*) from storage.objects));`);
  function fixture(published = false) {
    // Metadata-only fixtures: this suite never uploads bytes or opens uploads.
    return json(helpers + `select pg_temp.queue_fixture('${accounts.owner.id}',
      'publication-${crypto.randomUUID()}','2026-12-28T04:00:00Z','pg',${published});`);
  }
  function snapshotQuery(f) {
    return `select jsonb_build_object('listing',to_jsonb(l),
      'revisions',(select jsonb_agg(to_jsonb(r) order by r.id) from public.listing_revisions r where r.listing_id=l.id),
      'media',(select jsonb_agg(to_jsonb(m) order by m.id) from public.listing_media m where m.listing_id=l.id),
      'uploads',(select jsonb_agg(to_jsonb(u) order by u.id) from public.media_uploads u where u.listing_id=l.id),
      'variants',(select jsonb_agg(to_jsonb(v) order by v.media_id,v.variant) from public.media_variants v
        join public.listing_media m on m.id=v.media_id where m.listing_id=l.id),
      'audit',(select jsonb_agg(to_jsonb(a) order by a.id) from public.audit_events a where a.target_id=l.id))
      from public.listings l where l.id='${f.listing_id}';`;
  }
  const snapshot = f => json(snapshotQuery(f));
  function body(f) {
    const s = snapshot(f), r = s.revisions.find(r => r.id === f.revision_id);
    return { action: "approve", expected_state: s.listing.status, revision_id: r.id,
      listing_version: s.listing.version, revision_version: r.version };
  }
  async function approve(f, writer, command = body(f)) {
    if (writer === "legacy") {
      const result = await admin.rpc("transition_listing", { p_actor_id: accounts.staff.id,
        p_listing_id: f.listing_id, p_expected_version: command.listing_version, p_action: "approve",
        p_revision_id: f.revision_id, p_expected_revision_version: command.revision_version });
      return { status: result.status, code: result.error?.code, data: result.data };
    }
    const response = await fetch(gateway + `/functions/v1/api/v1/moderation/listings/${f.listing_id}/decisions`, {
      method: "POST", headers: { apikey: key, Authorization: "Bearer " + accounts.staff.token,
        Origin: "http://localhost:3001", "Content-Type": "application/json" },
      body: JSON.stringify(command), signal: AbortSignal.timeout(15000),
    });
    assert.match(response.headers.get("cache-control") || "", /no-store/);
    const result = await response.json();
    return { status: response.status, code: result.error?.code, data: result.data };
  }
  function approvalSql(f, writer) {
    const b = body(f);
    return writer === "jwt"
      ? `set local role authenticated; select set_config('request.jwt.claim.sub','${accounts.staff.id}',true);
         select public.moderation_decision('${f.listing_id}','${f.revision_id}',${b.listing_version},
           ${b.revision_version},'${b.expected_state}','approve'); reset role;`
      : `set local role service_role; select public.transition_listing('${accounts.staff.id}','${f.listing_id}',
           ${b.listing_version},'approve',null,'${f.revision_id}',${b.revision_version}); reset role;`;
  }
  async function publicRows(f) {
    const slug = sql(`select slug from public.listings where id='${f.listing_id}';`);
    const result = await anonymous.rpc("browse_listings", { p_slug: slug, p_limit: 1 });
    assert.equal(result.error, null);
    return result.data;
  }
  function committed(f, before) {
    const after = snapshot(f), r = after.revisions.find(r => r.id === f.revision_id);
    assert.equal(after.listing.published_revision_id, f.revision_id);
    assert.equal(after.listing.status, "published");
    assert.equal(after.listing.version, before.listing.version + 1);
    assert.equal(r.status, "approved");
    assert.equal(r.reviewed_by, accounts.staff.id);
    assert.ok(r.reviewed_at && r.approved_at);
    assert.equal(r.version, before.revisions.find(previous => previous.id === r.id)?.version + 1);
    assert.ok(after.media.filter(m => m.revision_id === r.id).every(m => m.approved && m.moderation_state === "approved"));
    const events = after.audit.filter(a => a.action === "listing.approve");
    assert.equal(events.length, (before.audit || []).filter(a => a.action === "listing.approve").length + 1);
    assert.equal(events.at(-1).actor_id, accounts.staff.id);
    return after;
  }
  const failures = {
    media: ["listing_media", "after update", "new.revision_id", "new.approved and not old.approved"],
    decision: ["listing_revisions", "after update", "new.id", "new.status='approved' and old.status='pending_review'"],
    pointer: ["listings", "after update", "new.published_revision_id", "new.published_revision_id is distinct from old.published_revision_id"],
    audit_before: ["audit_events", "before insert", "(new.metadata->>'revision_id')::uuid", "new.action='listing.approve'"],
    audit_after: ["audit_events", "after insert", "(new.metadata->>'revision_id')::uuid", "new.action='listing.approve'"],
    deferred_validation: ["audit_events", "after insert", "new.target_id", "new.action='listing.approve'"],
  };
  function installFailure(f, checkpoint) {
    const [table, timing, target, condition] = failures[checkpoint];
    // Legacy audit metadata also contains revision_id. Deferred validation
    // deliberately invalidates proof after all writes, so the *real* initially
    // deferred publication constraint (not a synthetic commit error) must fail.
    const operation = checkpoint === "deferred_validation"
      ? `update public.listing_media set deleted_at=now() where id='${f.media_id}';`
      : "raise exception using errcode='P0001',message='SYNTHETIC_PUBLICATION_FAILURE';";
    const id = checkpoint === "deferred_validation" ? f.listing_id : f.revision_id;
    sql(`create function private.test_publication_failure() returns trigger language plpgsql set search_path='' as $$
      begin if ${target}='${id}'::uuid and ${condition} then ${operation} end if; return new; end; $$;
      create trigger zz_test_publication_failure ${timing} on public.${table}
      for each row execute function private.test_publication_failure();`);
    return () => sql(`drop trigger if exists zz_test_publication_failure on public.${table};
      drop function if exists private.test_publication_failure();`);
  }
  const mutations = {
    media: f => `update public.listing_media set deleted_at=now() where id='${f.media_id}';`,
    upload: f => `update public.media_uploads set status='failed',error_code='MEDIA_PROOF_INVALID' where id=(
      select source_upload_id from public.listing_media where id='${f.media_id}');`,
    variant: f => `delete from public.media_variants where media_id='${f.media_id}' and variant='thumbnail';`,
  };
  try {
    for (const actor of ["owner", "staff"]) {
      const email = `publication-${actor}-${crypto.randomUUID()}@example.test`;
      const password = "Synthetic-" + crypto.randomUUID() + "-8x!";
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true,
        user_metadata: { account_type: actor === "owner" ? "owner" : "student", full_name: "Synthetic publication actor" } });
      assert.equal(created.error, null);
      const sdk = createClient(gateway, key, options);
      accounts[actor] = { id: created.data.user.id, sdk };
      const login = await sdk.auth.signInWithPassword({ email, password });
      assert.equal(login.error, null);
      accounts[actor].token = login.data.session.access_token;
    }
    sql(`select private.grant_staff_membership('${accounts.staff.id}','moderator',null,
      'Synthetic transaction acceptance','TEST-PUBLICATION');`);

    for (const writer of ["jwt", "legacy"]) {
      for (const published of [false, true]) {
        for (const checkpoint of Object.keys(failures)) {
          await t.test(`${writer}/${published ? "replacement" : "initial"}: ${checkpoint} failure rolls every publication write back`, async () => {
            const f = fixture(published), before = snapshot(f), visible = await publicRows(f);
            const remove = installFailure(f, checkpoint);
            try {
              const result = await approve(f, writer);
              assert.equal(result.status, writer === "legacy" ? 400 : checkpoint === "deferred_validation" ? 422 : 503);
              if (writer === "legacy") assert.equal(result.code, checkpoint === "deferred_validation" ? "23514" : "P0001");
            } finally { remove(); }
            assert.deepEqual(snapshot(f), before);
            assert.deepEqual(await publicRows(f), visible);
          });
        }
        for (const outcome of ["commit", "rollback"]) {
          await t.test(`${writer}/${published ? "replacement" : "initial"}: readers see no partial ${outcome}`, async () => {
            const f = fixture(published), before = snapshot(f), visible = await publicRows(f), connection = session();
            try {
              await connection.send("begin; " + approvalSql(f, writer));
              const inside = JSON.parse(await connection.send(snapshotQuery(f)));
              assert.equal(inside.listing.published_revision_id, f.revision_id);
              assert.equal(inside.revisions.find(r => r.id === f.revision_id).status, "approved");
              assert.equal(inside.audit.filter(a => a.action === "listing.approve").length, 1);
              assert.deepEqual(snapshot(f), before, "An independent SQL connection must see only committed state");
              assert.deepEqual(await publicRows(f), visible, "Anonymous Data API must keep the old projection until commit");
              await connection.send(outcome + ";");
              if (outcome === "commit") {
                committed(f, before);
                const rows = await publicRows(f);
                assert.equal(rows.length, 1);
                assert.equal(rows[0].title, inside.listing.title);
                assert.equal(rows[0].monthly_rent, inside.listing.monthly_rent);
              } else {
                assert.deepEqual(snapshot(f), before);
                assert.deepEqual(await publicRows(f), visible);
              }
            } finally { await connection.close(); }
          });
        }
      }
      for (const [kind, mutate] of Object.entries(mutations)) {
        await t.test(`${writer}: ${kind} revocation waits until publication commits, then reads fail closed`, async () => {
          const f = fixture(), before = snapshot(f), approval = session(), revoker = session();
          try {
            const pid = Number(await approval.send("select pg_backend_pid();"));
            await approval.send("begin; " + approvalSql(f, writer));
            const revoke = revoker.send("begin; " + mutate(f));
            await blockedBy(pid);
            assert.deepEqual(snapshot(f), before);
            assert.deepEqual(await publicRows(f), []);
            await approval.send("commit;");
            await revoke;
            committed(f, before);
            assert.equal((await publicRows(f)).length, 1, "Uncommitted revocation cannot leak");
            await revoker.send("commit;");
            assert.deepEqual(await publicRows(f), [], "Committed revocation immediately removes invalid proof from public reads");
          } finally { await approval.close(); await revoker.close(); }
        });
        await t.test(`${writer}: ${kind} revocation committed ahead of approval causes complete rollback`, async () => {
          const f = fixture(), revoker = session();
          try {
            const command = body(f);
            const pid = Number(await revoker.send("select pg_backend_pid();"));
            await revoker.send("begin; " + mutate(f));
            const expected = JSON.parse(await revoker.send(snapshotQuery(f)));
            const approval = approve(f, writer, command);
            await blockedBy(pid);
            await revoker.send("commit;");
            const result = await approval;
            assert.equal(result.status, writer === "jwt" ? 422 : 400);
            assert.deepEqual(snapshot(f), expected);
            assert.deepEqual(await publicRows(f), []);
          } finally { await revoker.close(); }
        });
      }
      await t.test(`${writer}: suspended owner cannot be published through either writer`, async () => {
        const f = fixture(), before = snapshot(f);
        sql(`update public.profiles set status='suspended' where id='${accounts.owner.id}';`);
        try {
          const result = await approve(f, writer);
          assert.equal(result.status, writer === "jwt" ? 409 : 500);
          if (writer === "legacy") assert.equal(result.code, "55000");
          assert.deepEqual(snapshot(f), before);
        } finally { sql(`update public.profiles set status='active' where id='${accounts.owner.id}';`); }
      });
    }
    await t.test("stale competing reviewer waits for commit and cannot create a second decision or audit", async () => {
      const f = fixture(), before = snapshot(f), command = body(f), connection = session();
      try {
        const pid = Number(await connection.send("select pg_backend_pid();"));
        await connection.send("begin; " + approvalSql(f, "jwt"));
        const competing = approve(f, "jwt", command);
        await blockedBy(pid);
        await connection.send("commit;");
        assert.equal((await competing).status, 409);
        committed(f, before);
      } finally { await connection.close(); }
    });
  } finally {
    for (const connection of sessions) await connection.close();
    if (accounts.owner) sql(`delete from public.listings where owner_id='${accounts.owner.id}';`);
    for (const account of Object.values(accounts)) {
      try { assert.equal((await admin.auth.admin.deleteUser(account.id)).error, null); }
      finally { await account.sdk.auth.dispose(); }
    }
    if (!baseline.reviewer) sql(`delete from auth.users where id='${fixtureReviewer}';`);
    const after = json(`select jsonb_build_object('users',(select count(*) from auth.users),
      'profiles',(select count(*) from public.profiles),'reviewer',exists(select 1 from auth.users where id='${fixtureReviewer}'),
      'capacity',(select to_jsonb(c) from public.media_capacity c where id),'objects',(select count(*) from storage.objects));`);
    assert.deepEqual(after, baseline, "Identity counts, upload gate, capacity and stored objects must return to their baseline");
    await admin.auth.dispose();
    await anonymous.auth.dispose();
  }
});
