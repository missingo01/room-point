// Staging-only operator fixture. No provider/login/upload gate is ever opened.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const root=resolve(import.meta.dirname,"../.."),staging="ggoqxphkqmivoikxolgt",production="xlixjbcuvlpkdjdysqaw",reviewer="e1300000-0000-4000-8000-000000000099";
const quote=v=>"'"+String(v).replaceAll("'","''")+"'",digest=v=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
export async function staticDiscoveryHarness(){
  const run=crypto.randomUUID(),owner=crypto.randomUUID(),slug="stage62-static-"+run,title="Synthetic runtime stay "+run.slice(0,8),directory=join(root,"test-results/stage6-2");
  const shopSlug="stage64-shop-"+run,otherShopSlug="stage64-other-"+run,pendingShopSlug="stage64-pending-"+run,shopTitle="Synthetic runtime shop "+run.slice(0,8);
  const ownedSlugs=[slug,shopSlug,otherShopSlug,pendingShopSlug];
  mkdirSync(directory,{recursive:true});const sqlPath=join(directory,"live-"+run+".sql");let started=false;
  const cli=args=>{
    const r=spawnSync("pwsh",["-NoProfile","-Command","$OutputEncoding=[Console]::OutputEncoding=[Console]::InputEncoding=[Text.UTF8Encoding]::new($false); npx --yes supabase@3.8.0 "+args],{cwd:root,encoding:"utf8",timeout:90000,maxBuffer:16*1024*1024,windowsHide:true});
    if(r.error||r.status!==0)throw Error("Staging verification CLI failed; no credential value is logged.");return JSON.parse(r.stdout.slice(r.stdout.search(/[\[{]/)));
  };
  const query=(sql,write=false,project=staging)=>{
    assert.ok([staging,production].includes(project));assert.ok(!write||project===staging,"No production mutation is permitted");
    const gate=`do $gate$ begin if not exists(select 1 from public.media_capacity where id and project_ref='${staging}' and byte_limit=50000000 and not uploads_enabled) then raise exception 'CLOSED_STAGING_GATE_REQUIRED';end if;end $gate$;`;
    writeFileSync(sqlPath,write?"begin;set local role postgres;set local statement_timeout='30s';"+gate+sql+";"+gate+"commit;":sql,"utf8");
    return cli(`--agent yes db query --remote=${project} ${write?"--yes":"--read-only"} --file '${sqlPath.replaceAll("\\","/")}' --output-format json`).rows;
  };
  const publicKey=project=>{
    const json=cli(`projects api-keys --remote=${project} --output-format json`),values=[];
    const visit=v=>{if(typeof v==="string")values.push(v);else if(v&&typeof v==="object")Object.values(v).forEach(visit);};visit(json);
    const key=values.find(v=>v.startsWith("sb_publishable_"));values.length=0;assert.ok(key,"Public verification key missing");return key;
  };
  const key=publicKey(staging),productionKey=publicKey(production);
  async function snapshot(project,publicKeyValue){
    const tables=["profiles","listings","listing_revisions","listing_media","media_uploads","media_variants","media_holds","media_deletions","staff_memberships","enquiries","listing_reports","cities","localities"];
    const fields=tables.flatMap(name=>[quote(name),`(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]')) from public.${name} t)`]).join(",");
    const boundary=query(`select jsonb_build_object('ledger',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations),'data',jsonb_build_object(${fields},'users',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by t.id)::text,'[]')) from auth.users t)),
      'gate',(select jsonb_build_object('project_ref',project_ref,'byte_limit',byte_limit,'uploads_enabled',uploads_enabled) from public.media_capacity where id),
      'private_buckets',(select count(*)=2 and bool_and(not public) from storage.buckets where id in('listing-media','listing-media-quarantine')),
      'objects',(select count(*) from storage.objects),'users',(select count(*) from auth.users),'listings',(select count(*) from public.listings),'staff',(select count(*) from public.staff_memberships),
      'reviewer_exists',exists(select 1 from auth.users where id='${reviewer}'),
      'functions',(select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by n.nspname,p.proname,pg_get_function_identity_arguments(p.oid))) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and p.prokind='f'),
      'policies',(select md5(string_agg(to_jsonb(p)::text,'' order by schemaname,tablename,policyname)) from pg_policies p where schemaname in('public','storage')),
      'indexes',(select md5(string_agg(indexdef,'' order by schemaname,indexname)) from pg_indexes where schemaname in('public','private')),
      'audit',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'digest',md5(to_jsonb(a)::text)) order by id),'[]') from public.audit_events a)) boundary;`,false,project)[0].boundary;
    assert.equal(boundary.gate.uploads_enabled,false);assert.equal(boundary.private_buckets,true);
    const functions=cli(`functions list --remote=${project} --output-format json`).functions.sort((a,b)=>a.slug.localeCompare(b.slug)).map(({slug,status,version,updated_at,ezbr_sha256})=>({slug,status,version,updated_at,ezbr_sha256}));
    const base="https://"+project+".supabase.co",origin=project===staging?"http://localhost:3001":"https://missingo01.github.io";
    const headers={apikey:publicKeyValue,Origin:origin};
    const settings=await fetch(base+"/auth/v1/settings",{headers,signal:AbortSignal.timeout(30000)}).then(r=>r.json());assert.equal(settings.disable_signup,true);assert.equal(Object.values(settings.external).some(v=>v===true),false);
    for(const path of ["/auth/v1/health","/functions/v1/api/v1/health"]){const r=await fetch(base+path,{headers,signal:AbortSignal.timeout(30000)});assert.equal(r.status,200);if(path.includes("/functions/"))assert.equal(r.headers.get("access-control-allow-origin"),origin);await r.arrayBuffer();}
    return {project_ref:project,boundary,functions,signup_disabled:true,enabled_providers:[],health:200,cors:origin};
  }
  const before={staging:await snapshot(staging,key),production:await snapshot(production,productionKey)};
  assert.equal(before.staging.boundary.ledger.at(-1),"20261229043000");assert.equal(before.production.boundary.ledger.at(-1),"20261227080000");
  assert.equal(before.staging.boundary.reviewer_exists,false);assert.equal(before.staging.boundary.users,1);assert.equal(before.staging.boundary.listings,2);assert.equal(before.staging.boundary.objects,0);assert.equal(before.staging.boundary.staff,0);
  const sanitize=s=>{const boundary={...s.boundary};delete boundary.audit;return {...s,boundary,audit_count:s.boundary.audit.length,audit_manifest_sha256:digest(s.boundary.audit)};};
  return {key,
    async accept({consistency=false,shops=false}={}){
      const browser=await chromium.launch({headless:true}),context=await browser.newContext({serviceWorkers:"block"}),page=await context.newPage(),cases=[];let forbidden=0;
      await context.route("**/*",async route=>{const request=route.request(),url=new URL(request.url());if(url.origin==="http://localhost:3001")return route.continue();if(url.origin!=="https://"+staging+".supabase.co"||url.pathname.includes("/auth/v1/")||!["GET","OPTIONS"].includes(request.method())){forbidden++;return route.abort();}
        // Metadata-only fixture: live image processing is outside this test and
        // uploads stay closed. The retained PIMG suite tests image delivery.
        if(url.pathname.includes("/api/v1/media/"))return route.fulfill({status:404,headers:{"Access-Control-Allow-Origin":"http://localhost:3001","Access-Control-Allow-Headers":"apikey,content-type,x-request-id","Access-Control-Allow-Methods":"GET,OPTIONS"},json:{error:{code:"MEDIA_NOT_FOUND",message:"Unavailable"}}});
        return route.continue();});
      const check=async(name,fn)=>{await fn();cases.push({name,status:"passed"});console.log("Static live staging: "+name+" passed");};
      try{
        if(consistency)await page.clock.install();
        await check("STATIC-LIVE-01 actual hosted empty browse",async()=>{await page.goto("http://localhost:3001/room-point/listings/");await expect(page.getByRole("heading",{name:"No published stays match"})).toBeVisible({timeout:15000});});
        started=true;
        const helpers=["domain","discovery"].map(name=>readFileSync(join(root,"supabase/tests/helpers/"+name+".inc"),"utf8")).join("\n");
        query(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values('${owner}','stage62-${run}@example.test',now(),jsonb_build_object('account_type','owner','full_name','Synthetic static owner','stage62_run','${run}'));${helpers}
          select pg_temp.discovery_fixture('${owner}','${slug}',jsonb_build_object('title',${quote(title)}));
          update auth.users set raw_user_meta_data=raw_user_meta_data||jsonb_build_object('stage62_run','${run}') where id='${reviewer}' and email='phase3-fixture-reviewer@example.test';`,true);
        if(consistency){
          await check("CACHE-LIVE-01 approval appears on the existing empty page at lease renewal without navigation",async()=>{
            await page.clock.fastForward(30010);await expect(page.getByRole("heading",{name:title,exact:true})).toBeVisible({timeout:15000});
          });
          await check("CACHE-LIVE-02 hosted JSON is no-store and unconditional with v1/timestamp metadata",async()=>{
            for(const path of ["listings?kind=residential&limit=3","listing-filters?kind=residential","listings/"+encodeURIComponent(slug)]){
              const response=await fetch("https://"+staging+".supabase.co/functions/v1/api/v1/"+path,{headers:{apikey:key,Origin:"http://localhost:3001","If-None-Match":'"synthetic-old-validator"'},cache:"no-store",signal:AbortSignal.timeout(30000)});
              assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");assert.equal(response.headers.get("etag"),null);assert.equal(response.headers.get("last-modified"),null);
              const json=await response.json();assert.equal(json.meta.version,"v1");if(path.startsWith("listings/"))assert.ok(Number.isFinite(Date.parse(json.data.updated_at)));
            }
          });
        }
        await check("STATIC-LIVE-02 listing created after export appears in home, canonical detail and direct refresh",async()=>{
          assert.equal(readFileSync(join(root,"out/index.html"),"utf8").includes(title),false);
          await page.goto("http://localhost:3001/room-point/");await expect(page.getByRole("heading",{name:title,exact:true})).toBeVisible({timeout:15000});await page.getByRole("link",{name:/View details/}).click();await expect.poll(()=>new URL(page.url()).searchParams.get("id")).toBe(slug);await expect(page.getByRole("heading",{name:title,exact:true})).toBeVisible();const r=await page.reload();assert.equal(r.status(),200);await expect(page.getByRole("heading",{name:title,exact:true})).toBeVisible();
        });
        query(`update public.listings set status='hidden' where owner_id='${owner}' and slug='${slug}';`,true);
        if(consistency)await check("CACHE-LIVE-03 hosted hide clears the existing detail at lease renewal without reload",async()=>{
          await page.clock.fastForward(30010);await expect(page.getByRole("heading",{name:"Listing no longer available"})).toBeVisible({timeout:15000});
          assert.equal(await page.locator('main img[src^="blob:"]').count(),0);
          const response=await fetch("https://"+staging+".supabase.co/functions/v1/api/v1/listings/"+encodeURIComponent(slug),{headers:{apikey:key,Origin:"http://localhost:3001"},cache:"no-store",signal:AbortSignal.timeout(30000)});assert.equal(response.status,404);assert.equal(response.headers.get("cache-control"),"no-store");await response.arrayBuffer();
        });
        await check("STATIC-LIVE-03 hidden listing disappears without any rebuild",async()=>{await page.reload();await expect(page.getByRole("heading",{name:"Listing no longer available"})).toBeVisible();await page.goto("http://localhost:3001/room-point/");await expect(page.getByText(/No published stays are available right now/)).toBeVisible();});
        if(shops){
          await page.goto("http://localhost:3001/room-point/shops/?limit=1&sort=rent_asc");await expect(page.getByRole("heading",{name:"No published shops match"})).toBeVisible({timeout:15000});
          // publish_fixture deliberately builds a fresh canonical approved
          // snapshot with these commercial facts, independently of draft fields.
          const commercial={kind:"shop",category:"shop",shop_category:"Synthetic shop",business_hours:"Daytime",meals:null,monthly_rent:8000};
          query(helpers+readFileSync(join(root,"supabase/tests/helpers/moderation.inc"),"utf8")+`
            select pg_temp.discovery_fixture('${owner}','${shopSlug}',${quote(JSON.stringify({...commercial,title:shopTitle}))}::jsonb);
            select pg_temp.discovery_fixture('${owner}','${otherShopSlug}',${quote(JSON.stringify({...commercial,title:shopTitle+" second"}))}::jsonb);
            select pg_temp.queue_fixture('${owner}','${pendingShopSlug}',now(),'shop',false);`,true);
          await check("SHOP-LIVE-01 existing empty shop shell observes post-build publication without navigation",async()=>{
            await page.clock.fastForward(30010);await expect(page.locator("article h2")).toHaveCount(1,{timeout:15000});assert.ok((await page.locator("article h2").innerText()).startsWith(shopTitle));
          });
          const readPublic=async path=>{const r=await fetch("https://"+staging+".supabase.co/functions/v1/api/v1/"+path,{headers:{apikey:key,Origin:"http://localhost:3001"},cache:"no-store",signal:AbortSignal.timeout(30000)});return {status:r.status,cache:r.headers.get("cache-control"),body:await r.json()};};
          let approved;
          await check("SHOP-LIVE-02 real shop filters/cursors/catalogs exclude residential and pending inventory",async()=>{
            const first=await readPublic("listings?kind=shop&category=shop&min_rent=8000&max_rent=8000&sort=rent_asc&limit=1");assert.equal(first.status,200);assert.equal(first.cache,"no-store");assert.equal(first.body.data.length,1);assert.equal(first.body.meta.has_more,true);
            const next=await readPublic("listings?kind=shop&category=shop&min_rent=8000&max_rent=8000&sort=rent_asc&limit=1&cursor="+encodeURIComponent(first.body.meta.next_cursor));assert.equal(next.status,200);assert.notEqual(first.body.data[0].id,next.body.data[0].id);assert.equal(next.body.meta.has_more,false);
            approved=[first.body.data[0],next.body.data[0]];assert.ok(approved.every(v=>v.kind==='shop'&&v.category==='shop'&&v.shop_category==='Synthetic shop'&&v.business_hours==='Daytime'));assert.equal((await readPublic('listings?kind=residential')).body.data.length,0);assert.equal((await readPublic('listings/'+pendingShopSlug)).status,404);
            const metadata=await readPublic('listing-filters?kind=shop');assert.deepEqual(metadata.body.data.categories,['shop']);assert.deepEqual(metadata.body.data.meals,[]);assert.equal(JSON.stringify(approved).includes('Submitted queue candidate'),false);
            const before=await page.locator('article h2').innerText();await page.getByRole('link',{name:/Next listings/}).click();await expect.poll(()=>page.locator('article h2').innerText()).not.toBe(before);assert.equal(new URL(page.url()).pathname,'/room-point/shops/');
          });
          await check("SHOP-LIVE-03 commercial details/direct refresh use the exported shop shell and omit pending facts",async()=>{
            await page.getByRole('link',{name:/View details/}).click();await expect.poll(()=>new URL(page.url()).pathname).toBe('/room-point/shops/view/');await expect(page.getByRole('heading',{name:'Commercial details'})).toBeVisible();assert.equal((await page.reload()).status(),200);await expect(page.getByText('Daytime',{exact:true})).toBeVisible();assert.equal((await page.locator('main').innerText()).includes('Submitted queue candidate'),false);
            assert.equal(readFileSync(join(root,'out/shops/view/index.html'),'utf8').includes(shopTitle),false);
          });
          await check("SHOP-LIVE-04 pause/hide clears existing details and denies new media issuance",async()=>{
            const activeSlug=new URL(page.url()).searchParams.get('id');assert.ok([shopSlug,otherShopSlug].includes(activeSlug));const active=approved.find(v=>v.slug===activeSlug);assert.ok(active);
            query(`update public.listings set status='paused' where owner_id='${owner}' and slug=${quote(activeSlug)};`,true);await page.clock.fastForward(30010);await expect(page.getByRole('heading',{name:'Listing no longer available'})).toBeVisible({timeout:15000});
            const media=await readPublic('media/'+active.approved_photo_ids[0]+'?variant=display');assert.equal(media.status,404);assert.equal(media.body.error.code,'MEDIA_NOT_FOUND');
            query(`update public.listings set status='hidden' where owner_id='${owner}' and slug in(${quote(shopSlug)},${quote(otherShopSlug)});`,true);await page.goto('http://localhost:3001/room-point/shops/');await expect(page.getByRole('heading',{name:'No published shops match'})).toBeVisible({timeout:15000});assert.equal((await readPublic('listing-filters?kind=shop')).body.data.cities.length,0);
          });
        }
        assert.equal(forbidden,0);return {status:"passed",cases,fixture:"Operator-created synthetic SQL identity and metadata-only private photos; no public signup, provider or upload activation",created_after_export:true,rebuilds_after_creation:0,forbidden_browser_requests:forbidden};
      }finally{await context.close();await browser.close();}
    },
    async cleanup(){
      try{
        if(started)query(`create temporary table static62_listings on commit drop as select id from public.listings where owner_id='${owner}' and slug in(${ownedSlugs.map(quote).join(',')});
          create temporary table static62_paths(bucket_id text,path text) on commit drop;
          insert into static62_paths select 'listing-media',storage_path from public.listing_media where listing_id in(select id from static62_listings) union select 'listing-media',storage_path from public.media_variants where media_id in(select id from public.listing_media where listing_id in(select id from static62_listings)) union select 'listing-media-quarantine',raw_path from public.media_uploads where listing_id in(select id from static62_listings) union select 'listing-media',display_path from public.media_uploads where listing_id in(select id from static62_listings) union select 'listing-media',thumbnail_path from public.media_uploads where listing_id in(select id from static62_listings);
          delete from public.listing_reports where listing_id in(select id from static62_listings);delete from public.listings where id in(select id from static62_listings);
          delete from public.media_deletions d using static62_paths p where p.path is not null and p.bucket_id=d.bucket_id and p.path=d.storage_path and not exists(select 1 from storage.objects o where o.bucket_id=d.bucket_id and o.name=d.storage_path) and not exists(select 1 from public.listing_media m where m.storage_path=d.storage_path) and not exists(select 1 from public.media_variants v where v.storage_path=d.storage_path) and not exists(select 1 from public.media_uploads u where d.storage_path in(u.raw_path,u.display_path,u.thumbnail_path));
          delete from public.staff_memberships where user_id in('${owner}','${reviewer}') and exists(select 1 from auth.users u where u.id=user_id and u.raw_user_meta_data->>'stage62_run'='${run}');
          delete from auth.users where id in('${owner}','${reviewer}') and raw_user_meta_data->>'stage62_run'='${run}';`,true);
        const after={staging:await snapshot(staging,key),production:await snapshot(production,productionKey)};
        for(const name of ["staging","production"]){const a=before[name],b=after[name],baseline={...a.boundary},current={...b.boundary};delete baseline.audit;delete current.audit;assert.deepEqual(current,baseline,name+" schema/data/ACL/gate baseline");assert.deepEqual(b.functions,a.functions,name+" deployed Edge versions");const manifest=new Map(b.boundary.audit.map(v=>[v.id,v.digest]));for(const event of a.boundary.audit)assert.equal(manifest.get(event.id),event.digest,name+" original audit record");}
        return {status:"passed",before:{staging:sanitize(before.staging),production:sanitize(before.production)},after:{staging:sanitize(after.staging),production:sanitize(after.production)},original_data_and_audit_preserved:true,production_unchanged:true,synthetic_fixtures_remaining:0,real_login_uploads_disabled:true};
      }finally{try{unlinkSync(sqlPath);}catch{/* A failed early preflight may not create a query file. */}}
    },
  };
}
