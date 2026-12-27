import assert from "node:assert/strict";
import test from "node:test";
import { verifyPagesBoundary } from "../../scripts/check-pages-boundary.mjs";

const metadata = { type: "meta", schema_version: 1, route_count: 2, selected_routes: 2 };
const page = { type: "module", path: "[project]/app/page.tsx" };
const browser = {
  type: "output",
  filename: "[client-fs]/room-point/_next/static/chunks/client.js",
  modules: ["[project]/node_modules/@supabase/functions-js/dist/module/FunctionsClient.js [app-client]"],
};
const exportFiles = ["index.html", "_next/static/chunks/client.js"];
const graph = (...rows) => rows.map((row) => JSON.stringify(row)).join("\n");

test("accepts the matching browser export and public Supabase SDK", () => {
  assert.equal(verifyPagesBoundary(graph(metadata, page, browser), exportFiles), 1);
});

test("rejects a backend module in the frontend graph and a Next.js route handler", () => {
  for (const path of ["[project]\\src\\server\\db.ts", "[project]/supabase/functions/api/index.ts", "[project]/app/(public)/probe/route.ts"]) {
    assert.throws(
      () => verifyPagesBoundary(graph(metadata, page, browser, { type: "module", path }), exportFiles),
      /Server-only code/,
    );
  }
});

test("rejects a database package in browser output", () => {
  const output = { ...browser, modules: ["[project]/node_modules/pg/lib/index.js [app-client]"] };
  assert.throws(() => verifyPagesBoundary(graph(metadata, page, output), exportFiles), /Server-only code/);
});

test("rejects the server media decoder in browser output", () => {
  const output = { ...browser, modules: ["[project]/node_modules/@imagemagick/magick-wasm/dist/index.js [app-client]"] };
  assert.throws(() => verifyPagesBoundary(graph(metadata, page, output), exportFiles), /Server-only code/);
});

test("rejects a backend artifact copied into the static export", () => {
  assert.throws(
    () => verifyPagesBoundary(graph(metadata, page, browser), [...exportFiles, "fixtures/schema.sql"]),
    /out\/fixtures\/schema\.sql/,
  );
});

test("rejects partial analysis and browser files absent from the graph", () => {
  const partial = graph({ ...metadata, selected_routes: 1 }, page, browser);
  assert.throws(() => verifyPagesBoundary(partial, exportFiles), /complete Pages module graph/);
  assert.throws(
    () => verifyPagesBoundary(graph(metadata, page, browser), [...exportFiles, "_next/static/chunks/unknown.js"]),
    /chunk inventory differs/,
  );
});
