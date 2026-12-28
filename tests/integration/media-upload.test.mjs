import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, basename, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createClient } from "@supabase/supabase-js";
import { authorizationWorkspace } from "./authorization-environment.mjs";
import { initFixtureCodec, syntheticImage, jpegWithExif } from "./media-fixtures.mjs";
import { ImageMagick, MagickFormat } from "@imagemagick/magick-wasm";
import { cleanupMedia } from "../../supabase/functions/_shared/media/cleanup.ts";

const workspaceValue = authorizationWorkspace();
test("staged media through actual Auth, Edge WASM and private Storage", { skip: !workspaceValue, timeout: 240000 }, async t => {
  const workspace = resolve(workspaceValue);
  assert.equal(resolve(workspace, ".."), resolve(tmpdir())); assert.match(basename(workspace), /^room-point-auth-/);
  const project = /^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(readFileSync(join(workspace, "supabase/config.toml"), "utf8"))?.[1];
  assert.ok(project);
  const gateway = process.env.ROOM_POINT_AUTH_TEST_GATEWAY, key = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY;
  const service = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
  assert.match(gateway, /^http:\/\/127\.0\.0\.1:\d+$/); assert.ok(key && service);
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(gateway, service, options), accounts = {}, listings = [];
  const prefix = "media-test-" + crypto.randomUUID(), sources = [], stored = [];
  function sql(statement) {
    const r = spawnSync("docker", ["exec", "-i", "supabase_db_" + project, "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], { input: statement, encoding: "utf8", timeout: 30000 });
    assert.equal(r.error, undefined); assert.equal(r.status, 0, r.stderr); return r.stdout.trim();
  }
  async function rpc(name, params) { const r = await admin.rpc(name, params); assert.equal(r.error, null, JSON.stringify(r.error)); return r.data; }
  async function api(name, path, method = "GET", body, headers = {}) {
    const response = await fetch(gateway + "/functions/v1/api/v1/" + path, { method,
      headers: { apikey: key, "Content-Type": "application/json", ...(name ? { Authorization: "Bearer " + accounts[name].token } : {}), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(120000) });
    return { status: response.status, headers: response.headers, body: await response.json() };
  }
  async function draft() {
    const location = await admin.from("localities").select("id,city_id").eq("name", "Daurli").single(); assert.equal(location.error, null);
    const snapshot = { title: "Synthetic staged media", description: "Synthetic image processing acceptance listing only.", kind: "residential", category: "pg",
      city_id: location.data.city_id, locality_id: location.data.id, monthly_rent: 5000, security_deposit: 0, occupancy: "Single",
      amenities: [], house_rules: [], availability: "available_now", authorization_attested: true };
    const created = await rpc("create_listing_draft", { p_actor_id: accounts.owner.id, p_slug: prefix + "-" + listings.length, p_snapshot: snapshot });
    listings.push(created.id);
    const s = await rpc("transition_listing", { p_actor_id: accounts.owner.id, p_listing_id: created.id, p_expected_version: created.version,
      p_action: "save_revision", p_snapshot: snapshot });
    return { listing: created.id, revision: s.revision_id, listing_version: s.version, revision_version: s.revision_version };
  }
  function versions(state) { return { listing_version: state.listing_version, revision_version: state.revision_version }; }
  async function reserve(state, bytes, mime = "image/jpeg", slot = 0, idem = crypto.randomUUID(), extra = {}) {
    const r = await api("owner", `owner/revisions/${state.revision}/media-uploads`, "POST", {
      ...versions(state), mime_type: mime, extension: mime === "image/jpeg" ? "jpg" : mime.slice(6), byte_size: bytes.length, sort_order: slot, ...extra,
    }, { "idempotency-key": idem });
    if (r.status === 201) { Object.assign(state, versions(r.body.data)); sources.push(r.body.data.upload?.path); }
    return r;
  }
  async function upload(ticket, bytes, mime = "image/jpeg", name = "owner") {
    return accounts[name].sdk.storage.from("listing-media-quarantine").upload(ticket.upload.path, bytes, { contentType: mime, upsert: false, cacheControl: "0" });
  }
  async function final(state, ticket) {
    const r = await api("owner", `owner/media-uploads/${ticket.id}/finalize`, "POST", versions(state));
    // The single-job decoder retires after a 100 ms response drain. Pace
    // independent fixtures without masking a 503 or retrying failed processing.
    await new Promise(resolve => setTimeout(resolve, 200));
    if (r.status === 200) Object.assign(state, versions(r.body.data)); return r;
  }
  async function signed(name, id, variant = "display", expected = 200) {
    const r = await api(name, `media/${id}?variant=${variant}`); assert.equal(r.status, expected, r.body.error?.code || "Unexpected media visibility response");
    assert.equal(r.headers.get("cache-control"), "private, no-store");
    if (expected !== 200) return;
    assert.equal(r.body.data.expires_in, 60);
    const u = new URL(r.body.data.url);
    // Local Supabase's internal service URL differs from its loopback gateway.
    const image = await fetch(gateway + u.pathname + u.search); assert.equal(image.status, 200);
    const bytes = new Uint8Array(await image.arrayBuffer());
    ImageMagick.read(bytes, MagickFormat.Jpeg, image => {
      assert.ok(Math.max(image.width,image.height) <= (variant === "display" ? 1280 : 320));
      assert.equal(image.hasProfile("exif"),false); assert.equal(image.hasProfile("xmp"),false);
    });
    assert.equal(new TextDecoder().decode(bytes).includes("PRIVATE_METADATA_CANARY"), false);
    return bytes;
  }
  try {
    for (const name of ["owner", "other", "student", "moderator"]) {
      const email = `${prefix}-${name}@example.test`, password = "Synthetic-" + crypto.randomUUID() + "-9x!";
      const r = await admin.auth.admin.createUser({ email, password, email_confirm: true,
        user_metadata: { account_type: ["owner", "other"].includes(name) ? "owner" : "student", full_name: "Synthetic media " + name } });
      assert.equal(r.error, null); const sdk = createClient(gateway, key, options);
      const session = await sdk.auth.signInWithPassword({ email, password }); assert.equal(session.error, null);
      accounts[name] = { id: r.data.user.id, token: session.data.session.access_token, sdk };
    }
    sql(`select private.grant_staff_membership('${accounts.moderator.id}','moderator',null,'Synthetic media acceptance','TEST-MEDIA');
      update public.media_capacity set uploads_enabled=true,byte_limit=50000000,last_cleanup_at=now() where id;`);
    await initFixtureCodec();
    const bytes = jpegWithExif(syntheticImage("jpeg", 640, 480)); let state = await draft(), ticket;
    await t.test("ownership, strict request fields, CAS, idempotency and quarantine capability", async () => {
      const path = `owner/revisions/${state.revision}/media-uploads`;
      assert.equal((await api(null, path, "POST", {})).status, 401);
      assert.equal((await api("student", path, "POST", {})).status, 403);
      assert.equal((await reserve(state, bytes, "image/jpeg", 0, crypto.randomUUID(), { storage_path: "forged/path" })).status, 400);
      const params = { ...versions(state), mime_type: "image/jpeg", extension: "jpg", byte_size: bytes.length, sort_order: 0 };
      assert.equal((await api("other", path, "POST", params, { "idempotency-key": crypto.randomUUID() })).status, 403);
      const idem = crypto.randomUUID(), r = await reserve(state, bytes, "image/jpeg", 0, idem);
      assert.equal(r.status, 201, JSON.stringify(r.body)); ticket = r.body.data;
      assert.ok(Number.isFinite(Date.parse(ticket.expires_at)));
      assert.equal(Number(sql(`select extract(epoch from expires_at-created_at) from public.media_uploads where id='${ticket.id}'`)), 600);
      assert.equal(ticket.upload.upsert, false);
      const replay = await api("owner", path, "POST", params, { "idempotency-key": idem }); assert.equal(replay.body.data.id, ticket.id);
      assert.equal((await api("owner", path, "POST", { ...params, sort_order: 1 }, { "idempotency-key": crypto.randomUUID() })).status, 409);
      assert.ok((await upload(ticket, bytes, "image/jpeg", "other")).error);
      assert.ok((await accounts.owner.sdk.storage.from("listing-media").upload("forged.jpg", bytes, { contentType: "image/jpeg" })).error);
      assert.equal((await upload(ticket, bytes)).error, null);
      assert.ok((await upload(ticket, bytes)).error, "Overwrite must fail");
      assert.ok((await accounts.owner.sdk.storage.from("listing-media-quarantine").download(ticket.upload.path)).error, "Even the owner cannot download raw metadata");
      assert.deepEqual((await accounts.owner.sdk.storage.from("listing-media-quarantine").list(ticket.upload.path.split("/").slice(0, -1).join("/"))).data, []);
      assert.equal((await api(null, `media/${ticket.id}`)).status, 404);
    });
    await t.test("actual worker normalization commits provenance once and revokes raw upload", async () => {
      const r = await final(state, ticket); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.data.status, "ready");
      const audit = JSON.parse(sql(`select jsonb_build_object('actor',actor_id,'role',actor_role,'revision',revision_id,'request',request_id,'version',event_version)
        from public.audit_events where action='media.processed' and target_id='${ticket.id}';`));
      assert.deepEqual(audit, { actor: accounts.owner.id, role: "owner", revision: state.revision, request: r.body.meta.request_id, version: 1 });
      const replay = await final(state, ticket); assert.equal(replay.status, 200); assert.equal(replay.body.data.status, "ready");
      assert.equal(Number(sql(`select count(*) from public.audit_events where action='media.processed' and target_id='${ticket.id}';`)), 1);
      const variants = await admin.from("media_variants").select("*").eq("media_id", ticket.id); assert.equal(variants.error, null); assert.equal(variants.data.length, 2);
      stored.push(...variants.data.map(v => v.storage_path));
      assert.equal(Number(sql(`select count(*) from storage.objects where bucket_id='listing-media-quarantine' and name='${ticket.upload.path}'`)), 0);
      assert.ok((await upload(ticket, bytes)).error, "Consumed reservation cannot recreate deleted raw input");
      assert.equal((await api("other", `owner/media-uploads/${ticket.id}`)).status, 404);
      assert.equal((await api("owner", `owner/media-uploads/${ticket.id}`)).body.data.status, "ready");
      await signed("owner", ticket.id); await signed("moderator", ticket.id, "thumbnail"); await signed(null, ticket.id, "display", 404);
      assert.equal((await api("owner", `media/${ticket.id}?variant=display&width=200`)).status, 400);
      assert.equal((await fetch(gateway + "/functions/v1/media-processor", { method: "POST", headers: { apikey: key, Authorization: "Bearer " + accounts.owner.token } })).status, 404);
      assert.equal((await fetch(gateway + "/functions/v1/media-processor", { method: "POST", headers: { apikey: service, Authorization: "Bearer " + service } })).status, 404,
        "A project service bearer alone is not the private worker credential");
    });
    await t.test("submission and independent moderation expose only validated variants, then revoke issuance", async () => {
      let s = await rpc("transition_listing", { p_actor_id: accounts.owner.id, p_listing_id: state.listing, p_expected_version: state.listing_version,
        p_revision_id: state.revision, p_expected_revision_version: state.revision_version, p_action: "submit" });
      await signed(null, ticket.id, "display", 404);
      s = await rpc("transition_listing", { p_actor_id: accounts.moderator.id, p_listing_id: state.listing, p_expected_version: s.version,
        p_revision_id: state.revision, p_expected_revision_version: s.revision_version, p_action: "approve" });
      await signed(null, ticket.id); await signed(null, ticket.id, "thumbnail");
      assert.equal((await reserve(state, bytes)).status, 409, "Published snapshots are immutable");
      await rpc("transition_listing", { p_actor_id: accounts.moderator.id, p_listing_id: state.listing, p_expected_version: s.version, p_action: "hide", p_reason: "Synthetic revocation rehearsal" });
      await signed(null, ticket.id, "display", 404);
      const publicUrl = gateway + "/storage/v1/object/public/listing-media/" + stored[0]; assert.equal((await fetch(publicUrl)).ok, false);
    });
    await t.test("spoofed actual bytes fail normalization and raw cleanup is physical and repeatable", async () => {
      state = await draft(); const malformed = new TextEncoder().encode("<svg><script>bad()</script></svg>");
      const r = await reserve(state, malformed); assert.equal(r.status, 201); const bad = r.body.data;
      assert.equal((await upload(bad, malformed)).error, null);
      const result = await final(state, bad); assert.equal(result.status, 422, JSON.stringify(result.body));
      assert.equal((await api("owner", `owner/media-uploads/${bad.id}`)).body.data.status, "failed");
      const cleaned = await cleanupMedia(admin); assert.ok(cleaned.deleted >= 1); assert.equal(cleaned.retry, 0);
      assert.equal(Number(sql(`select count(*) from storage.objects where bucket_id='listing-media-quarantine' and name='${bad.upload.path}'`)), 0);
      assert.equal((await cleanupMedia(admin)).retry, 0);
    });
    await t.test("PNG/WebP uploads, draft removal, holds and partial derivative deletion retries", async () => {
      state = await draft(); const media = [];
      for (const [slot, format] of ["png", "webp"].entries()) {
        const source = syntheticImage(format);
        const r = await reserve(state, source, "image/" + format, slot); assert.equal(r.status, 201);
        const item = r.body.data; assert.equal((await upload(item, source, "image/" + format)).error, null);
        assert.equal((await final(state, item)).status, 200);
        const variants = await admin.from("media_variants").select("storage_path").eq("media_id", item.id); assert.equal(variants.error, null);
        stored.push(...variants.data.map(x => x.storage_path)); media.push(item.id);
        await signed("owner", item.id);
      }
      sql(`select private.hold_media('${media[1]}','Synthetic authorized scrubbed evidence hold');`);
      for (const id of media) {
        const r = await api("owner", `owner/media-uploads/${id}/remove`, "POST", versions(state));
        assert.equal(r.status, 200, JSON.stringify(r.body)); Object.assign(state, versions(r.body.data));
        await signed("owner", id, "display", 404);
      }
      sql(`update public.listing_media set retire_at=now()-interval '1 day' where id in('${media[0]}','${media[1]}');`);
      const failed = await cleanupMedia({ rpc: (n, p) => admin.rpc(n, p), storage: { from: bucket => ({
        remove: paths => bucket === "listing-media" ? Promise.resolve({ error: { message: "Synthetic transient failure" } }) : admin.storage.from(bucket).remove(paths),
      }) } });
      assert.equal(failed.retry, 2, "both non-held derivative keys remain durable retry work");
      assert.equal((await cleanupMedia(admin)).deleted, 2);
      const count = id => Number(sql(`select count(*) from storage.objects o join public.media_variants v on v.storage_path=o.name where v.media_id='${id}' and o.bucket_id='listing-media'`));
      assert.equal(count(media[0]), 0); assert.equal(count(media[1]), 2, "a hold preserves both scrubbed variants");
      sql(`update public.media_holds set released_at=now() where media_id='${media[1]}';`);
      assert.equal((await cleanupMedia(admin)).deleted, 2); assert.equal(count(media[1]), 0);
      assert.equal((await cleanupMedia(admin)).retry, 0);
    });
    await t.test("real Edge boundary benchmark covers each allowed format and repeated worker use", async () => {
      const workers = new Set();
      for (const [format, width, height, depth] of [["jpeg", 4096, 1024, 8], ["png", 2048, 2048, 16], ["webp", 1024, 4096, 8], ["jpeg", 4096, 1024, 8]]) {
        const body = syntheticImage(format, width, height, { depth });
        let response, result;
        const signal=AbortSignal.timeout(30000);
        for(let attempt=0;attempt<8;attempt++){
          response = await fetch(gateway + "/functions/v1/media-processor/benchmark", { method: "POST",
            headers: { apikey: service, Authorization: "Bearer " + service, "x-media-processor-secret": process.env.ROOM_POINT_AUTH_TEST_MEDIA_SECRET, "Content-Type": "image/" + format }, body, signal });
          result=await response.json();
          if(response.status!==409||result.error?.code!=="MEDIA_BUSY"||attempt===7)break;
          await new Promise(resolve=>setTimeout(resolve,150));
        }
        assert.equal(response.status, 200, JSON.stringify(result));
        assert.ok(result.memory.heapTotal + result.memory.external < 268435456, "Accounted heap/external memory must fit the runtime limit");
        assert.ok(result.elapsed_ms < 2000, "Cold initialization plus single-thread processing must fit the CPU upper bound");
        assert.ok(result.worker_id && !workers.has(result.worker_id), "Each job must retire its decoder worker"); workers.add(result.worker_id);
        console.log("Edge media benchmark " + JSON.stringify({ format, width, height, depth, ...result }));
        // The one-job decoder retires its listener 100 ms after replying.
        // Sequential independent jobs must let it drain, as finalize fixtures do.
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    });
  } finally {
    const rawPaths = sources.filter(Boolean); if (rawPaths.length) await admin.storage.from("listing-media-quarantine").remove(rawPaths);
    if (stored.length) await admin.storage.from("listing-media").remove(stored);
    for (const id of listings) sql(`delete from public.media_holds where media_id in(select id from public.listing_media where listing_id='${id}'); delete from public.listings where id='${id}';`);
    for (const account of Object.values(accounts)) { await account.sdk.auth.dispose(); await admin.auth.admin.deleteUser(account.id); }
    await admin.auth.dispose();
  }
});
