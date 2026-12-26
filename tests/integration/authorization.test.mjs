import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

const gateway = process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
assert.match(gateway || "", /^http:\/\/127\.0\.0\.1:\d+$/);
const key = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY;
const service = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
assert.ok(key && service);
const workspaceValue = process.env.ROOM_POINT_AUTH_TEST_WORKSPACE;
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

test("authorization predicates through real Auth, RLS and Edge requests", { skip: !workspaceValue, timeout: 120000 }, async (t) => {
  const workspace = resolve(workspaceValue);
  assert.equal(resolve(workspace, ".."), resolve(tmpdir()));
  assert.match(basename(workspace), /^room-point-auth-/);
  const config = readFileSync(join(workspace, "supabase/config.toml"), "utf8");
  const project = /^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(config)?.[1];
  assert.ok(project);
  assert.ok(config.includes("port = " + new URL(gateway).port));
  function sql(statement) {
    const result = spawnSync("docker", ["exec", "-i", "supabase_db_" + project, "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"],
      { input: statement, encoding: "utf8", timeout: 20000 });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  function operate(args) {
    const result = spawnSync("pwsh", ["-NoProfile", "-File", "scripts/manage-staff-membership.ps1", "-Environment", "local", "-Workspace", workspace,
      "-Reason", "Synthetic authorization rehearsal", "-OperatorReference", "TEST-AUTHZ-EDGE", ...args], { encoding: "utf8", timeout: 20000 });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
  }
  const admin = createClient(gateway, service, options);
  const accounts = {};
  const password = "Synthetic-" + crypto.randomUUID() + "-8x!";
  const listing = crypto.randomUUID();
  const unavailable = crypto.randomUUID();
  const revision = crypto.randomUUID();
  const approvedRevision = crypto.randomUUID();
  const pendingMedia = crypto.randomUUID();
  const approvedMedia = crypto.randomUUID();
  const slug = "authorization-" + crypto.randomUUID();
  let membership;
  let enquiry;
  let racedEnquiry;
  const request = async (account, path, method = "GET", body, extra = {}) => {
    const headers = { apikey: key, "Content-Type": "application/json", ...extra };
    if (account) headers.Authorization = "Bearer " + accounts[account].token;
    const response = await fetch(gateway + "/functions/v1/api/v1/" + path, {
      method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20000),
    });
    return { status: response.status, payload: await response.json() };
  };
  try {
    for (const name of ["ownerA", "ownerB", "studentA", "studentB", "moderator"]) {
      const email = "authz-" + name.toLowerCase() + "-" + crypto.randomUUID() + "@example.test";
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true,
        user_metadata: { full_name: "Synthetic " + name, account_type: name.startsWith("owner") ? "owner" : "student" } });
      assert.equal(created.error, null);
      const sdk = createClient(gateway, key, options);
      const login = await sdk.auth.signInWithPassword({ email, password });
      assert.equal(login.error, null);
      accounts[name] = { id: created.data.user.id, sdk, token: login.data.session.access_token };
    }
    membership = operate(["-Action", "grant", "-UserId", accounts.moderator.id, "-StaffRole", "moderator"]);
    sql(`insert into public.listings(id, owner_id, slug, category, title, city_id, locality_id, monthly_rent, description, status, availability)
      select f.id::uuid, '${accounts.ownerA.id}', f.slug, 'pg', 'Synthetic authorization property', c.id, l.id, 5000,
      'Synthetic property used only for authorization integration.', 'published', f.availability
      from public.cities c join public.localities l on l.city_id = c.id cross join (values
        ('${listing}', '${slug}', 'available_now'), ('${unavailable}', '${slug}-unavailable', 'unavailable')) f(id,slug,availability)
      where c.name = 'Meerut' and l.name = 'Daurli';
      insert into public.listing_revisions(id,listing_id,submitted_by,payload,status) values
        ('${revision}', '${listing}', '${accounts.ownerA.id}', '{}', 'pending_review'),
        ('${approvedRevision}', '${listing}', '${accounts.ownerA.id}', '{}', 'approved');
      insert into public.listing_media(id,listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size,approved) values
        ('${pendingMedia}', '${listing}', '${revision}', '${accounts.ownerA.id}', '${slug}/pending.jpg', 'image/jpeg', 10, true),
        ('${approvedMedia}', '${listing}', '${approvedRevision}', '${accounts.ownerA.id}', '${slug}/approved.jpg', 'image/jpeg', 10, true);`);

    await t.test("anonymous, malformed and wrong-role calls cannot enter private routes", async () => {
      assert.equal((await request(null, "me/enquiries")).status, 401);
      assert.equal((await request(null, "me/enquiries", "GET", undefined, { Authorization: "Basic forged" })).status, 401);
      assert.equal((await request("studentA", "owner/enquiries")).status, 403);
      assert.equal((await request("ownerA", "me/enquiries")).status, 403);
      assert.equal((await request("studentA", "moderation/listings")).status, 403);
    });

    const message = "Synthetic private student enquiry.";
    const idem = "authz-create-" + crypto.randomUUID();
    let created;
    await t.test("creation binds actor and owner from trusted identity/listing, ignoring forged body IDs", async () => {
      created = await request("studentA", `listings/${listing}/enquiries`, "POST", {
        message, student_id: accounts.studentB.id, owner_id: accounts.ownerB.id, role: "admin",
      }, { "idempotency-key": idem });
      assert.equal(created.status, 201);
      enquiry = created.payload.data.id;
      assert.equal(created.payload.data.version, 1);
      const row = await admin.from("enquiries").select("student_id,owner_id").eq("id", enquiry).single();
      assert.deepEqual(row.data, { student_id: accounts.studentA.id, owner_id: accounts.ownerA.id });
    });

    await t.test("only participants can read enquiry text, including through the direct Data API", async () => {
      assert.equal((await request("studentA", `me/enquiries/${enquiry}`)).status, 200);
      assert.equal((await request("ownerA", `me/enquiries/${enquiry}`)).status, 200);
      for (const name of ["studentB", "ownerB", "moderator"]) {
        assert.equal((await request(name, `me/enquiries/${enquiry}`)).status, 404);
        const direct = await accounts[name].sdk.from("enquiries").select("id,message").eq("id", enquiry);
        assert.equal(direct.error, null);
        assert.deepEqual(direct.data, []);
      }
    });

    await t.test("listing state gates new enquiries and preserved idempotency remains owned and exact", async () => {
      sql(`update public.listings set status = 'paused' where id = '${listing}';`);
      const replay = await request("studentA", `listings/${listing}/enquiries`, "POST", { message }, { "idempotency-key": idem });
      assert.equal(replay.status, 201);
      assert.deepEqual(replay.payload.data, created.payload.data);
      assert.equal((await request("studentB", `listings/${listing}/enquiries`, "POST", { message }, { "idempotency-key": "blocked-" + crypto.randomUUID() })).status, 409);
      sql(`update public.listings set status = 'published' where id = '${listing}';`);
      assert.equal((await request(null, `listings/${slug}-unavailable`)).status, 404);
      assert.equal((await request("studentB", `listings/${unavailable}/enquiries`, "POST", { message }, { "idempotency-key": "blocked-" + crypto.randomUUID() })).status, 409);
    });

    await t.test("owner responses require correct ownership, role and current version", async () => {
      assert.equal((await request("studentA", `owner/enquiries/${enquiry}/reply`, "POST", { message, expected_version: 1, owner_id: accounts.ownerA.id })).status, 403);
      assert.equal((await request("ownerB", `owner/enquiries/${enquiry}/reply`, "POST", { message, expected_version: 1, owner_id: accounts.ownerA.id })).status, 403);
      assert.equal((await request("ownerA", `owner/enquiries/${enquiry}/reply`, "POST", { message })).status, 400);
      assert.equal((await request("ownerA", `owner/enquiries/${enquiry}/reply`, "POST", { message, expected_version: 999 })).status, 409);
      const reply = await request("ownerA", `owner/enquiries/${enquiry}/reply`, "POST", { message, owner_id: accounts.ownerB.id }, { "If-Match": '"1"' });
      assert.equal(reply.status, 201);
      assert.equal(reply.payload.data.version, 2);
      assert.equal((await request("studentA", `me/enquiries/${enquiry}/close`, "POST", { expected_version: 1 })).status, 409);
      assert.equal((await request("studentA", `me/enquiries/${enquiry}/close`, "POST", { expected_version: 2 })).status, 200);
      assert.equal((await request("ownerA", `owner/enquiries/${enquiry}/reply`, "POST", { message, expected_version: 3 })).status, 409);
    });

    await t.test("a real reply/close race has exactly one winner and no overwritten transition", async () => {
      const fresh = await request("studentB", `listings/${listing}/enquiries`, "POST", { message }, { "idempotency-key": "race-" + crypto.randomUUID() });
      assert.equal(fresh.status, 201);
      racedEnquiry = fresh.payload.data.id;
      const results = await Promise.all([
        request("ownerA", `owner/enquiries/${racedEnquiry}/reply`, "POST", { message, expected_version: 1 }),
        request("studentB", `me/enquiries/${racedEnquiry}/close`, "POST", { expected_version: 1 }),
      ]);
      assert.equal(results.filter((r) => [200, 201].includes(r.status)).length, 1);
      assert.equal(results.filter((r) => r.status === 409).length, 1);
      const row = await admin.from("enquiries").select("state,version").eq("id", racedEnquiry).single();
      assert.equal(row.data.version, 2);
      if (row.data.state === "replied") assert.equal((await request("studentB", `me/enquiries/${racedEnquiry}/close`, "POST", { expected_version: 2 })).status, 200);
      const history = await request("studentB", `me/enquiries/${racedEnquiry}`);
      assert.equal(history.status, 200);
      assert.equal(history.payload.data.state, "closed");
    });

    await t.test("pending/deleted media is denied and public media requires an approved matching revision", async () => {
      assert.equal((await request(null, `media/${pendingMedia}`)).status, 404);
      assert.equal((await request("ownerB", `media/${pendingMedia}`)).status, 404);
      const allowed = await admin.rpc("authorized_media_path", { p_actor_id: null, p_media_id: approvedMedia });
      assert.equal(allowed.error, null);
      assert.equal(allowed.data, slug + "/approved.jpg");
      sql(`update public.listing_media set deleted_at = now() where id = '${approvedMedia}';`);
      assert.equal((await request(null, `media/${approvedMedia}`)).status, 404);
    });

    await t.test("suspension denies existing bearer sessions and private RLS reads", async () => {
      sql(`update public.profiles set status = 'suspended' where id = '${accounts.studentA.id}';`);
      assert.equal((await request("studentA", "me/enquiries")).status, 403);
      const direct = await accounts.studentA.sdk.from("enquiries").select("id").eq("id", enquiry);
      assert.deepEqual(direct.data, []);
      sql(`update public.profiles set status = 'active' where id = '${accounts.studentA.id}';`);
    });

    await t.test("raw writes and forged-actor RPCs cannot bypass authorization or version checks", async () => {
      const direct = await admin.from("enquiries").update({ state: "open", version: 1 }).eq("id", enquiry);
      assert.equal(direct.error?.code, "42501");
      const forged = await accounts.studentA.sdk.rpc("reply_to_enquiry", {
        p_enquiry_id: enquiry, p_owner_id: accounts.ownerA.id, p_message: message, p_expected_version: 3,
      });
      assert.equal(forged.error?.code, "42501");
    });

    await t.test("revoked membership loses Edge staff access without replacing the JWT", async () => {
      assert.equal((await request("moderator", "moderation/listings")).status, 200);
      operate(["-Action", "revoke", "-MembershipId", membership]);
      const denied = await request("moderator", "moderation/listings");
      assert.equal(denied.status, 403);
      assert.equal(denied.payload.error.code, "STAFF_REQUIRED");
    });

    await t.test("an unavailable authorization resolver fails closed", async () => {
      sql("revoke execute on function public.authorization_context(uuid) from service_role;");
      try {
        const denied = await request("studentA", "me/enquiries");
        assert.equal(denied.status, 503);
        assert.equal(denied.payload.error.code, "AUTHORIZATION_UNAVAILABLE");
      } finally { sql("grant execute on function public.authorization_context(uuid) to service_role;"); }
    });

    await t.test("a provider-banned owner loses private access and public listing eligibility", async () => {
      assert.equal((await admin.auth.admin.updateUserById(accounts.ownerA.id, { ban_duration: "24h" })).error, null);
      assert.ok([401, 403].includes((await request("ownerA", "owner/enquiries")).status));
      assert.equal((await request(null, `listings/${slug}`)).status, 404);
    });
  } finally {
    sql(`delete from public.idempotency_keys where user_id in (select id from auth.users where email like 'authz-%@example.test');
      delete from public.listing_reports where listing_id in ('${listing}', '${unavailable}');
      delete from public.enquiries where listing_id in ('${listing}', '${unavailable}');
      delete from public.listings where id in ('${listing}', '${unavailable}');`);
    for (const account of Object.values(accounts)) {
      assert.equal((await admin.auth.admin.deleteUser(account.id)).error, null);
      await account.sdk.auth.dispose();
    }
    await admin.auth.dispose();
  }
});
