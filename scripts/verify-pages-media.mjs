// Static-export/browser rehearsal. Public configuration only reaches the build.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { browserMediaAcceptance, mockPagesAcceptance } from "../tests/integration/pages-media-browser.mjs";
import { verifyStaticMedia } from "./check-pages-media.mjs";
import { realLoginEnabled } from "../src/features/auth/provider.ts";

const root=fileURLToPath(new URL("../",import.meta.url)),out=join(root,"out"),live=process.argv.includes("--live-staging");
assert.ok(process.argv.slice(2).every(a=>a==="--live-staging"));assert.equal(realLoginEnabled,false);
const ref="ggoqxphkqmivoikxolgt",base=`https://${ref}.supabase.co`,proof={stage:"4.4",mode:live?"hosted-staging":"intercepted-staging",cases:[],realLoginEnabled:false};
let harness,owner,staff,before,shop,residential,server,built=false,fixtureStarted=false;

function build(rehearsal){
  const args=rehearsal?[join(root,"node_modules/next/dist/bin/next"),"build","--analyze"]:[join(root,"scripts/build-pages.mjs")];
  const frontendEnv={...process.env};
  for(const key of Object.keys(frontendEnv))if(!key.startsWith("NEXT_PUBLIC_")&&/TOKEN|SECRET|PASSWORD|SUPABASE|ROOM_POINT|DATABASE|DB_URL|PRIVATE_KEY|AWS_ACCESS|S3_ACCESS/i.test(key))delete frontendEnv[key];
  const env=rehearsal?{...frontendEnv,GITHUB_PAGES:"true",NEXT_PUBLIC_APP_URL:"http://localhost:3001/room-point",NEXT_PUBLIC_BASE_PATH:"/room-point",
    NEXT_PUBLIC_BACKEND_MODE:"staging",NEXT_PUBLIC_API_BASE_URL:base+"/functions/v1/api",NEXT_PUBLIC_SUPABASE_URL:base,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:live?harness.key:"sb_publishable_synthetic_pages_rehearsal"}:frontendEnv;
  const r=spawnSync(process.execPath,args,{cwd:root,env,encoding:"utf8",timeout:300000,maxBuffer:8*1024*1024});
  if(r.error||r.status!==0){console.error((r.stdout||"").split("\n").slice(-20).join("\n"));console.error((r.stderr||"").split("\n").slice(-15).join("\n"));throw Error(rehearsal?"Staging-mode static export failed.":"Normal mock Pages artifact restoration failed.");}
  verifyStaticMedia(out);console.log(rehearsal?"Staging-mode static export built without private media.":"Normal mock Pages export restored without private media.");
}
async function startStatic(){
  const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp",".txt":"text/plain",".woff2":"font/woff2",".ico":"image/x-icon"};
  server=createServer((req,res)=>{
    try{
      if(!["GET","HEAD"].includes(req.method))throw Error();const url=new URL(req.url,"http://localhost:3001");
      const path=decodeURIComponent(url.pathname);if(!path.startsWith("/room-point/"))throw Error();
      let target=resolve(out,path.slice("/room-point/".length));if(relative(out,target).startsWith(".."))throw Error();
      if(statSync(target).isDirectory())target=join(target,"index.html");const bytes=readFileSync(target),ext=target.slice(target.lastIndexOf("."));
      // No server referrer override: privacy must come from the static client,
      // since GitHub Pages does not provide custom application response headers.
      res.writeHead(200,{"Content-Type":types[ext]||"application/octet-stream","Cache-Control":"no-store"});res.end(req.method==="HEAD"?undefined:bytes);
    }catch{res.writeHead(404,{"Cache-Control":"no-store"});res.end("Unavailable");}
  });
  await new Promise((done,reject)=>{server.once("error",reject);server.listen(3001,"localhost",done);});
}
async function fixture(kind){
  const loc=await harness.admin.from("localities").select("id,city_id").eq("name","Daurli").single();assert.equal(loc.error,null);
  const snapshot={title:kind==="shop"?"Synthetic Pages Shop":"Synthetic Pages Residence",description:"Synthetic static Pages media acceptance fixture.",kind,category:kind==="shop"?"shop":"pg",city_id:loc.data.city_id,locality_id:loc.data.id,monthly_rent:5000,security_deposit:0,occupancy:"Single",amenities:[],house_rules:[],availability:"available_now",authorization_attested:true};
  if(kind==="shop")Object.assign(snapshot,{shop_category:"Synthetic retail",business_hours:"Synthetic daytime hours"});
  const slug="stage44-pages-"+"neighborhood-".repeat(15)+crypto.randomUUID()+"-"+kind;
  const c=await harness.rpc("create_listing_draft",{p_actor_id:owner.id,p_slug:slug,p_snapshot:snapshot});
  let r=await harness.rpc("transition_listing",{p_actor_id:owner.id,p_listing_id:c.id,p_expected_version:c.version,p_action:"save_revision",p_snapshot:snapshot});
  const state={id:c.id,rid:r.revision_id,lv:r.version,rv:r.revision_version,slug,title:snapshot.title};
  const {initFixtureCodec,syntheticImage}=await import("../tests/integration/media-fixtures.mjs");await initFixtureCodec();const bytes=syntheticImage("jpeg");
  const upload=await harness.api(owner,`owner/revisions/${state.rid}/media-uploads`,"POST",{listing_version:state.lv,revision_version:state.rv,mime_type:"image/jpeg",extension:"jpg",byte_size:bytes.length,sort_order:0},{"idempotency-key":crypto.randomUUID()});
  assert.equal(upload.status,201,upload.body.error?.code);const ticket=upload.body.data;state.lv=ticket.listing_version;state.rv=ticket.revision_version;
  assert.equal((await owner.sdk.storage.from("listing-media-quarantine").upload(ticket.upload.path,bytes,{contentType:"image/jpeg",cacheControl:"0",upsert:false})).error,null);
  assert.ok((await owner.sdk.storage.from("listing-media-quarantine").download(ticket.upload.path)).error);
  assert.equal((await fetch(base+"/storage/v1/object/public/listing-media-quarantine/"+ticket.upload.path)).ok,false);
  const finalized=await harness.api(owner,`owner/media-uploads/${ticket.id}/finalize`,"POST",{listing_version:state.lv,revision_version:state.rv});
  assert.equal(finalized.status,200,finalized.body.error?.code);state.lv=finalized.body.data.listing_version;state.rv=finalized.body.data.revision_version;
  assert.equal((await harness.api(null,`media/${ticket.id}?variant=display`)).status,404);
  for(const action of ["submit","approve"]){r=await harness.rpc("transition_listing",{p_actor_id:action==="approve"?staff.id:owner.id,p_listing_id:state.id,p_revision_id:state.rid,p_expected_version:state.lv,p_expected_revision_version:state.rv,p_action:action});state.lv=r.version;state.rv=r.revision_version;}
  const variants=await harness.admin.from("media_variants").select("storage_path").eq("media_id",ticket.id);assert.equal(variants.error,null);
  for(const v of variants.data){const response=await fetch(base+"/storage/v1/object/public/listing-media/"+v.storage_path);assert.equal(response.ok,false,"Private variant accepted an unsigned public read");}
  await new Promise(done=>setTimeout(done,200));console.log(`Pages live fixture: ${kind} uploaded, normalized, privately checked and independently published.`);return state;
}
async function prepareLive(){
  const {securityHarness}=await import("../tests/integration/media-security-harness.mjs");harness=securityHarness("staging");await harness.authOff();before=harness.baseline();
  assert.deepEqual({users:before.users,listings:before.listings,objects:before.objects,uploads:before.uploads,variants:before.variants,staff:before.staff,enabled:before.enabled},
    {users:1,listings:2,objects:0,uploads:0,variants:0,staff:0,enabled:false});
  fixtureStarted=true;owner=await harness.identity();staff=await harness.identity("student");
  harness.write(`select private.grant_staff_membership('${staff.id}','moderator',null,'Synthetic Pages image acceptance','TEST-STAGE44');update public.media_capacity set uploads_enabled=true where id`);
  residential=await fixture("residential");shop=await fixture("shop");
  proof.cases.push({name:"PIMG-09 actual staged upload, normalization, private pending/unsigned controls and independent publication",status:"passed"});
}
let failed;
try{
  if(live)await prepareLive();
  // Always restore the normal Pages artifact, including when this build fails.
  built=true;build(true);await startStatic();
  const browser=await browserMediaAcceptance({live,fixtures:live?{residential:residential.slug,shop:shop.slug,residentialTitle:residential.title}:null,
    onRevoke:async()=>{const r=await harness.rpc("transition_listing",{p_actor_id:staff.id,p_listing_id:shop.id,p_expected_version:shop.lv,p_action:"hide",p_reason:"Synthetic Pages revocation acceptance"});shop.lv=r.version;},onRestore:async()=>{}});
  proof.cases.push(...browser.cases);proof.browser={...browser,cases:undefined};
}catch(error){failed=error;}
finally{
  if(server)await new Promise(done=>server.close(done));server=undefined;
  if(harness&&fixtureStarted){
    try{
      harness.write("update public.media_capacity set uploads_enabled=false where id");const failures=[];
      for(const person of harness.people){try{await harness.clean(person);}catch{failures.push(person.id);}}
      assert.equal(failures.length,0,"Pages synthetic fixture cleanup failed.");await harness.authOff();assert.deepEqual(harness.baseline(),before,"Pages rehearsal did not restore staging baseline.");
      proof.restored_staging_baseline=before;console.log("Pages staging fixtures removed; original baseline restored; uploads closed and real Auth disabled.");
    }catch(error){failed=error;}finally{await harness.admin.auth.dispose();}
  }
  else if(harness)await harness.admin.auth.dispose();
  if(built){try{build(false);await startStatic();proof.cases.push(await mockPagesAcceptance());}catch(error){failed=error;}finally{if(server)await new Promise(done=>server.close(done));}}
}
if(failed){console.error("Pages media acceptance failed: "+(failed instanceof Error?failed.message:"unavailable"));process.exitCode=1;}
else{
  proof.verified_at_utc=new Date().toISOString();proof.status="passed";proof.normal_pages_mode="mock";proof.production_writes=false;
  if(process.env.ROOM_POINT_PAGES_MEDIA_EVIDENCE)writeFileSync(process.env.ROOM_POINT_PAGES_MEDIA_EVIDENCE,JSON.stringify(proof,null,2)+"\n");
  console.log(JSON.stringify(proof));
}
