// Build-process instrumentation only. Never imported by a frontend module.
import { appendFileSync } from "node:fs";
const original = globalThis.fetch;
globalThis.fetch = function(input, init) {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (url.hostname.endsWith("supabase.co")) {
    if (process.env.ROOM_POINT_DISCOVERY_BUILD_PROBE) appendFileSync(process.env.ROOM_POINT_DISCOVERY_BUILD_PROBE, "Unexpected backend read at build time\n");
    return Promise.reject(new Error("Public API reads must run in the browser, not during static export."));
  }
  return original(input, init);
};
