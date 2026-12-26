import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

test("release pinning accepts only commit ancestors and preserves the workflow default", () => {
  const workspace = mkdtempSync(join(tmpdir(), "room-point-release-source-test-"));
  const script = fileURLToPath(new URL("../../scripts/resolve-release-source.ps1", import.meta.url));
  function git(...args) {
    const result = spawnSync("git", ["-c", "user.name=Synthetic release test", "-c", "user.email=release@example.test",
      "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args], { cwd: workspace, encoding: "utf8" });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  function pin(workflow, source) {
    return spawnSync("pwsh", ["-NoProfile", "-File", script, "-WorkflowSha", workflow,
      ...(source === undefined ? [] : ["-SourceSha", source])], { cwd: workspace, encoding: "utf8", timeout: 15000 });
  }
  try {
    git("init", "--initial-branch=main");
    writeFileSync(join(workspace, "fixture.txt"), "root");
    git("add", "fixture.txt"); git("commit", "-m", "Synthetic root");
    const root = git("rev-parse", "HEAD");
    writeFileSync(join(workspace, "fixture.txt"), "main");
    git("add", "fixture.txt"); git("commit", "-m", "Synthetic main");
    const main = git("rev-parse", "HEAD");
    git("switch", "-c", "unmerged", root);
    writeFileSync(join(workspace, "side.txt"), "unmerged");
    git("add", "side.txt"); git("commit", "-m", "Synthetic unmerged source");
    const unmerged = git("rev-parse", "HEAD");
    git("switch", "main"); git("tag", "-a", "annotated", "-m", "Synthetic tag");
    const tag = git("rev-parse", "refs/tags/annotated");
    for (const [source, expected] of [[undefined, main], ["", main], [root, root], [main, main]]) {
      const result = pin(main, source);
      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), expected);
    }
    for (const source of ["main", root.slice(0, 7), "0".repeat(40), unmerged, tag, "$(Get-ChildItem)"]) {
      const result = pin(main, source);
      assert.equal(result.error, undefined);
      assert.notEqual(result.status, 0, "Unapproved source must be rejected: " + source);
    }
    assert.notEqual(pin("main", root).status, 0, "Workflow origin must itself be immutable.");
  } finally {
    const actual = realpathSync(workspace);
    assert.equal(resolve(dirname(actual)), resolve(realpathSync(tmpdir())));
    assert.match(basename(actual), /^room-point-release-source-test-/);
    rmSync(actual, { recursive: true, force: true });
  }
});
