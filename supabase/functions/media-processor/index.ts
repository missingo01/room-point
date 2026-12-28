import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { initializeImageMagick } from "@imagemagick/magick-wasm";
import { constrainDecoder, normalizePhoto } from "../_shared/media/normalize.ts";
import { boundedBytes } from "../_shared/media/io.ts";
import { inspectImage, MediaError, mediaPolicy, sha256 } from "../_shared/media/policy.ts";
import { correlationId } from "../_shared/audit-history.ts";

const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const workerSecret = Deno.env.get("RETENTION_CRON_SECRET");
const base = Deno.env.get("SUPABASE_URL")!;
let initialized: Promise<void> | undefined;
let busy = false;
function json(status: number, data: unknown) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
async function init() {
  initialized ||= (async () => {
    const bytes = await Deno.readFile(new URL("./vendor/magick.wasm", import.meta.url));
    if (await sha256(bytes) !== "c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157") throw new MediaError("MEDIA_PROCESSOR_INTEGRITY_FAILED");
    await initializeImageMagick(bytes); constrainDecoder();
  })();
  await initialized;
}
// Service-only endpoint. No raw file/path/actor supplied by a browser is used.
const workerId = crypto.randomUUID();
Deno.serve(async request => {
  if (request.method !== "POST" || !service || !workerSecret || request.headers.get("x-media-processor-secret") !== workerSecret) return json(404, { error: "not found" });
  if (busy) return json(409, { error: { code: "MEDIA_BUSY" } });
  const admin = createClient(base, service, { auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-request-id": correlationId(request.headers.get("x-request-id")) },
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(20000) }) } });
  busy = true;
  let id: string | undefined, lease: string | undefined;
  try {
    if (new URL(request.url).pathname.endsWith("/benchmark")) {
      const mime = request.headers.get("content-type") || "";
      const input = await boundedBytes(request.body, mediaPolicy.maxInput);
      inspectImage(input, mime);
      const start = performance.now(); await init();
      const result = await normalizePhoto(input, mime);
      return json(200, { policy_version: mediaPolicy.version, worker_id: workerId, elapsed_ms: performance.now() - start,
        memory: Deno.memoryUsage(), display: { byte_size: result.display.bytes.length, width: result.display.width, height: result.display.height },
        thumbnail: { byte_size: result.thumbnail.bytes.length, width: result.thumbnail.width, height: result.thumbnail.height } });
    }
    const input = JSON.parse(new TextDecoder().decode(await boundedBytes(request.body, 1024)));
    id = input.id; lease = input.lease_id;
    if (typeof id !== "string" || typeof lease !== "string" || !/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(lease)) throw new MediaError("MEDIA_INPUT_INVALID");
    const context = await admin.rpc("media_processing_context", { p_upload: id, p_lease: lease });
    if (context.error || !context.data) return json(409, { error: { code: "MEDIA_BUSY" } });
    const u = context.data;
    const response = await fetch(`${base}/storage/v1/object/authenticated/listing-media-quarantine/${u.raw_path}`, {
      headers: { Authorization: `Bearer ${service}`, apikey: service }, signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new MediaError("MEDIA_SOURCE_NOT_READY");
    const bytes = await boundedBytes(response.body, mediaPolicy.maxInput);
    if (bytes.length !== u.declared_size) throw new MediaError("MEDIA_INPUT_INVALID");
    inspectImage(bytes, u.mime_type); await init();
    const processed = await normalizePhoto(bytes, u.mime_type);
    for (const [variant, path] of [["display", u.display_path], ["thumbnail", u.thumbnail_path]] as const) {
      const saved = await admin.storage.from("listing-media").upload(path, processed[variant].bytes,
        { contentType: "image/jpeg", cacheControl: "0", upsert: false });
      if (saved.error) throw new MediaError("MEDIA_STORAGE_FAILED");
    }
    const facts = (variant: "display" | "thumbnail") => ({ width: processed[variant].width, height: processed[variant].height,
      byte_size: processed[variant].bytes.length, checksum: processed[variant].checksum });
    const completed = await admin.rpc("complete_media_processing", { p_upload: id, p_lease: lease,
      p_display: facts("display"), p_thumbnail: facts("thumbnail") });
    if (completed.error) throw new MediaError("MEDIA_FINALIZATION_FAILED");
    const removed = await admin.storage.from("listing-media-quarantine").remove([u.raw_path]);
    if (removed.error) console.warn("media.raw_cleanup_pending", { id });
    return json(200, { data: completed.data });
  } catch (error) {
    const code = error instanceof MediaError ? error.code : "MEDIA_PROCESSING_FAILED";
    if (id && lease) await admin.rpc("fail_media_processing", { p_upload: id, p_lease: lease, p_code: code });
    console.warn("media.processing_failed", { id, code });
    return json(422, { error: { code } });
  } finally {
    // CPU is cumulative per hosted worker. Drain this response and retire the
    // listener after one authorized job, so another image cannot spend the
    // remaining budget of a reused decoder isolate. Concurrent calls fail busy.
    // Deno.exit is mocked and serve().shutdown() only closes the listener in
    // Supabase's runtime; its pool can then reuse a worker with no listener.
    // A sanitized terminal exception retires the actual isolate after the
    // small JSON response has flushed. The expected code contains no inputs.
    setTimeout(() => { throw new Error("MEDIA_WORKER_RETIRED"); }, 100);
  }
});
