import { spawnSync } from "node:child_process";
import { existsSync, realpathSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const next = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));

// Reset generated route data so removed pages cannot persist in a new snapshot.
const analyzerData = join(root, ".next", "diagnostics", "analyze", "data");
if (existsSync(analyzerData)) {
  const resolvedData = realpathSync(analyzerData);
  if (relative(root, resolvedData) !== relative(root, analyzerData)) {
    throw new Error("The Pages analyzer data directory resolves outside its expected path.");
  }
  rmSync(resolvedData, { recursive: true });
}

const build = spawnSync(process.execPath, [next, "build", "--analyze"], {
  cwd: root,
  env: {
    ...process.env,
    GITHUB_PAGES: "true",
    NEXT_PUBLIC_APP_URL: "https://missingo01.github.io/room-point",
    NEXT_PUBLIC_BASE_PATH: "/room-point",
    NEXT_PUBLIC_BACKEND_MODE: "mock",
    NEXT_PUBLIC_API_BASE_URL: "",
    NEXT_PUBLIC_SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
  },
  stdio: "inherit",
});

if (build.error) console.error(build.error.message);
process.exitCode = build.status ?? 1;
