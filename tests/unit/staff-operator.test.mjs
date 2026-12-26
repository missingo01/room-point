import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("hosted staff operations reject manual, wrong-workflow, failed-CI and wrong-environment execution", () => {
  const trusted = {
    ...process.env, GITHUB_ACTIONS: "true", GITHUB_REPOSITORY: "missingo01/room-point",
    GITHUB_REF: "refs/heads/main", GITHUB_WORKFLOW_REF: "missingo01/room-point/.github/workflows/manage-staff.yml@refs/heads/main",
    ROOM_POINT_RELEASE_ENVIRONMENT: "staging", ROOM_POINT_CI_RESULT: "success", SUPABASE_ACCESS_TOKEN: "",
  };
  for (const overrides of [
    { GITHUB_ACTIONS: "false" }, { GITHUB_REPOSITORY: "untrusted/fork" },
    { GITHUB_REF: "refs/heads/feature" }, { GITHUB_WORKFLOW_REF: "wrong-workflow" },
    { ROOM_POINT_CI_RESULT: "failure" }, { ROOM_POINT_RELEASE_ENVIRONMENT: "production" },
  ]) {
    const result = spawnSync("pwsh", ["-NoProfile", "-File", "scripts/manage-staff-membership.ps1",
      "-Environment", "staging", "-Action", "grant", "-UserId", "e1230000-0000-4000-8000-000000000001",
      "-Reason", "Synthetic gate check", "-OperatorReference", "TEST-GATE"], {
      encoding: "utf8", env: { ...trusted, ...overrides }, timeout: 15000,
    });
    assert.equal(result.error, undefined);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Hosted staff changes require successful CI/);
  }
});
