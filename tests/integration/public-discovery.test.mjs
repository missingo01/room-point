import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { authorizationWorkspace } from "./authorization-environment.mjs";

const gateway = process.env.ROOM_POINT_AUTH_TEST_GATEWAY, key = process.env.ROOM_POINT_AUTH_TEST_ANON_KEY, service = process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
assert.match(gateway || "", /^http:\/\/127\.0\.0\.1:\d+$/); assert.ok(key && service);
const workspaceValue = authorizationWorkspace();
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

test("Stage 6.1 public discovery with actual Data API and Edge, synthetic disposable fixtures", { skip: !workspaceValue, timeout: 150000 }, async t => {
  const workspace = resolve(workspaceValue);
  assert.equal(resolve(workspace, ".."), resolve(tmpdir())); assert.match(basename(workspace), /^room-point-auth-/);
  const config = readFileSync(join(workspace, "supabase/config.toml"), "utf8"), project = /^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(config)?.[1];
  assert.ok(project && config.includes("port = " + new URL(gateway).port));
  function sql(statement) {
    const r = spawnSync("docker", ["exec", "-i", "supabase_db_" + project, "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], { input: statement, encoding: "utf8", timeout: 25000 });
    assert.equal(r.error, undefined); assert.equal(r.status, 0, r.stderr); return r.stdout.trim();
  }
  const admin = createClient(gateway, service, options), accounts = {}, fixtures = [];
  const cityId = crypto.randomUUID(), localityId = crypto.randomUUID(), cityName = "Méerut " + crypto.randomUUID();
  const helper = ["domain", "moderation", "discovery"].map(n => readFileSync(`supabase/tests/helpers/${n}.inc`, "utf8")).join("\n");
  const reviewer = "e1300000-0000-4000-8000-000000000099";
  const inventory = () => sql(`select jsonb_build_object('users',(select count(*) from auth.users),'profiles',(select count(*) from public.profiles),
    'reviewer',exists(select 1 from auth.users where id='${reviewer}'),'staff',(select count(*) from public.staff_memberships),
    'listings',(select count(*) from public.listings),'cities',(select count(*) from public.cities),'localities',(select count(*) from public.localities),
    'objects',(select count(*) from storage.objects),'uploads',(select count(*) from public.media_uploads),'variants',(select count(*) from public.media_variants),
    'gate',(select uploads_enabled from public.media_capacity where id))::text;`);
  const baseline = inventory();
  assert.equal(JSON.parse(baseline).gate, false);
  async function request(path = "listings", authorization) {
    const headers = { apikey: key, Origin: "http://localhost:3001" }; if (authorization) headers.Authorization = authorization;
    const r = await fetch(gateway + "/functions/v1/api/v1/" + path, { headers, signal: AbortSignal.timeout(25000) });
    assert.equal(r.headers.get("cache-control"), "no-store");
    return { status: r.status, payload: await r.json() };
  }
  function fixture(overrides = {}, published = true, slug = "discovery-edge-" + crypto.randomUUID(), time = "2026-12-29T04:30:00.123456Z") {
    const id = sql(helper + `select pg_temp.discovery_fixture('${accounts.owner.id}','${slug}',${"'" + JSON.stringify(overrides).replaceAll("'", "''") + "'"}::jsonb,${published},'${time}');`);
    const f = JSON.parse(sql(`select jsonb_build_object('id',id,'slug',slug,'rent',monthly_rent,'kind',kind)::text from public.listings where id='${id}';`));
    fixtures.push(f); return f;
  }
  async function pages(sort) {
    let query = new URLSearchParams({ city_id: cityId, limit: "2", sort }), all = [], first = true;
    for (let i = 0; i < 10; i++) {
      const r = await request("listings?" + query); assert.equal(r.status, 200);
      assert.equal(r.payload.meta.limit, 2); all.push(...r.payload.data);
      if (first) { assert.ok(r.payload.meta.has_more); first = false; }
      if (!r.payload.meta.has_more) { assert.equal(r.payload.meta.next_cursor, null); break; }
      assert.ok(r.payload.meta.next_cursor); query.set("cursor", r.payload.meta.next_cursor);
    }
    assert.equal(new Set(all.map(f => f.id)).size, all.length); return all;
  }
  try {
    const password = "Synthetic-" + crypto.randomUUID() + "-8x!";
    for (const actor of ["owner", "student", "moderator"]) {
      const email = "discovery-" + actor + "-" + crypto.randomUUID() + "@example.test";
      const u = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { account_type: actor === "owner" ? "owner" : "student", full_name: "PRIVATE CONTACT CANARY", staff_role: "admin" } });
      assert.equal(u.error, null);
      const sdk = createClient(gateway, key, options), session = await sdk.auth.signInWithPassword({ email, password }); assert.equal(session.error, null);
      accounts[actor] = { id: u.data.user.id, sdk, token: session.data.session.access_token };
    }
    sql(`select private.grant_staff_membership('${accounts.moderator.id}','moderator',null,'Synthetic discovery acceptance','TEST-DISCOVERY');
      insert into public.cities(id,name,state) values('${cityId}','${cityName}','Synthetic');
      insert into public.localities(id,city_id,name) values('${localityId}','${cityId}','Synthetic locality');`);
    const location = { city_id: cityId, locality_id: localityId };
    const a = fixture({ ...location, monthly_rent: 5000 }), b = fixture({ ...location, monthly_rent: 5000, meals: "Meals not included" }),
      c = fixture({ ...location, category: "private_room", monthly_rent: 6000, meals: "Meals available" }),
      d = fixture({ ...location, category: "whole_apartment", monthly_rent: 7000, meals: null });
    const shop = fixture({ ...location, kind: "shop", category: "shop", shop_category: "Stationery", business_hours: "Daytime", meals: null });
    const draft = fixture({ ...location }, false), collision = fixture({}, true, "filters");
    const longSlug = "discovery-long-" + "x".repeat(180), long = fixture({}, true, longSlug);
    const pending = JSON.parse(sql(helper + `select pg_temp.queue_fixture('${accounts.owner.id}','discovery-pending-${crypto.randomUUID()}',now(),'pg',true);`));
    fixtures.push({ id: pending.listing_id });
    sql(`update public.listings set broad_landmark='PRIVATE ADDRESS CANARY',rejection_reason='PRIVATE REVIEW CANARY' where owner_id='${accounts.owner.id}';`);

    await t.test("application CORS allows the configured origin and omits untrusted origins before the local gateway", async () => {
      // Local Kong's own cors plugin overwrites the app header with '*'. Probe
      // the same Edge handler from Kong's network namespace to test app policy.
      for (const origin of ["http://localhost:3001", "https://untrusted.example.test"]) {
        const r = spawnSync("docker", ["exec", "supabase_kong_" + project, "wget", "-S", "-O", "/dev/null", "--header=Origin: " + origin,
          "http://supabase_edge_runtime_" + project + ":8081/api/v1/listings"], { encoding: "utf8", timeout: 25000 });
        assert.equal(r.error, undefined); assert.equal(r.status, 0, r.stderr);
        const headers = r.stderr;
        assert.match(headers, /HTTP\/1\.1 200/); assert.match(headers, /cache-control: no-store/i);
        const allowed = /access-control-allow-origin:\s*([^\r\n]+)/i.exec(headers)?.[1].trim() ?? null;
        assert.equal(allowed, origin === "http://localhost:3001" ? origin : null);
      }
      // BusyBox wget stops at an error status, before printing its headers.
      const malformed = spawn("docker", ["exec", "-i", "supabase_kong_" + project, "nc", "-w", "5", "supabase_edge_runtime_" + project, "8081"], { timeout: 15000 });
      let output = "", errorOutput = "", writeError;
      malformed.stdout.setEncoding("utf8").on("data", chunk => output += chunk);
      malformed.stderr.setEncoding("utf8").on("data", chunk => errorOutput += chunk);
      malformed.stdin.on("error", error => writeError = error);
      // Keep stdin open until the server response finishes. Closing it on a
      // synchronous exec can terminate BusyBox nc before it reads the response.
      malformed.stdin.write("GET /api/v1/listings/%C3%28 HTTP/1.1\r\nHost: supabase_edge_runtime_" + project + ":8081\r\nOrigin: http://localhost:3001\r\nConnection: close\r\n\r\n");
      const [status] = await once(malformed, "close"); malformed.stdin.destroy();
      assert.equal(writeError, undefined); assert.equal(status, 0, errorOutput);
      const [headers, body] = output.split("\r\n\r\n");
      assert.match(headers, /HTTP\/1\.1 400/); assert.match(headers, /cache-control: no-store/i);
      assert.equal(JSON.parse(body).error.code, "INVALID_DISCOVERY_QUERY");
    });
    await t.test("anonymous, malformed credentials and real roles all receive the same safe public projection", async () => {
      const normal = await request(); assert.equal(normal.status, 200);
      const canonical = normal.payload.data;
      assert.equal(canonical.length, 7); assert.equal(canonical.some(f => f.id === draft.id || f.id === shop.id), false);
      for (const token of ["Bearer not-a-session", "Basic private-canary", ...Object.values(accounts).map(a => "Bearer " + a.token)]) {
        const r = await request("listings", token); assert.equal(r.status, 200); assert.deepEqual(r.payload.data, canonical);
      }
      for (const f of canonical) {
        const detail = await request("listings/" + encodeURIComponent(f.slug)); assert.equal(detail.status, 200); assert.deepEqual(detail.payload.data, f);
        assert.equal(JSON.stringify(f).includes("PRIVATE"), false);
        assert.equal(f.reviewed_for_publication, true); assert.ok(f.approved_photo_ids.length > 0);
        for (const field of ["owner_id", "exact_address", "broad_landmark", "storage_path", "payload", "reviewed_by", "rejection_reason", "report_count"]) assert.equal(Object.hasOwn(f, field), false);
      }
      assert.equal((await request("listings/filters")).payload.data.id, collision.id);
      assert.equal((await request("listings/" + longSlug)).payload.data.id, long.id);
      assert.equal((await request("listings/" + draft.slug)).status, 404);
    });
    await t.test("all browse filters are exact, composable and based on the approved snapshot", async () => {
      for (const [query, ids] of [
        ["city_id=" + cityId, [a.id,b.id,c.id,d.id]], ["city=" + encodeURIComponent(cityName), [a.id,b.id,c.id,d.id]],
        ["locality_id=" + localityId + "&category=pg&min_rent=5000&max_rent=5000&meals=included", [a.id]],
        ["city_id=" + cityId + "&meals=not_included", [b.id]], ["city_id=" + cityId + "&meals=available", [c.id]],
        ["category=whole_apartment&locality=Synthetic+locality", [d.id]], ["category=shop", [shop.id]],
        ["kind=shop&city_id=" + cityId, [shop.id]], ["city=absent", []], ["city=%25", []], ["min_rent=8765", []]]) {
        const r = await request("listings?" + query); assert.equal(r.status, 200); assert.deepEqual(r.payload.data.map(f=>f.id).sort(), ids.sort(), query);
      }
      const visible = (await request()).payload.data.find(f => f.id === pending.listing_id);
      assert.equal(visible.rent, 5000); assert.equal(visible.locality, "Daurli");
    });
    await t.test("shops share the student-only report, actor binding, idempotency and pending privacy boundary", async () => {
      const reportBody={category:"misleading_description",explanation:"PRIVATE_SHOP_REPORT_CANARY",reporter_id:accounts.owner.id};
      const send=async(actor,target,idem)=>{
        const headers={apikey:key,"Content-Type":"application/json","idempotency-key":idem};if(actor)headers.Authorization="Bearer "+accounts[actor].token;
        const r=await fetch(gateway+"/functions/v1/api/v1/listings/"+target+"/reports",{method:"POST",headers,body:JSON.stringify(reportBody),signal:AbortSignal.timeout(25000)});return {status:r.status,payload:await r.json()};
      };
      const idem="shop-report-"+crypto.randomUUID();
      assert.equal((await send(null,shop.id,idem)).status,401);assert.equal((await send("owner",shop.id,idem)).status,403);
      const created=await send("student",shop.id,idem);assert.equal(created.status,201);
      const repeated=await send("student",shop.id,idem);assert.equal(repeated.status,201);assert.deepEqual(repeated.payload.data,created.payload.data);
      const rows=await admin.from("listing_reports").select("id,reporter_id").eq("listing_id",shop.id);assert.equal(rows.error,null);assert.equal(rows.data.length,1);assert.equal(rows.data[0].reporter_id,accounts.student.id);
      const draftShop=fixture({...location,kind:"shop",category:"shop",shop_category:"Stationery",business_hours:"Daytime",meals:null},false);
      assert.ok([404,409].includes((await send("student",draftShop.id,"pending-shop-"+crypto.randomUUID())).status));
      assert.equal((await request("listings/"+draftShop.slug)).status,404);assert.equal(JSON.stringify((await request("listings?kind=shop")).payload).includes("PRIVATE_SHOP_REPORT_CANARY"),false);
    });
    await t.test("three sort keysets retain tied keys with no omissions or duplicates", async () => {
      const recent = await pages("recent"); assert.deepEqual(recent.map(f=>f.id), [a,b,c,d].map(f=>f.id).sort().reverse());
      for (const sort of ["rent_asc", "rent_desc"]) {
        const expected = [a,b,c,d].sort((x,y)=>x.rent-y.rent || x.id.localeCompare(y.id)); if (sort === "rent_desc") expected.reverse();
        assert.deepEqual((await pages(sort)).map(f=>f.id), expected.map(f=>f.id));
      }
      const first = await request("listings?city_id=" + cityId + "&limit=1");
      const cursor = encodeURIComponent(first.payload.meta.next_cursor);
      assert.equal((await request("listings?city_id=" + cityId + "&limit=1&sort=rent_asc&cursor=" + cursor)).status, 400);
      assert.equal((await request("listings?limit=1&cursor=" + cursor)).status, 400);
      const inserted = fixture({ ...location }, true, "discovery-newer-" + crypto.randomUUID(), "2026-12-30T00:00:00Z");
      const next = await request("listings?city_id=" + cityId + "&limit=50&cursor=" + cursor);
      assert.equal(next.status, 200); assert.equal(next.payload.data.length, 3);
      assert.equal(next.payload.data.some(f=>f.id === inserted.id || f.id === first.payload.data[0].id), false);
      sql(`update public.listings set status='hidden' where id='${inserted.id}';`);
    });
    await t.test("invalid filters and URLs fail with stable 400/404 errors and empty results stay successful", async () => {
      for (const query of ["limit=300", "limit=0", "city_id=bad", "city_id=" + cityId + "&city=x", "limit=1&limit=2", "min_rent=7000&max_rent=1", "kind=shop&meals=included", "category=all", "sort=sql", "owner_id=" + accounts.owner.id, "cursor=not-base64", "status=draft"]) {
        const r = await request("listings?" + query); assert.equal(r.status, 400, query); assert.equal(r.payload.error.code, "INVALID_DISCOVERY_QUERY");
        assert.ok(r.payload.error.request_id); assert.deepEqual(r.payload.error.details, {});
      }
      // Nginx rejects invalid percent syntax before Edge, with provider headers.
      // Invalid UTF-8 decoding is checked directly at Edge above; API replies
      // retain their full no-store/JSON contract, unlike transport-level errors.
      const rejected = await fetch(gateway + "/functions/v1/api/v1/listings/%zz", { headers: { apikey: key }, signal: AbortSignal.timeout(20000) });
      assert.equal(rejected.status, 400); await rejected.arrayBuffer();
      assert.equal((await request("listings/" + a.slug + "/private")).status, 404);
      assert.equal((await request("listings/" + a.slug + "?status=draft")).status, 400);
      const empty = await request("listings?city=absent"); assert.equal(empty.status, 200); assert.deepEqual(empty.payload.data, []); assert.equal(empty.payload.meta.next_cursor, null);
    });
    await t.test("metadata paginates active public locations only, with UTF8 and domain-bound cursors", async () => {
      const first = await request("listing-filters?limit=1"); assert.equal(first.status, 200); assert.equal(first.payload.meta.has_more, true);
      const second = await request("listing-filters?limit=1&cursor=" + encodeURIComponent(first.payload.meta.next_cursor)); assert.equal(second.status, 200);
      assert.equal(first.payload.data.cities.length, 1); assert.notEqual(first.payload.data.cities[0].id, second.payload.data.cities[0].id);
      assert.equal((await request("listing-filters?kind=shop&cursor=" + encodeURIComponent(first.payload.meta.next_cursor))).status, 400);
      const local = await request("listing-filters?city=" + encodeURIComponent(cityName)); assert.equal(local.status, 200);
      assert.deepEqual(local.payload.data.cities, []); assert.deepEqual(local.payload.data.localities, [{ id: localityId, name: "Synthetic locality", city_id: cityId }]);
      assert.equal(local.payload.meta.mode, "localities");
      const shops = await request("listing-filters?kind=shop"); assert.deepEqual(shops.payload.data.categories, ["shop"]); assert.deepEqual(shops.payload.data.meals, []);
      assert.deepEqual(shops.payload.data.cities.map(c=>c.id), [cityId]);
      assert.equal(JSON.stringify(shops.payload).includes("PRIVATE"), false);
      assert.equal((await request("listing-filters?limit=51")).status, 400);
      assert.equal((await request("listing-filters?city=absent")).payload.data.localities.length, 0);
      const otherLocality = crypto.randomUUID();
      sql(`insert into public.localities(id,city_id,name) values('${otherLocality}','${cityId}','Alpha Synthetic');`);
      const other = fixture({ ...location, locality_id: otherLocality });
      const one = await request("listing-filters?city_id=" + cityId + "&limit=1");
      assert.equal(one.payload.meta.has_more, true); assert.equal(one.payload.data.localities[0].id, otherLocality);
      const two = await request("listing-filters?city_id=" + cityId + "&limit=1&cursor=" + encodeURIComponent(one.payload.meta.next_cursor));
      assert.equal(two.status, 200); assert.equal(two.payload.data.localities[0].id, localityId); assert.equal(two.payload.meta.has_more, false);
      assert.equal((await request("listing-filters?city=Meerut&cursor=" + encodeURIComponent(one.payload.meta.next_cursor))).status, 400);
      sql(`delete from public.listings where id='${other.id}'; delete from public.localities where id='${otherLocality}';`);
    });
    await t.test("public reads survive authorization-context failure; database read outage fails closed and recovers", async () => {
      sql("revoke execute on function public.authorization_context(uuid) from service_role;");
      try {
        assert.equal((await request("listings", "Bearer " + accounts.owner.token)).status, 200);
        assert.equal((await request("listing-filters", "Bearer " + accounts.owner.token)).status, 200);
        assert.equal((await request("listings/" + a.slug, "Bearer " + accounts.owner.token)).status, 200);
        const protectedRead = await fetch(gateway + "/functions/v1/api/v1/me/enquiries", { headers: { apikey: key, Authorization: "Bearer " + accounts.student.token }, signal: AbortSignal.timeout(20000) });
        assert.equal(protectedRead.status, 503);
      } finally { sql("grant execute on function public.authorization_context(uuid) to service_role;"); }
      const signature = "public.discover_listings(integer,text,text,uuid,uuid,integer,integer,text,text,timestamptz,integer,uuid,text,text)";
      sql(`revoke execute on function ${signature} from anon;`);
      try { const r = await request(); assert.equal(r.status, 503); assert.equal(r.payload.error.code, "LISTINGS_UNAVAILABLE"); assert.equal(JSON.stringify(r.payload).includes("permission"), false); }
      finally { sql(`grant execute on function ${signature} to anon;`); }
      assert.equal((await request()).status, 200);
    });
    await t.test("hide/pause/unavailable/archive/deletion, owner and media revocation immediately remove browse/detail/catalog", async () => {
      for (const state of ["hidden", "paused", "unavailable", "archived"]) {
        const current = state === "hidden" ? shop : fixture({ ...location, kind: "shop", category: "shop", shop_category: "Stationery", business_hours: "Daytime", meals: null });
        sql(`update public.listings set status='${state}' where id='${current.id}';`);
        assert.equal((await request("listings?kind=shop")).payload.data.length, 0, state);
        assert.equal((await request("listings/" + current.slug)).status, 404, state);
        assert.equal((await request("listing-filters?kind=shop")).payload.data.cities.length, 0, state);
      }
      const removed = fixture({ ...location, kind: "shop", category: "shop", shop_category: "Stationery", business_hours: "Daytime", meals: null });
      sql(`update public.listings set deleted_at=now() where id='${removed.id}';`);
      assert.equal((await request("listings/" + removed.slug)).status, 404);
      const revoked = fixture({ ...location, kind: "shop", category: "shop", shop_category: "Stationery", business_hours: "Daytime", meals: null });
      sql(`update public.listing_media set approved=false,moderation_state='rejected' where listing_id='${revoked.id}';`);
      assert.equal((await request("listings?kind=shop")).payload.data.length, 0);
      assert.equal((await request("listing-filters?kind=shop")).payload.data.cities.length, 0);
      sql(`update public.profiles set status='suspended' where id='${accounts.owner.id}';`);
      assert.equal((await request()).payload.data.length, 0); assert.equal((await request("listing-filters")).payload.data.cities.length, 0);
      assert.equal(sql("select uploads_enabled from public.media_capacity where id;"), "f");
    });
  } finally {
    if (accounts.owner) sql(`delete from public.listing_reports where listing_id in(select id from public.listings where owner_id='${accounts.owner.id}'); delete from public.listings where owner_id='${accounts.owner.id}';`);
    for (const a of Object.values(accounts)) { assert.equal((await admin.auth.admin.deleteUser(a.id)).error, null); await a.sdk.auth.dispose(); }
    sql(`delete from public.localities where city_id='${cityId}'; delete from public.cities where id='${cityId}';`);
    if (!JSON.parse(baseline).reviewer) sql(`delete from auth.users where id='${reviewer}';`);
    assert.equal(inventory(), baseline);
    await admin.auth.dispose();
  }
});
