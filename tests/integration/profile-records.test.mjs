import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { basename, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createClient } from "@supabase/supabase-js";

const gateway = process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
assert.match(gateway || "", /^http:\/\/127\.0\.0\.1:\d+$/, "Use the disposable Auth harness only.");
const key = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY;
const service = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
assert.ok(key && service, "Disposable project credentials are required.");
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

test("profile records through real Auth and the RLS-protected Data API", async (t) => {
  const admin = createClient(gateway, service, options);
  const student = createClient(gateway, key, options);
  const owner = createClient(gateway, key, options);
  const anonymous = createClient(gateway, key, options);
  const ids = [];
  const password = "Synthetic-" + crypto.randomUUID() + "-8x!";
  let studentUser;
  let ownerUser;
  try {
    for (const [type, sdk] of [["student", student], ["owner", owner]]) {
      const email = "stage23-" + type + "-" + crypto.randomUUID() + "@example.test";
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true,
        user_metadata: { full_name: "Synthetic " + type, account_type: type, staff_role: "admin" } });
      assert.equal(created.error, null);
      ids.push(created.data.user.id);
      if (type === "student") studentUser = created.data.user;
      else ownerUser = created.data.user;
      assert.equal((await sdk.auth.signInWithPassword({ email, password })).error, null);
    }

    await t.test("identity insertion creates the complete profile and never a staff grant", async () => {
      const profiles = await admin.from("profiles").select("*").in("id", ids);
      assert.equal(profiles.error, null);
      assert.equal(profiles.data.length, 2);
      for (const profile of profiles.data) {
        assert.equal(profile.account_type, profile.id === studentUser.id ? "student" : "owner");
        assert.equal(profile.role, profile.account_type, "Compatibility role must agree with canonical account type.");
        assert.equal(profile.status, "active");
        assert.ok(profile.created_at && profile.updated_at);
      }
      const memberships = await admin.from("staff_memberships").select("id").in("user_id", ids);
      assert.equal(memberships.error, null);
      assert.deepEqual(memberships.data, []);
    });

    await t.test("ordinary identities see only their own profiles", async () => {
      const a = await student.from("profiles").select("id").in("id", ids);
      const b = await owner.from("profiles").select("id").in("id", ids);
      assert.equal(a.error, null);
      assert.equal(b.error, null);
      assert.deepEqual(a.data, [{ id: studentUser.id }]);
      assert.deepEqual(b.data, [{ id: ownerUser.id }]);
    });

    await t.test("self-service display fields work and invalid values roll back", async () => {
      const changed = await student.from("profiles").update({ display_name: "Updated Synthetic Student", city: "Meerut" })
        .eq("id", studentUser.id).select("display_name,city").single();
      assert.equal(changed.error, null);
      assert.deepEqual(changed.data, { display_name: "Updated Synthetic Student", city: "Meerut" });
      const invalid = await student.from("profiles").update({ display_name: "x" }).eq("id", studentUser.id);
      assert.equal(invalid.error?.code, "23514");
    });

    await t.test("browser writes cannot change account type, status, identity or timestamps", async () => {
      for (const patch of [
        { role: "owner" }, { account_type: "owner" }, { status: "suspended" }, { deleted_at: new Date().toISOString() },
        { id: ownerUser.id }, { created_at: "2000-01-01T00:00:00Z" }, { updated_at: "2000-01-01T00:00:00Z" },
      ]) {
        const result = await student.from("profiles").update(patch).eq("id", studentUser.id);
        assert.ok(result.error, "Every protected-field patch must fail.");
      }
      const untouched = await admin.from("profiles").select("account_type,status,deleted_at").eq("id", studentUser.id).single();
      assert.deepEqual(untouched.data, { account_type: "student", status: "active", deleted_at: null });
    });

    await t.test("metadata edits cannot promote an account or provision staff", async () => {
      assert.equal((await student.auth.updateUser({ data: { account_type: "owner", role: "admin", staff_role: "admin" } })).error, null);
      const profile = await student.from("profiles").select("account_type").eq("id", studentUser.id).single();
      assert.equal(profile.data.account_type, "student");
      const staff = await student.rpc("is_staff");
      assert.equal(staff.error, null);
      assert.equal(staff.data, false);
    });

    await t.test("anonymous profile and staff reads are denied", async () => {
      for (const table of ["profiles", "staff_memberships", "staff_members"]) {
        const result = await anonymous.from(table).select("*");
        assert.equal(result.error?.code, "42501");
      }
    });

    await t.test("browser and Edge credentials cannot provision staff or access the operator schema", async () => {
      for (const sdk of [student, admin]) {
        const write = await sdk.from("staff_memberships").insert({ user_id: studentUser.id, role: "admin",
          reason: "Forged synthetic grant", operator_reference: "FORGED-TEST" });
        assert.equal(write.error?.code, "42501");
        const rpc = await sdk.schema("private").rpc("grant_staff_membership", {
          p_user_id: studentUser.id, p_role: "admin", p_granted_by: null,
          p_reason: "Forged synthetic grant", p_operator_reference: "FORGED-TEST",
        });
        assert.ok(rpc.error, "Operator schema must not be exposed through the Data API.");
      }
    });

    if (process.env.ROOM_POINT_AUTH_TEST_WORKSPACE) {
      await t.test("operator grant and revocation control real Edge staff access with the same user token", async () => {
        const workspace = resolve(process.env.ROOM_POINT_AUTH_TEST_WORKSPACE);
        assert.equal(resolve(workspace, ".."), resolve(tmpdir()));
        assert.match(basename(workspace), /^room-point-auth-/);
        const token = (await student.auth.getSession()).data.session.access_token;
        const staffRequest = () => fetch(gateway + "/functions/v1/api/v1/moderation/listings", {
          headers: { apikey: key, Authorization: "Bearer " + token }, signal: AbortSignal.timeout(20000),
        });
        assert.equal((await staffRequest()).status, 403);
        function operate(args) {
          const result = spawnSync("pwsh", ["-NoProfile", "-File", "scripts/manage-staff-membership.ps1",
            "-Environment", "local", "-Workspace", workspace, "-Reason", "Synthetic Edge authorization rehearsal",
            "-OperatorReference", "TEST-EDGE-STAFF", ...args], { encoding: "utf8", timeout: 20000 });
          assert.equal(result.error, undefined);
          assert.equal(result.status, 0, result.stderr);
          return result.stdout.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
        }
        const membershipId = operate(["-Action", "grant", "-UserId", studentUser.id, "-StaffRole", "moderator"]);
        assert.ok(membershipId);
        assert.equal((await student.rpc("is_staff")).data, true);
        const allowed = await staffRequest();
        assert.equal(allowed.status, 200);
        assert.deepEqual((await allowed.json()).data, []);
        operate(["-Action", "revoke", "-MembershipId", membershipId]);
        assert.equal((await student.rpc("is_staff")).data, false);
        const denied = await staffRequest();
        assert.equal(denied.status, 403);
        assert.equal((await denied.json()).error.code, "STAFF_REQUIRED");
      });
    }
  } finally {
    for (const id of ids) assert.equal((await admin.auth.admin.deleteUser(id)).error, null);
    for (const sdk of [student, owner, anonymous, admin]) await sdk.auth.dispose();
  }
});
