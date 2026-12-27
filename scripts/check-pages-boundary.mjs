import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const clientChunkPrefix = "[client-fs]/room-point/_next/static/chunks/";
const privateModule = /^\[project\]\/(?:src\/server\/|supabase\/|scripts\/|tests\/|pages\/api\/|app\/api\/)/;
const routeHandler = /^\[project\]\/app\/(?:.*\/)?route\.[cm]?[jt]sx?$/;
const privateDependency = /^\[(?:project|externals)\]\/(?:node:|(?:node_modules\/)?(?:server-only|pg|postgres|@prisma\/client|@imagemagick\/magick-wasm)(?:\/|$))/;
const privateArtifact = /^(?:api|supabase|src\/server|_next\/server|\.next\/server)\/|\.(?:[cm]?ts|tsx|sql)$/i;

export function verifyPagesBoundary(graph, artifactFiles) {
  const analyzedChunks = new Set();
  const projectModules = new Set();
  const violations = new Set();
  let completeGraph = false;

  for (const line of graph.trim().split(/\r?\n/)) {
    const record = JSON.parse(line);
    if (record.type === "meta") {
      completeGraph = record.schema_version === 1 && record.route_count > 0 &&
        record.route_count === record.selected_routes;
    }
    if (record.type === "module") {
      const path = record.path.replaceAll("\\", "/");
      if (path.startsWith("[project]/app/")) projectModules.add(path);
      if (privateModule.test(path) || routeHandler.test(path)) violations.add(path);
    }
    if (record.type === "output" && record.filename.startsWith(clientChunkPrefix)) {
      analyzedChunks.add(record.filename.slice(clientChunkPrefix.length));
      for (const identity of record.modules) {
        const path = identity.split(" [", 1)[0].replaceAll("\\", "/");
        if (privateDependency.test(path)) violations.add(path);
      }
    }
  }

  if (!completeGraph || !projectModules.size || !analyzedChunks.size) {
    throw new Error("The Turbopack export is missing a complete Pages module graph.");
  }

  const exportedChunks = new Set();
  for (const file of artifactFiles) {
    if (privateArtifact.test(file)) violations.add(`out/${file}`);
    if (file.startsWith("_next/static/chunks/")) {
      exportedChunks.add(file.slice("_next/static/chunks/".length));
    }
  }

  if (!exportedChunks.isSubsetOf(analyzedChunks) || !analyzedChunks.isSubsetOf(exportedChunks)) {
    throw new Error("The Turbopack browser chunk inventory differs from the Pages export.");
  }
  if (violations.size) {
    throw new Error(`Server-only code in the Pages build:\n${[...violations].sort().join("\n")}`);
  }

  return analyzedChunks.size;
}

function checkBuild() {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const next = join(root, "node_modules/next/dist/bin/next");
  const out = join(root, "out");
  const metadataPath = join(root, ".next/diagnostics/analyze/data/metadata.json");
  const { name: snapshot } = JSON.parse(readFileSync(metadataPath, "utf8"));
  const graph = execFileSync(process.execPath, [
    next, "analyze", "export", "--dist-dir", ".next", "--snapshot", snapshot,
  ], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const files = readdirSync(out, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(out, join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
  if (!files.includes("index.html")) throw new Error("The Pages export is missing index.html.");

  const chunks = verifyPagesBoundary(graph, files);
  console.log(`Pages boundary check passed for ${chunks} browser chunks and ${files.length} exported files.`);
}

if (import.meta.main) {
  try {
    checkBuild();
  } catch (error) {
    console.error(`Pages boundary check failed: ${error.message}`);
    process.exitCode = 1;
  }
}
