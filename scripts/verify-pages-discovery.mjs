// Actual exported files served without a Next.js runtime or rewrite fallback.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { discoveryBrowserAcceptance } from "../tests/integration/pages-discovery-browser.mjs";
import { consistencyBrowserAcceptance } from "../tests/integration/pages-consistency-browser.mjs";
import { shopBrowserAcceptance } from "../tests/integration/pages-shop-browser.mjs";
import { browserMediaAcceptance, mockPagesAcceptance } from "../tests/integration/pages-media-browser.mjs";
import { realLoginEnabled } from "../src/features/auth/provider.ts";
import { adminPreviewAcceptance } from "../tests/integration/pages-admin-preview-browser.mjs";

const root=fileURLToPath(new URL("../",import.meta.url)),out=join(root,"out"),args=process.argv.slice(2);
assert.ok(args.every(a=>["--live-staging","--staging-only"].includes(a)));assert.equal(realLoginEnabled,false);
const live=args.includes("--live-staging"),stagingOnly=args.includes("--staging-only"),evidence=join(root,"test-results/stage6-4"),proof={stage:"6.4",cases:[],builds:[],real_login_enabled:false,uploads_enabled:false,production_writes:false};
mkdirSync(evidence,{recursive:true});
let server,dirty=false,failed,liveHarness;
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp",".txt":"text/plain",".json":"application/json",".woff2":"font/woff2",".ico":"image/x-icon"};
async function serve(){
  server=createServer((req,res)=>{
    try{
      if(!["GET","HEAD"].includes(req.method))throw Error();
      const path=decodeURIComponent(new URL(req.url,"http://localhost:3001").pathname);if(!path.startsWith("/room-point/"))throw Error();
      let target=resolve(out,path.slice("/room-point/".length));const scoped=relative(out,target);if(scoped.startsWith("..")||isAbsolute(scoped))throw Error();
      if(statSync(target).isDirectory())target=join(target,"index.html");const bytes=readFileSync(target);
      res.writeHead(200,{"Content-Type":types[extname(target)]||"application/octet-stream","Cache-Control":"no-store"});res.end(req.method==="HEAD"?undefined:bytes);
    }catch{res.writeHead(404,{"Content-Type":"text/plain","Cache-Control":"no-store"});res.end("Unavailable");}
  });
  await new Promise((done,reject)=>{server.once("error",reject);server.listen(3001,"localhost",done);});
}
async function stop(){if(server)await new Promise(done=>server.close(done));server=undefined;}
function runNode(file,env=process.env,args=[]){
  const result=spawnSync(process.execPath,[join(root,file),...args],{cwd:root,env,encoding:"utf8",timeout:300000,maxBuffer:8*1024*1024});
  if(result.error||result.status!==0){console.error((result.stdout||"").split("\n").slice(-15).join("\n"));console.error((result.stderr||"").split("\n").slice(-15).join("\n"));throw Error("Static discovery command failed: "+file);}
  return result.stdout+result.stderr;
}
function build(mode){
  const env={...process.env};for(const name of Object.keys(env))if(!name.startsWith("NEXT_PUBLIC_")&&/TOKEN|SECRET|PASSWORD|SUPABASE|ROOM_POINT|DATABASE|DB_URL|PRIVATE_KEY|AWS_ACCESS|S3_ACCESS/i.test(name))delete env[name];
  if(mode==="mock"){
    writeFileSync(join(evidence,"build-mock.log"),runNode("scripts/build-pages.mjs",env));
  }else{
    const project=mode==="production"?"xlixjbcuvlpkdjdysqaw":"ggoqxphkqmivoikxolgt",base=`https://${project}.supabase.co`,guard=join(evidence,"build-"+mode+"-backend-reads.log");writeFileSync(guard,"");
    Object.assign(env,{GITHUB_PAGES:"true",NEXT_PUBLIC_APP_URL:"http://localhost:3001/room-point",NEXT_PUBLIC_BASE_PATH:"/room-point",NEXT_PUBLIC_BACKEND_MODE:mode==="missing"?"staging":mode,NEXT_PUBLIC_API_BASE_URL:base+"/functions/v1/api",NEXT_PUBLIC_SUPABASE_URL:base,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:mode==="missing"?"":live&&mode==="staging"?liveHarness.key:"sb_publishable_synthetic_static_rehearsal",ROOM_POINT_DISCOVERY_BUILD_PROBE:guard});
    env.NODE_OPTIONS=(env.NODE_OPTIONS||"")+" --import="+pathToFileURL(join(root,"scripts/pages-discovery-build-guard.mjs")).href;
    writeFileSync(join(evidence,"build-"+mode+".log"),runNode("node_modules/next/dist/bin/next",env,["build","--analyze"]));
    assert.equal(readFileSync(guard,"utf8"),"","Backend was called while generating static HTML");
    for(const route of ["index.html","listings/index.html","listings/view/index.html","shops/index.html","shops/view/index.html","listings/sunrise-girls-pg-shastri-nagar/index.html"]){
      const html=readFileSync(join(out,route),"utf8");for(const canary of ["RUNTIME_ONLY_APPROVED_TITLE","PRIVATE_PENDING_LOCAL_CANARY","Sunrise Girls PG","Bright private room"])assert.equal(html.includes(canary),false,route+" froze listing data");
    }
  }
  const checks=["scripts/check-pages-routes.mjs","scripts/check-pages-boundary.mjs","scripts/check-pages-environment.mjs","scripts/check-pages-media.mjs"].map(file=>runNode(file,env));
  proof.builds.push({mode,status:"passed",build_time_backend_reads:0,checks});console.log("Static discovery: "+mode+" export and Pages/private-data boundaries passed");
}
try{
  if(live){const {staticDiscoveryHarness}=await import("../tests/integration/pages-discovery-live.mjs");liveHarness=await staticDiscoveryHarness();}
  dirty=true;build("staging");await serve();
  proof.staging_preview=await adminPreviewAcceptance("staging");proof.cases.push(...proof.staging_preview.cases);
  const staging=await discoveryBrowserAcceptance("staging",evidence);proof.cases.push(...staging.cases);proof.staging_browser=staging;
  const media=await browserMediaAcceptance({live:false});proof.cases.push(...media.cases);proof.retained_media=media;
  proof.cache_consistency=await consistencyBrowserAcceptance("staging");proof.cases.push(...proof.cache_consistency.cases);
  proof.shops=await shopBrowserAcceptance("staging",evidence);proof.cases.push(...proof.shops.cases);
  if(liveHarness){proof.live_staging=await liveHarness.accept({consistency:true,shops:true});proof.cases.push(...proof.live_staging.cases);}
  await stop();
  if(!stagingOnly)for(const mode of ["production","invalid","missing"]){build(mode);await serve();const check=await discoveryBrowserAcceptance(mode,evidence);proof.cases.push(...check.cases);if(mode==="production"){proof.production_preview=await adminPreviewAcceptance(mode);proof.cases.push(...proof.production_preview.cases);proof.production_consistency=await consistencyBrowserAcceptance(mode);proof.cases.push(...proof.production_consistency.cases);}const shops=await shopBrowserAcceptance(mode,evidence);proof.cases.push(...shops.cases);proof[mode+"_shops"]=shops;await stop();}
}catch(error){failed=error;}
finally{
  await stop();if(liveHarness)try{proof.live_cleanup=await liveHarness.cleanup();}catch(error){failed=error;}
  if(dirty)try{build("mock");await serve();proof.cases.push(await mockPagesAcceptance());proof.mock_shops=await shopBrowserAcceptance("mock",evidence);proof.cases.push(...proof.mock_shops.cases);await stop();proof.normal_pages_mode="mock";}catch(error){failed=error;}finally{await stop();}
}
proof.status=failed?"failed":"passed";proof.verified_at_utc=new Date().toISOString();
writeFileSync(join(evidence,"static-discovery.json"),JSON.stringify(proof,null,2)+"\n");
if(failed){console.error("Static discovery acceptance failed: "+(failed instanceof Error?failed.message:"unavailable"));process.exitCode=1;}
else{assert.ok(existsSync(join(out,"index.html")));console.log("Static discovery acceptance passed; default mock artifact restored; no hosted deployment or production write.");}
