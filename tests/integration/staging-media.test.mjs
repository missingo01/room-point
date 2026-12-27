// Explicit operator-only hosted rehearsal. Never runs from ordinary test scripts.
import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { ImageMagick, MagickFormat } from "@imagemagick/magick-wasm";
import { initFixtureCodec, syntheticImage, jpegWithExif } from "./media-fixtures.mjs";
import { cleanupMedia } from "../../supabase/functions/_shared/media/cleanup.ts";

const ref = "ggoqxphkqmivoikxolgt", base = `https://${ref}.supabase.co`;
test("operator-approved disabled-login staging media acceptance", { timeout: 600000 }, async t => {
  assert.equal(process.env.ROOM_POINT_MEDIA_STAGING_REHEARSAL, ref, "This rehearsal requires explicit fixed staging selection");
  const values = [], visit = v => { if (typeof v === "string") values.push(v); else if (v && typeof v === "object") Object.values(v).forEach(visit); };
  visit(JSON.parse(process.env.ROOM_POINT_STAGING_OPERATOR_KEYS || "null"));
  const service = values.find(v => { try { return JSON.parse(Buffer.from(v.split(".")[1], "base64url")).role === "service_role"; } catch { return false; } });
  const key = values.find(v => v.startsWith("sb_publishable_")); assert.ok(service && key);
  const workerSecret=process.env.ROOM_POINT_STAGING_RETENTION_SECRET;assert.match(workerSecret||"",/^[A-F0-9]{64}$/);
  const opt = { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(30000)}) } }, admin = createClient(base, service, opt);
  const users = {}, listings = [], paths = [], rawPaths = [];
  const prefix = "stage42-hosted-" + crypto.randomUUID(); let benchmarkCount = 0;
  function query(sql, write = false) {
    const text = write ? "begin;set local role postgres;" + sql + ";commit;select true as ok;" : sql;
    const r = spawnSync("pwsh", ["-NoProfile", "-Command", "$input | npx --yes supabase@3.8.0 --agent yes db query --remote=ggoqxphkqmivoikxolgt --yes --output-format json"],
      { input: text, encoding: "utf8", timeout: 40000 });
    assert.equal(r.error, undefined); assert.equal(r.status, 0, "Staging operator SQL failed: " + r.stderr);
    return JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))).rows;
  }
  async function settings() {
    const s = await (await fetch(base + "/auth/v1/settings", { headers: { apikey: key } })).json();
    assert.equal(s.disable_signup, true); assert.equal(s.external.email, false); assert.equal(s.external.google, false);
  }
  async function rpc(n, p) { const r = await admin.rpc(n, p); assert.equal(r.error, null, JSON.stringify(r.error)); return r.data; }
  async function api(who, path, method = "GET", body, headers = {}) {
    const r = await fetch(base + "/functions/v1/api/v1/" + path, { method, headers: { apikey: key,
      "Content-Type": "application/json", ...(who ? { Authorization: "Bearer " + users[who].token } : {}), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(120000) });
    return { status: r.status, headers: r.headers, body: await r.json() };
  }
  async function variant(who, id, name, expected = 200) {
    const r = await api(who, `media/${id}?variant=${name}`); assert.equal(r.status, expected, r.body.error?.code || "Unexpected media visibility response");
    assert.equal(r.headers.get("cache-control"), "private, no-store"); if (expected !== 200) return;
    const u = new URL(r.body.data.url); assert.equal(u.origin, base); assert.equal(r.body.data.expires_in, 60);
    const actual = await fetch(u); assert.equal(actual.status, 200); const bytes = new Uint8Array(await actual.arrayBuffer());
    ImageMagick.read(bytes, MagickFormat.Jpeg, image => {
      assert.ok(Math.max(image.width,image.height) <= (name === "display" ? 1280 : 320));
      for (const p of ["exif","icc","xmp","iptc"]) assert.equal(image.hasProfile(p), false);
    });
    assert.equal(new TextDecoder().decode(bytes).includes("PRIVATE_METADATA_CANARY"), false);
  }
  function versions(s) { return { listing_version: s.listing_version, revision_version: s.revision_version }; }
  async function draft() {
    const locations = await admin.from("localities").select("id,city_id").eq("name", "Daurli").single(); assert.equal(locations.error, null);
    const snapshot = { title: "Synthetic hosted media acceptance", description: "Synthetic media fixture only; removed after protected staging acceptance.",
      kind: "residential", category: "pg", city_id: locations.data.city_id, locality_id: locations.data.id,
      monthly_rent: 5000, security_deposit: 0, occupancy: "Single", amenities: [], house_rules: [], availability: "available_now", authorization_attested: true };
    const c = await rpc("create_listing_draft", { p_actor_id: users.owner.id, p_slug: prefix + "-" + listings.length, p_snapshot: snapshot }); listings.push(c.id);
    const r = await rpc("transition_listing", { p_actor_id: users.owner.id, p_listing_id: c.id, p_expected_version: c.version, p_action: "save_revision", p_snapshot: snapshot });
    return { listing: c.id, revision: r.revision_id, listing_version: r.version, revision_version: r.revision_version };
  }
  async function upload(state, format, slot, malformed = false) {
    const bytes = malformed ? new TextEncoder().encode("<svg><script>invalid()</script></svg>") :
      format === "jpeg" ? jpegWithExif(syntheticImage(format, 640, 480, { profile: true })) : syntheticImage(format);
    const body = { ...versions(state), mime_type: "image/" + format, extension: format === "jpeg" ? "jpg" : format, byte_size: bytes.length, sort_order: slot };
    const path = `owner/revisions/${state.revision}/media-uploads`, idem = crypto.randomUUID();
    assert.equal((await api("other", path, "POST", body, { "idempotency-key": crypto.randomUUID() })).status, 403);
    const r = await api("owner", path, "POST", body, { "idempotency-key": idem }); assert.equal(r.status, 201, JSON.stringify(r.body));
    const ticket = r.body.data; Object.assign(state, versions(ticket)); rawPaths.push(ticket.upload.path);
    assert.equal(new URL(ticket.upload.url).origin, base);
    assert.equal((await api("owner", path, "POST", body, { "idempotency-key": idem })).body.data.id, ticket.id);
    assert.ok((await users.other.sdk.storage.from("listing-media-quarantine").upload(ticket.upload.path, bytes, { contentType: "image/" + format })).error);
    assert.equal((await users.owner.sdk.storage.from("listing-media-quarantine").upload(ticket.upload.path, bytes, { contentType: "image/" + format, cacheControl: "0", upsert: false })).error, null);
    assert.ok((await users.owner.sdk.storage.from("listing-media-quarantine").download(ticket.upload.path)).error);
    const f = await api("owner", `owner/media-uploads/${ticket.id}/finalize`, "POST", versions(state));
    assert.equal(f.status, malformed ? 422 : 200, JSON.stringify(f.body));
    if (malformed) { assert.equal((await api("owner", `owner/media-uploads/${ticket.id}`)).body.data.status,"failed"); return ticket.id; }
    Object.assign(state, versions(f.body.data));
    assert.equal((await api("owner", `owner/media-uploads/${ticket.id}/finalize`, "POST", versions(state))).status, 200);
    const v = await admin.from("media_variants").select("storage_path").eq("media_id", ticket.id); assert.equal(v.error, null); assert.equal(v.data.length,2);
    paths.push(...v.data.map(x => x.storage_path));
    assert.ok((await users.owner.sdk.storage.from("listing-media-quarantine").upload(ticket.upload.path, bytes, { contentType: "image/" + format })).error);
    await variant("owner",ticket.id,"display"); await variant("moderator",ticket.id,"thumbnail"); await variant(null,ticket.id,"display",404);
    return ticket.id;
  }
  await settings();
  const before = query("select (select count(*) from auth.users) users,(select count(*) from public.listings) listings,(select count(*) from storage.objects) objects,(select uploads_enabled from public.media_capacity where id) uploads_enabled;")[0];
  assert.equal(before.users,1); assert.equal(before.listings,2); assert.equal(before.objects,0); assert.equal(before.uploads_enabled,false);
  try {
    await initFixtureCodec();
    await t.test("hosted Free worker boundaries and actual isolate retirement", async () => {
      const workers = new Set();
      for (const [format,w,h,depth] of [["jpeg",4096,1024,8],["png",2048,2048,16],["webp",1024,4096,8],["jpeg",4096,1024,8]]) {
        const body=syntheticImage(format,w,h,{depth}),signal=AbortSignal.timeout(30000);let r,result;
        for(let attempt=0;attempt<8;attempt++){
          r = await fetch(base + "/functions/v1/media-processor/benchmark", { method:"POST", headers:{apikey:service,Authorization:"Bearer "+service,"x-media-processor-secret":workerSecret,"Content-Type":"image/"+format},body,signal });
          result=await r.json();
          if(r.status!==409||result.error?.code!=="MEDIA_BUSY"||attempt===7)break;
          await new Promise(resolve=>setTimeout(resolve,150));
        }
        assert.equal(r.status,200,JSON.stringify(result)); assert.ok(result.elapsed_ms<2000, "Cold single-thread processor wall bound exceeds CPU budget");
        assert.ok(result.memory.heapTotal+result.memory.external<268435456);
        assert.ok(result.worker_id&&!workers.has(result.worker_id)); workers.add(result.worker_id);
        benchmarkCount++;
        console.log("Hosted media benchmark "+JSON.stringify({format,width:w,height:h,depth,...result}));
      }
    });
    // A failing subtest is recorded by node:test but doesn't throw into its parent.
    // Require every benchmark again through an explicit completion counter before opening the gate.
    assert.equal(benchmarkCount,4,"Every hosted benchmark must pass before opening the synthetic upload gate");
    for (const name of ["owner","other","moderator"]) {
      const email=`${prefix}-${name}@example.test`;
      const c=await admin.auth.admin.createUser({email,email_confirm:true,user_metadata:{account_type:name==="moderator"?"student":"owner",full_name:"Synthetic staging "+name}});
      assert.equal(c.error,null); const sdk=createClient(base,key,opt); users[name]={id:c.data.user.id,sdk};
      const link=await admin.auth.admin.generateLink({type:"magiclink",email}); assert.equal(link.error,null);
      const v=await sdk.auth.verifyOtp({token_hash:link.data.properties.hashed_token,type:"magiclink"}); assert.equal(v.error,null); users[name].token=v.data.session.access_token;
    }
    query(`select private.grant_staff_membership('${users.moderator.id}','moderator',null,'Synthetic hosted media acceptance','TEST-STAGE42-HOSTED');
      update public.media_capacity set uploads_enabled=true where id`,true);
    await t.test("all three formats complete private upload, independent moderation, public display and revocation",async()=>{
      const s=await draft(), ids=[]; for(const [slot,format] of ["jpeg","png","webp"].entries()) ids.push(await upload(s,format,slot));
      let r=await rpc("transition_listing",{p_actor_id:users.owner.id,p_listing_id:s.listing,p_expected_version:s.listing_version,p_revision_id:s.revision,p_expected_revision_version:s.revision_version,p_action:"submit"});
      for(const id of ids) await variant(null,id,"display",404);
      r=await rpc("transition_listing",{p_actor_id:users.moderator.id,p_listing_id:s.listing,p_expected_version:r.version,p_revision_id:s.revision,p_expected_revision_version:r.revision_version,p_action:"approve"});
      for(const id of ids){await variant(null,id,"display");await variant(null,id,"thumbnail");}
      await rpc("transition_listing",{p_actor_id:users.moderator.id,p_listing_id:s.listing,p_expected_version:r.version,p_action:"hide",p_reason:"Synthetic hosted revocation rehearsal"});
      for(const id of ids)await variant(null,id,"display",404);
    });
    await t.test("invalid raw bytes fail closed and protected Storage cleanup removes them",async()=>{
      const s=await draft(); const id=await upload(s,"jpeg",0,true);
      const cleaned=await cleanupMedia(admin);assert.equal(cleaned.retry,0);assert.ok(cleaned.deleted>=1);
      assert.equal((await api("owner",`owner/media-uploads/${id}`)).body.data.status,"failed");
    });
  } finally {
    // Close the temporary gate before fixture cleanup, including after a failed test.
    query("update public.media_capacity set uploads_enabled=false where id",true);
    if(rawPaths.length){const r=await admin.storage.from("listing-media-quarantine").remove(rawPaths);assert.equal(r.error,null);}
    if(paths.length){const r=await admin.storage.from("listing-media").remove(paths);assert.equal(r.error,null);}
    // Include outputs from an invocation whose HTTP result was lost before it
    // could populate paths. Only these newly created synthetic owners qualify.
    for(const u of Object.values(users)){
      assert.match(u.id,/^[0-9a-f-]{36}$/);
      const leftovers=query(`select bucket_id,name from storage.objects where bucket_id in('listing-media','listing-media-quarantine') and name like '${u.id}/%'`);
      for(const bucket of ['listing-media','listing-media-quarantine']){
        const names=leftovers.filter(o=>o.bucket_id===bucket).map(o=>o.name);
        if(names.length){const r=await admin.storage.from(bucket).remove(names);assert.equal(r.error,null);}
      }
    }
    for(const id of listings)query(`delete from public.listings where id='${id}'`,true);
    for(const u of Object.values(users)){await u.sdk.auth.dispose();const d=await admin.auth.admin.deleteUser(u.id);assert.equal(d.error,null);}
    await settings(); const after=query("select (select count(*) from auth.users) users,(select count(*) from public.listings) listings,(select count(*) from storage.objects) objects,(select uploads_enabled from public.media_capacity where id) uploads_enabled;")[0];
    assert.deepEqual(after,before); await admin.auth.dispose();console.log("Hosted synthetic fixtures removed; Auth still disabled and upload gate closed.");
  }
});
