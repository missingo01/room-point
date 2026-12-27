import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("hosted media scheduling rejects unprotected or mismatched CI before reading credentials or calling the provider", () => {
  const trusted = { ...process.env, GITHUB_ACTIONS: "true", GITHUB_REPOSITORY: "missingo01/room-point",
    GITHUB_REF: "refs/heads/main", GITHUB_WORKFLOW_REF: "missingo01/room-point/.github/workflows/deploy-backend.yml@refs/heads/main",
    ROOM_POINT_RELEASE_ENVIRONMENT: "staging", ROOM_POINT_CI_RESULT: "success", ROOM_POINT_MEDIA_RETENTION_SECRET: "" };
  for (const overrides of [{ GITHUB_ACTIONS: "false" }, { GITHUB_REPOSITORY: "untrusted/fork" }, { GITHUB_REF: "refs/heads/feature" },
    { GITHUB_WORKFLOW_REF: "wrong-workflow" }, { ROOM_POINT_CI_RESULT: "failure" }, { ROOM_POINT_RELEASE_ENVIRONMENT: "production" }]) {
    const r = spawnSync("pwsh", ["-NoProfile", "-File", "scripts/configure-stage4-media.ps1", "-Environment", "staging"],
      { encoding: "utf8", env: { ...trusted, ...overrides }, timeout: 15000 });
    assert.equal(r.error, undefined); assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Hosted media configuration requires successful CI/);
  }
});

test("media operator sends the existing credential only on stdin and schedules fail-closed cleanup", () => {
  const command = `$script:rpCalls=0; function global:npx {
    begin { $script:rpCaptured=''; $script:rpArguments=$args }
    process { $script:rpCaptured += [string]$_ + [char]10 }
    end {
      if (($script:rpArguments -join ' ').Contains($env:ROOM_POINT_MEDIA_RETENTION_SECRET)) { throw 'Credential leaked into arguments' }
      $agentIndex=[array]::IndexOf($script:rpArguments,'--agent')
      if($agentIndex -lt 0 -or $script:rpArguments[$agentIndex+1] -cne 'yes'){throw 'CLI JSON mode must be explicit in CI'}
      $script:rpCalls++
      if ($script:rpCalls -eq 1) {
      if (-not $script:rpCaptured.Contains("vault.create_secret('"+$env:ROOM_POINT_MEDIA_RETENTION_SECRET+"'")) { throw 'Missing stdin credential' }
      if (-not $script:rpCaptured.Contains("'*/15 * * * *'")) { throw 'Missing cleanup schedule' }
      if (-not $script:rpCaptured.Contains('uploads_enabled=false')) { throw 'Upload gate must remain closed' }
      if ($script:rpCaptured -match '__[A-Z]+__') { throw 'Unresolved configuration template' }
      $global:LASTEXITCODE=0
      '{"rows":[]}'
      '{"rows":[{"schedule":1}]}'
      return
      }
      if ($script:rpCaptured.Contains($env:ROOM_POINT_MEDIA_RETENTION_SECRET)) { throw 'Secret repeated in evidence query' }
      if ($script:rpArguments -notcontains '--read-only') { throw 'Evidence query must be read-only' }
      $global:LASTEXITCODE=0
      'Target: synthetic staging adapter'
      '{"rows":[{"evidence":{"project_ref":"ggoqxphkqmivoikxolgt","byte_limit":50000000,"uploads_enabled":false,"schedule":"*/15 * * * *","scheduled":true,"credential_present":true}}]}'
      'Synthetic provider trailer'
    }
  }; & ./scripts/configure-stage4-media.ps1 -Environment staging`;
  const r = spawnSync("pwsh", ["-NoProfile", "-Command", command], { encoding: "utf8", timeout: 15000, env: {
    ...process.env, GITHUB_ACTIONS: "true", GITHUB_REPOSITORY: "missingo01/room-point", GITHUB_REF: "refs/heads/main",
    GITHUB_WORKFLOW_REF: "missingo01/room-point/.github/workflows/deploy-backend.yml@refs/heads/main",
    ROOM_POINT_RELEASE_ENVIRONMENT: "staging", ROOM_POINT_CI_RESULT: "success", ROOM_POINT_MEDIA_RETENTION_SECRET: "AB".repeat(32),
  } });
  assert.equal(r.error, undefined); assert.equal(r.status,0,r.stderr); assert.equal(JSON.parse(r.stdout).uploads_enabled,false);
  assert.equal((r.stdout+r.stderr).includes("AB".repeat(32)),false);
});
