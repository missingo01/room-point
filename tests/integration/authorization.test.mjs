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
  const draftA = crypto.randomUUID();
  const draftB = crypto.randomUUID();
  const slug = "authorization-" + crypto.randomUUID();
  let membership;
  let enquiry;
  let racedEnquiry;
  let domainListing;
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
    operate(["-Action", "grant", "-UserId", accounts.ownerA.id, "-StaffRole", "admin"]);
    sql(readFileSync("supabase/tests/helpers/domain.inc", "utf8") + `begin;
insert into public.listings(id, owner_id, slug, category, title, city_id, locality_id, monthly_rent, description, status, availability)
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
        ('${approvedMedia}', '${listing}', '${approvedRevision}', '${accounts.ownerA.id}', '${slug}/approved.jpg', 'image/jpeg', 10, true);
      insert into public.listings(id,owner_id,slug,category,title,city_id,locality_id,monthly_rent,description,status)
      select f.id::uuid, f.owner_id::uuid, f.slug, 'pg', 'Private acceptance draft', c.id, l.id, 5000,
        'Synthetic private draft for authorization acceptance.', 'draft'
      from public.cities c join public.localities l on l.city_id = c.id cross join (values
        ('${draftA}', '${accounts.ownerA.id}', '${slug}-draft-a'),
        ('${draftB}', '${accounts.ownerB.id}', '${slug}-draft-b')) f(id,owner_id,slug)
      where c.name = 'Meerut' and l.name = 'Daurli';
select pg_temp.publish_fixture('${listing}',null,'${approvedMedia}');
select pg_temp.publish_fixture('${unavailable}');
commit;`);

    await t.test("Phase 3 public projection and actual concurrent domain commands preserve reviewed content", async () => {
      const location = await admin.from("listings").select("city_id,locality_id").eq("id", listing).single();
      assert.equal(location.error, null);
      const snapshot = { ...location.data, title: "Synthetic Phase 3 domain listing", description: "Synthetic listing for transactional domain acceptance only.",
        kind: "residential", category: "pg", monthly_rent: 5000, security_deposit: 0, occupancy: "Single",
        amenities: [], house_rules: [], availability: "available_now", authorization_attested: true };
      const created = await admin.rpc("create_listing_draft", { p_actor_id: accounts.ownerA.id,
        p_slug: slug + "-domain", p_snapshot: snapshot });
      assert.equal(created.error, null);
      domainListing = created.data.id;
      const save = await admin.rpc("transition_listing", { p_actor_id: accounts.ownerA.id,
        p_listing_id: domainListing, p_expected_version: 1, p_action: "save_revision", p_snapshot: snapshot });
      assert.equal(save.error, null);
      const race = await Promise.all(["First synthetic candidate", "Second synthetic candidate"].map((title) =>
        admin.rpc("transition_listing", { p_actor_id: accounts.ownerA.id, p_listing_id: domainListing,
          p_expected_version: save.data.version, p_action: "save_revision", p_snapshot: { ...snapshot, title },
          p_revision_id: save.data.revision_id, p_expected_revision_version: save.data.revision_version })));
      assert.equal(race.filter((r) => !r.error).length, 1);
      assert.equal(race.filter((r) => r.error?.code === "40001").length, 1);
      let state = race.find((r) => !r.error).data;
      const command = async (action, actor = "ownerA", extra = {}) => {
        const result = await admin.rpc("transition_listing", { p_actor_id: accounts[actor].id, p_listing_id: domainListing,
          p_expected_version: state.version, p_revision_id: state.revision_id,
          p_expected_revision_version: state.revision_version, p_action: action, ...extra });
        assert.equal(result.error, null, JSON.stringify(result.error));
        state = result.data;
      };
      sql(readFileSync("supabase/tests/helpers/domain.inc", "utf8") + `insert into public.listing_media(listing_id,revision_id,uploaded_by,storage_path,mime_type,byte_size,
        processing_state,width,height,checksum) values('${domainListing}','${state.revision_id}','${accounts.ownerA.id}',
        'synthetic-domain/${state.revision_id}.jpg','image/jpeg',100,'ready',640,480,repeat('b',64));
        select pg_temp.attest_media_fixture(id) from public.listing_media where revision_id='${state.revision_id}';`);
      await command("submit");
      assert.equal((await request(null, `listings/${slug}-domain`)).status, 404);
      const selfApproval = await admin.rpc("transition_listing", { p_actor_id: accounts.ownerA.id,
        p_listing_id: domainListing, p_expected_version: state.version, p_revision_id: state.revision_id,
        p_expected_revision_version: state.revision_version, p_action: "approve" });
      assert.equal(selfApproval.error?.code, "42501");
      await command("approve", "moderator");
      const published = await request(null, `listings/${slug}-domain`);
      assert.equal(published.status, 200);
      assert.match(published.payload.data.title, /^(First|Second) synthetic candidate$/);
      assert.equal(published.payload.data.approved_photo_ids.length, 1);
      assert.equal("owner_id" in published.payload.data, false);
      assert.equal("payload" in published.payload.data, false);
      const raw = await createClient(gateway, key, options).from("listings").select("*").eq("id", domainListing);
      assert.equal(raw.error?.code, "42501");
      const publicBase = await accounts.studentA.sdk.from("listings").select("*").eq("id", domainListing);
      assert.equal(publicBase.error, null);
      assert.deepEqual(publicBase.data, []);
      await command("save_revision", "ownerA", { p_revision_id: null, p_expected_revision_version: null,
        p_snapshot: { ...snapshot, title: "PRIVATE PENDING CANARY" } });
      assert.equal((await request(null, `listings/${slug}-domain`)).payload.data.title, published.payload.data.title);
      await command("archive");
      assert.equal((await request(null, `listings/${slug}-domain`)).status, 404);
    });

    await t.test("anonymous, malformed and wrong-role calls cannot enter private routes", async () => {
      assert.equal((await request(null, "me/enquiries")).status, 401);
      assert.equal((await request(null, "me/enquiries", "GET", undefined, { Authorization: "Basic forged" })).status, 401);
      assert.equal((await request("studentA", "owner/enquiries")).status, 403);
      assert.equal((await request("ownerA", "me/enquiries")).status, 403);
      assert.equal((await request("studentA", "moderation/listings")).status, 403);
    });

    await t.test("AUTHZ-01 every implemented private route rejects an anonymous direct request", async () => {
      for (const [method, path] of [
        ["GET", "me/enquiries"], ["GET", `me/enquiries/${listing}`], ["POST", `me/enquiries/${listing}/close`],
        ["GET", "owner/enquiries"], ["POST", `owner/enquiries/${listing}/reply`],
        ["GET", "moderation/listings"], ["POST", `listings/${listing}/enquiries`], ["POST", `listings/${listing}/reports`],
      ]) {
        const denied = await request(null, path, method, method === "POST" ? { message: "Synthetic anonymous request", expected_version: 1 } : undefined);
        assert.equal(denied.status, 401, path);
        assert.equal(denied.payload.data, undefined);
        assert.ok(["AUTHENTICATION_REQUIRED", "SESSION_EXPIRED"].includes(denied.payload.error.code));
      }
      const untouched = await admin.from("enquiries").select("id").eq("listing_id", listing);
      assert.equal(untouched.error, null);
      assert.deepEqual(untouched.data, [], "Rejected anonymous creates must leave no enquiry.");
    });

    await t.test("AUTHZ-03/09 private draft rows have positive owner controls and no cross-owner writes", async () => {
      const own = await accounts.ownerB.sdk.from("listings").select("id,title,version").eq("id", draftB);
      assert.equal(own.error, null);
      assert.equal(own.data.length, 1);
      assert.equal(own.data[0].id, draftB);
      for (const name of ["ownerB", "studentB"]) {
        const hidden = await accounts[name].sdk.from("listings").select("id,title").eq("id", draftA);
        assert.equal(hidden.error, null);
        assert.deepEqual(hidden.data, []);
      }
      for (const target of [draftA, draftB]) {
        const write = await accounts.ownerB.sdk.from("listings").update({ title: "Forbidden direct change" }).eq("id", target);
        assert.equal(write.error?.code, "42501");
      }
      const unsupported = await request("ownerB", `listings/${draftA}`, "PATCH", { title: "Forged API change", owner_id: accounts.ownerB.id });
      assert.equal(unsupported.status, 404, "Future listing mutation routes stay unavailable.");
      const unchanged = await admin.from("listings").select("title,version").in("id", [draftA, draftB]);
      assert.equal(unchanged.error, null);
      assert.equal(unchanged.data.length, 2);
      assert.ok(unchanged.data.every((row) => row.title === "Private acceptance draft" && row.version === 1));
    });

    await t.test("AUTHZ-06/08 editable provider metadata cannot assign admin or open a hidden API capability", async () => {
      const edited = await accounts.studentA.sdk.auth.updateUser({ data: { role: "admin", staff_role: "admin", account_type: "owner" } });
      assert.equal(edited.error, null);
      const refreshed = await accounts.studentA.sdk.auth.refreshSession();
      assert.equal(refreshed.error, null);
      accounts.studentA.token = refreshed.data.session.access_token;
      assert.equal((await accounts.studentA.sdk.auth.getUser()).data.user.user_metadata.staff_role, "admin", "Privilege denial must follow an actually successful metadata edit.");
      assert.equal((await accounts.studentA.sdk.rpc("is_staff")).data, false);
      assert.equal((await request("studentA", "moderation/listings")).status, 403);
      for (const table of ["staff_memberships", "staff_members"]) {
        const grant = await accounts.studentA.sdk.from(table).insert({ user_id: accounts.studentA.id, role: "admin" });
        assert.equal(grant.error?.code, "42501");
      }
      const forbidden = await request("studentA", "admin/staff-memberships", "POST", { user_id: accounts.studentA.id, role: "admin" });
      assert.equal(forbidden.status, 404);
      const actualProfile = await admin.from("profiles").select("account_type").eq("id", accounts.studentA.id).single();
      assert.equal(actualProfile.data.account_type, "student");
      const grants = await admin.from("staff_memberships").select("id").eq("user_id", accounts.studentA.id);
      assert.equal(grants.error, null);
      assert.deepEqual(grants.data, []);
    });

    await t.test("AUTHZ-06 an actually active admin also lacks browser grant and self-assignment authority", async () => {
      const actualAdmin = await accounts.ownerA.sdk.rpc("is_staff", { required_roles: ["admin"] });
      assert.equal(actualAdmin.error, null);
      assert.equal(actualAdmin.data, true);
      assert.equal((await request("ownerA", "moderation/listings")).status, 200);
      const ownMembership = await admin.from("staff_memberships").select("id,role").eq("user_id", accounts.ownerA.id).eq("active", true).single();
      assert.equal(ownMembership.error, null);
      const edit = await accounts.ownerA.sdk.from("staff_memberships").update({ role: "moderator" }).eq("id", ownMembership.data.id);
      assert.equal(edit.error?.code, "42501");
      const operator = await accounts.ownerA.sdk.schema("private").rpc("grant_staff_membership", {
        p_user_id: accounts.ownerA.id, p_role: "admin", p_granted_by: accounts.ownerA.id,
        p_reason: "Forbidden synthetic self grant", p_operator_reference: "TEST-FORBIDDEN",
      });
      assert.ok(operator.error);
      assert.equal((await request("ownerA", "admin/staff-memberships", "POST", { user_id: accounts.ownerA.id, role: "admin" })).status, 404);
      const stillAdmin = await admin.from("staff_memberships").select("id,role").eq("user_id", accounts.ownerA.id).eq("active", true).single();
      assert.deepEqual(stillAdmin.data, ownMembership.data);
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

    let enquiryRevision;
    await t.test("Stage 7.1 captures the approved revision, creation key and independent initial message", async () => {
      const thread = await admin.from("enquiries").select("id,published_revision_id,revision_snapshot_status,status,state,last_activity_at,created_at,idempotency_key").eq("id", enquiry).single();
      assert.equal(thread.error, null);
      const projection = await admin.from("listings").select("published_revision_id").eq("id", listing).single();
      assert.equal(projection.error, null);
      enquiryRevision = thread.data.published_revision_id;
      assert.equal(enquiryRevision, projection.data.published_revision_id);
      assert.equal(thread.data.revision_snapshot_status, "captured");
      assert.equal(thread.data.status, "open");
      assert.equal(thread.data.state, thread.data.status);
      assert.equal(thread.data.last_activity_at, thread.data.created_at);
      assert.equal(thread.data.idempotency_key, idem);
      const ledger = await accounts.studentA.sdk.from("enquiry_messages").select("id,sender_id,sender_role,body,message_type,redaction_status,created_at").eq("enquiry_id", enquiry);
      assert.equal(ledger.error, null);
      assert.deepEqual(ledger.data, [{ id: enquiry, sender_id: accounts.studentA.id, sender_role: "student", body: message,
        message_type: "initial", redaction_status: "visible", created_at: thread.data.created_at }]);
    });

    await t.test("only participants can read enquiry text, including through the direct Data API", async () => {
      assert.equal((await request("studentA", `me/enquiries/${enquiry}`)).status, 200);
      assert.equal((await request("ownerA", `me/enquiries/${enquiry}`)).status, 200);
      for (const name of ["studentB", "ownerB", "moderator"]) {
        assert.equal((await request(name, `me/enquiries/${enquiry}`)).status, 404);
        const direct = await accounts[name].sdk.from("enquiries").select("id,message").eq("id", enquiry);
        assert.equal(direct.error, null);
        assert.deepEqual(direct.data, []);
        const messages = await accounts[name].sdk.from("enquiry_messages").select("id,body").eq("enquiry_id", enquiry);
        assert.equal(messages.error, null);
        assert.deepEqual(messages.data, [], "Staff and unrelated accounts receive no message override.");
      }
    });

    await t.test("Stage 7.1 API credentials cannot insert or overwrite private message history", async () => {
      for (const client of [admin, accounts.studentA.sdk, accounts.ownerA.sdk]) {
        assert.equal((await client.from("enquiry_messages").insert({ enquiry_id: enquiry, sender_id: accounts.studentB.id,
          sender_role: "student", message_type: "initial", body: "Forged ledger body" })).error?.code, "42501");
        assert.equal((await client.from("enquiry_messages").update({ body: "Overwrite" }).eq("enquiry_id", enquiry)).error?.code, "42501");
        assert.equal((await client.from("enquiry_messages").delete().eq("enquiry_id", enquiry)).error?.code, "42501");
      }
    });

    await t.test("listing state gates new enquiries and preserved idempotency remains owned and exact", async () => {
      sql(`update public.listings set status = 'paused' where id = '${listing}';`);
      const replay = await request("studentA", `listings/${listing}/enquiries`, "POST", { message }, { "idempotency-key": idem });
      assert.equal(replay.status, 201);
      assert.deepEqual(replay.payload.data, created.payload.data);
      assert.equal((await request("studentB", `listings/${listing}/enquiries`, "POST", { message }, { "idempotency-key": "blocked-" + crypto.randomUUID() })).status, 409);
      sql(readFileSync('supabase/tests/helpers/domain.inc','utf8') + `select pg_temp.publish_fixture('${listing}');`);
      assert.equal((await request(null, `listings/${slug}-unavailable`)).status, 404);
      assert.equal((await request("studentB", `listings/${unavailable}/enquiries`, "POST", { message }, { "idempotency-key": "blocked-" + crypto.randomUUID() })).status, 409);
    });

    await t.test("owner responses require correct ownership, role and current version", async () => {
      const before = await admin.from("enquiries").select("state,version").eq("id", enquiry).single();
      assert.equal((await request("studentB", `me/enquiries/${enquiry}/close`, "POST", { expected_version: 1, student_id: accounts.studentA.id })).status, 403);
      assert.equal((await request("studentA", `owner/enquiries/${enquiry}/reply`, "POST", { message, expected_version: 1, owner_id: accounts.ownerA.id })).status, 403);
      assert.equal((await request("ownerB", `owner/enquiries/${enquiry}/reply`, "POST", { message, expected_version: 1, owner_id: accounts.ownerA.id })).status, 403);
      const after = await admin.from("enquiries").select("state,version").eq("id", enquiry).single();
      assert.deepEqual(after.data, before.data, "Rejected participant/role forgeries must not mutate state or version.");
      assert.equal((await request("ownerA", `owner/enquiries/${enquiry}/reply`, "POST", { message })).status, 400);
      assert.equal((await request("ownerA", `owner/enquiries/${enquiry}/reply`, "POST", { message, expected_version: 999 })).status, 409);
      const reply = await request("ownerA", `owner/enquiries/${enquiry}/reply`, "POST", { message: "Synthetic owner reply.", owner_id: accounts.ownerB.id }, { "If-Match": '"1"' });
      assert.equal(reply.status, 201);
      assert.equal(reply.payload.data.version, 2);
      assert.equal((await request("studentA", `me/enquiries/${enquiry}/close`, "POST", { expected_version: 1 })).status, 409);
      assert.equal((await request("studentA", `me/enquiries/${enquiry}/close`, "POST", { expected_version: 2 })).status, 200);
      assert.equal((await request("ownerA", `owner/enquiries/${enquiry}/reply`, "POST", { message, expected_version: 3 })).status, 409);
    });

    await t.test("Stage 7.1 reply/close history keeps the original revision and both immutable bodies", async () => {
      const thread = await admin.from("enquiries").select("published_revision_id,status,state,message,last_activity_at,closed_at,version").eq("id", enquiry).single();
      assert.equal(thread.error, null);
      assert.equal(thread.data.published_revision_id, enquiryRevision);
      assert.equal(thread.data.status, "closed");
      assert.equal(thread.data.state, "closed");
      assert.equal(thread.data.version, 3);
      assert.equal(thread.data.message, message);
      assert.ok(Date.parse(thread.data.last_activity_at) >= Date.parse(thread.data.closed_at));
      for (const name of ["studentA", "ownerA"]) {
        const ledger = await accounts[name].sdk.from("enquiry_messages").select("sender_id,sender_role,body,message_type").eq("enquiry_id", enquiry).order("message_type");
        assert.equal(ledger.error, null);
        assert.deepEqual(ledger.data, [
          { sender_id: accounts.studentA.id, sender_role: "student", body: message, message_type: "initial" },
          { sender_id: accounts.ownerA.id, sender_role: "owner", body: "Synthetic owner reply.", message_type: "owner_reply" },
        ]);
      }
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
      assert.equal(allowed.data, null, "Replaced approved revisions are no longer public media.");
      const current = await admin.from("public_listings").select("approved_photo_ids").eq("id", listing).single();
      assert.equal(current.error, null);
      const currentMedia = current.data.approved_photo_ids[0];
      const visible = await admin.rpc("authorized_media_path", { p_actor_id: null, p_media_id: currentMedia });
      assert.equal(visible.error, null);
      assert.match(visible.data, /^synthetic-fixture\//);
      sql(`update public.listing_media set deleted_at = now() where id = '${currentMedia}';`);
      assert.equal((await request(null, `media/${currentMedia}`)).status, 404);
    });

    await t.test("suspension denies existing bearer sessions and private RLS reads", async () => {
      sql(`update public.profiles set status = 'suspended' where id = '${accounts.studentA.id}';`);
      assert.equal((await request("studentA", "me/enquiries")).status, 403);
      const direct = await accounts.studentA.sdk.from("enquiries").select("id").eq("id", enquiry);
      assert.deepEqual(direct.data, []);
      sql(`update public.profiles set status = 'active' where id = '${accounts.studentA.id}';`);
    });

    await t.test("AUTHZ-09 a missing profile never defaults to an authorized student account", async () => {
      const visible = await accounts.studentB.sdk.from("enquiries").select("id").eq("id", racedEnquiry);
      assert.equal(visible.data.length, 1);
      sql(`delete from public.profiles where id = '${accounts.studentB.id}';`);
      try {
        const denied = await request("studentB", "me/enquiries");
        assert.equal(denied.status, 403);
        assert.equal(denied.payload.error.code, "ACCOUNT_DISABLED");
        const hidden = await accounts.studentB.sdk.from("enquiries").select("id").eq("id", racedEnquiry);
        assert.equal(hidden.error, null);
        assert.deepEqual(hidden.data, []);
      } finally {
        sql(`insert into public.profiles(id,display_name,role) values ('${accounts.studentB.id}', 'Synthetic studentB', 'student');`);
      }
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
      delete from public.listings where id in ('${listing}', '${unavailable}', '${draftA}', '${draftB}', '${domainListing || "00000000-0000-4000-8000-000000000000"}');`);
    for (const account of Object.values(accounts)) {
      assert.equal((await admin.auth.admin.deleteUser(account.id)).error, null);
      await account.sdk.auth.dispose();
    }
    await admin.auth.dispose();
  }
});
