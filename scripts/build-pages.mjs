import { spawnSync } from "node:child_process";
import { existsSync, realpathSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { browserPublicKey } from "../src/lib/backend/public-key.ts";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const next = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const mode = process.env.NEXT_PUBLIC_BACKEND_MODE || "mock";
if (!["mock", "staging", "production"].includes(mode)) throw new Error("Choose mock, staging or production explicitly.");
if (mode !== "mock") {
  const api = new URL(process.env.NEXT_PUBLIC_API_BASE_URL || "");
  const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(project.hostname);
  const expected = mode === "production" ? "xlixjbcuvlpkdjdysqaw.supabase.co" : "ggoqxphkqmivoikxolgt.supabase.co";
  if ((!local && project.hostname !== expected) || (mode === "production" && local) || api.origin !== project.origin
    || api.pathname !== "/functions/v1/api" || api.search || api.hash || api.username || api.password
    || project.pathname !== "/" || project.search || project.hash || project.username || project.password
    || (!local && (api.protocol !== "https:" || project.protocol !== "https:"))
    || !browserPublicKey(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "",project.href)) throw new Error("Pages API configuration must use the selected isolated project and a browser-safe key.");
}
if(![undefined,"false","true"].includes(process.env.NEXT_PUBLIC_ENABLE_REAL_LOGIN))throw new Error("Use an explicit true/false login build gate.");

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
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "https://missingo01.github.io/room-point",
    NEXT_PUBLIC_BASE_PATH: "/room-point",
    NEXT_PUBLIC_BACKEND_MODE: mode,
    NEXT_PUBLIC_API_BASE_URL: mode === "mock" ? "" : process.env.NEXT_PUBLIC_API_BASE_URL,
    NEXT_PUBLIC_SUPABASE_URL: mode === "mock" ? "" : process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: mode === "mock" ? "" : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_ENABLE_REAL_LOGIN: mode === "mock" ? "false" : process.env.NEXT_PUBLIC_ENABLE_REAL_LOGIN || "false",
  },
  stdio: "inherit",
});

if (build.error) console.error(build.error.message);
process.exitCode = build.status ?? 1;
