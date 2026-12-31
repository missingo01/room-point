// Controlled responses against actual static exports; no enabled Auth endpoint.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { chromium, expect } from "@playwright/test";
import { staticRow } from "./pages-discovery-browser.mjs";
import { initFixtureCodec, syntheticImage } from "./media-fixtures.mjs";

const site="http://localhost:3001/room-point",signal="room-point:public-views-invalidated",canary="CACHE_SIGNED_MEDIA_CANARY";
const providerSource=readFileSync("src/features/auth/provider.ts","utf8");
export async function consistencyBrowserAcceptance(mode="staging") {
  // Match Next's explicit public compile-time substitutions in this isolated
  // adapter probe; never add process/env shims or enabled hooks to Pages.
  const providerProbe=ts.transpileModule(providerSource.replaceAll("process.env.NEXT_PUBLIC_ENABLE_REAL_LOGIN",JSON.stringify("false")).replaceAll("process.env.NEXT_PUBLIC_BACKEND_MODE",JSON.stringify(mode)),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText+"\nwindow.__cacheProvider=createAuthProvider;window.__realLoginFlag=realLoginEnabled;";
  await initFixtureCodec();const jpeg=Buffer.from(syntheticImage("jpeg")),browser=await chromium.launch({headless:true});
  const base="https://"+(mode==="production"?"xlixjbcuvlpkdjdysqaw":"ggoqxphkqmivoikxolgt")+".supabase.co";
  const proof={mode,cases:[],auth_requests:0,writes:0,credential_headers:0,conditional_headers:0,unexpected_egress:0,page_errors:0,capability_logs:0};
  async function step(name,fn){
    const context=await browser.newContext({serviceWorkers:"block"}),page=await context.newPage();
    const state={title:"CACHE_APPROVED_OLD",empty:false,missing:false,policy:"no-store",hold:false},pending=[];let reads=0;
    await page.clock.install();
    page.on("pageerror",()=>proof.page_errors++);page.on("console",m=>{if(m.text().includes(canary))proof.capability_logs++;});
    await page.addInitScript(()=>{const p={created:0,revoked:0};window.__cachePixels=p;const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);URL.createObjectURL=b=>{p.created++;return create(b);};URL.revokeObjectURL=u=>{p.revoked++;return revoke(u);};});
    await context.route("**/*",async route=>{
      const request=route.request(),url=new URL(request.url()),h=request.headers();
      if(url.origin==="http://localhost:3001")return route.continue();
      if(url.origin!==base){proof.unexpected_egress++;return route.abort();}
      if(url.pathname.includes("/auth/v1/")){proof.auth_requests++;return route.abort();}
      if(!["GET","OPTIONS"].includes(request.method())){proof.writes++;return route.abort();}
      if(h.authorization||h.cookie)proof.credential_headers++;
      if(h["if-none-match"]||h["if-modified-since"])proof.conditional_headers++;
      const headers={"Access-Control-Allow-Origin":"http://localhost:3001","Access-Control-Allow-Headers":"apikey,content-type,x-request-id,authorization","Access-Control-Allow-Methods":"GET,OPTIONS","Cache-Control":"no-store"};
      if(request.method()==="OPTIONS")return route.fulfill({status:204,headers});
      if(url.pathname.includes("/storage/v1/object/sign/"))return route.fulfill({status:200,headers:{...headers,"Content-Type":"image/jpeg"},body:jpeg});
      if(url.pathname.includes("/api/v1/media/")){
        const id=url.pathname.split("/").at(-1),variant=url.searchParams.get("variant");
        return route.fulfill({status:200,headers,json:{data:{url:base+"/storage/v1/object/sign/listing-media/"+[id,id,id,id,id,variant+".jpg"].join("/")+"?token="+canary,expires_in:60,variant},meta:{version:"v1",request_id:crypto.randomUUID()}}});
      }
      if(url.pathname.endsWith("/v1/listing-filters"))return route.fulfill({status:200,headers,json:{data:{kind:"residential",cities:[],localities:[]},meta:{version:"v1",mode:"cities",limit:50,has_more:false,next_cursor:null}}});
      if(!url.pathname.includes("/v1/listings")){proof.unexpected_egress++;return route.abort();}
      reads++;
      if(state.policy===null)delete headers["Cache-Control"];else headers["Cache-Control"]=state.policy;
      const detail=!url.pathname.endsWith("/v1/listings"),slug=detail?decodeURIComponent(url.pathname.split("/").at(-1)):"cache-policy";
      const row=staticRow(slug,{title:state.title,updated_at:state.title==="CACHE_APPROVED_OLD"?"2026-12-30T08:00:00Z":"2026-12-30T08:01:00Z"});
      const payload=state.missing?{status:404,headers,json:{error:{code:"LISTING_NOT_FOUND",message:"No longer public"}}}:{status:200,headers,json:{data:detail?row:state.empty?[]:[row],meta:{version:"v1",limit:Number(url.searchParams.get("limit")||20),has_more:false,next_cursor:null}}};
      if(state.hold){state.hold=false;await new Promise(resolve=>pending.push(resolve));}
      return route.fulfill(payload).catch(()=>{});
    });
    const ready=title=>expect(page.getByRole("heading",{name:title,exact:true})).toBeVisible();
    const absent=()=>expect(page.getByRole("heading",{name:"CACHE_APPROVED_OLD",exact:true})).toHaveCount(0);
    const invalidate=()=>page.evaluate(event=>window.dispatchEvent(new Event(event)),signal);
    try{await fn({page,context,state,pending,ready,absent,invalidate,reads:()=>reads});proof.cases.push({name,status:"passed"});console.log("Cache consistency: "+name+" passed");}
    finally{for(const resolve of pending)resolve();await context.close();}
  }
  try{
    if(mode==="staging"){
      await step("CACHE-01 empty results observe approval and clear before the 30-second renewal",async({page,state,pending,ready})=>{
        state.empty=true;await page.goto(site+"/listings/");await expect(page.getByRole("heading",{name:"No published stays match"})).toBeVisible();state.empty=false;state.title="CACHE_APPROVED_NEW";state.hold=true;
        await page.clock.fastForward(30010);await expect(page.getByRole("heading",{name:"Loading published listings…"})).toBeVisible();await expect.poll(()=>pending.length).toBe(1);pending.shift()();await ready("CACHE_APPROVED_NEW");
      });
      await step("CACHE-02 replacement and hide/pause/unavailable/deletion responses replace the visible snapshot",async({page,state,ready,absent})=>{
        await page.goto(site+"/listings/view/?id=cache-policy");await ready("CACHE_APPROVED_OLD");state.title="CACHE_REPLACEMENT_APPROVED";await page.clock.fastForward(30010);await ready(state.title);await absent();
        for(const reason of ["hide","pause","unavailable","delete"]){state.missing=false;await page.goto(site+"/listings/view/?id="+reason);await ready(state.title);state.missing=true;await page.clock.fastForward(30010);await expect(page.getByRole("heading",{name:"Listing no longer available"})).toBeVisible();await expect(page.locator('main img[src^="blob:"]')).toHaveCount(0);}
      });
      await step("CACHE-03 page departure discards data/pixels and persisted pageshow/focus revalidates",async({page,state,pending,ready,absent})=>{
        await page.goto(site+"/listings/view/?id=cache-policy");await ready("CACHE_APPROVED_OLD");await expect.poll(()=>page.locator('main img[src^="blob:"]').count()).toBeGreaterThan(0);
        await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));await absent();await expect(page.locator('main img[src^="blob:"]')).toHaveCount(0);state.title="CACHE_RESTORED_CURRENT";state.hold=true;
        await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));await expect.poll(()=>pending.length).toBe(1);await absent();pending.shift()();await ready(state.title);
        await page.evaluate(()=>window.dispatchEvent(new Event("blur")));await expect(page.getByRole("heading",{name:state.title,exact:true})).toHaveCount(0);state.title="CACHE_FOCUS_CURRENT";await page.evaluate(()=>window.dispatchEvent(new Event("focus")));await ready(state.title);
      });
      await step("CACHE-04 offline clears instead of serving stale and reconnect fetches current data",async({page,context,state,ready,absent,reads})=>{
        await page.goto(site+"/listings/view/?id=cache-policy");await ready("CACHE_APPROVED_OLD");await context.setOffline(true);await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await absent();const count=reads();await page.clock.fastForward(120000);assert.equal(reads(),count);state.title="CACHE_RECONNECTED_CURRENT";await context.setOffline(false);await ready(state.title);await absent();
      });
      await step("CACHE-05 actual provider revoke failure clears current views/media before the remote result",async({page,state,pending,ready,absent})=>{
        await page.goto(site+"/listings/view/?id=cache-policy");await ready("CACHE_APPROVED_OLD");await expect.poll(()=>page.locator('main img[src^="blob:"]').count()).toBeGreaterThan(0);await page.addScriptTag({type:"module",content:providerProbe});state.title="CACHE_ANONYMOUS_CURRENT";state.hold=true;
        await page.evaluate(event=>{
          if(window.__realLoginFlag!==false)throw Error("Real login gate changed");
          const sdk={auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:()=>new Promise(resolve=>{window.__finishCacheRevoke=()=>resolve({error:{status:503}});})}};
          window.__cacheAuth=window.__cacheProvider(sdk,{enabled:true,appUrl:location.origin,onSessionCleared:()=>window.dispatchEvent(new Event(event))});
          window.__cacheLogout=window.__cacheAuth.signOut().then(()=>"unexpected",()=>"failed safely");
        },signal);
        await absent();await expect(page.locator('main img[src^="blob:"]')).toHaveCount(0);await page.clock.runFor(1);await expect.poll(()=>pending.length).toBe(1);
        await page.evaluate(()=>window.__finishCacheRevoke());assert.equal(await page.evaluate(()=>window.__cacheLogout),"failed safely");pending.shift()();await ready(state.title);await page.evaluate(()=>window.__cacheAuth.dispose());
      });
      await step("CACHE-06 invalidation fences a delayed previous response without persisting snapshots/capabilities",async({page,state,pending,ready,absent,invalidate})=>{
        await page.goto(site+"/listings/view/?id=cache-policy");await ready("CACHE_APPROVED_OLD");await expect.poll(()=>page.locator('main img[src^="blob:"]').count()).toBeGreaterThan(0);state.hold=true;await page.clock.fastForward(30010);await expect.poll(()=>pending.length).toBe(1);state.title="CACHE_NEWEST_CURRENT";await invalidate();await page.clock.runFor(1);await ready(state.title);pending.shift()();await absent();
        const persisted=await page.evaluate(async()=>({disk:JSON.stringify({...localStorage,...sessionStorage}),caches:await caches.keys(),databases:await indexedDB.databases(),workers:(await navigator.serviceWorker.getRegistrations()).length,pixels:window.__cachePixels}));
        assert.equal(/CACHE_|access_token|refresh_token|\/object\/sign\//.test(persisted.disk),false);assert.deepEqual(persisted.caches,[]);assert.deepEqual(persisted.databases,[]);assert.equal(persisted.workers,0);assert.ok(persisted.pixels.revoked>0);
      });
      await step("CACHE-08 router Back/Forward reacquires data instead of reviving a retained snapshot",async({page,state,pending,ready,absent})=>{
        await page.goto(site+"/listings/view/?id=cache-policy");await ready("CACHE_APPROVED_OLD");await page.getByRole("link",{name:/Back to listings/}).click();
        await expect.poll(()=>new URL(page.url()).pathname.replace(/\/$/,"")).toBe("/room-point/listings");await expect(page.getByRole("heading",{name:"Find a published stay",exact:true})).toBeVisible();await ready("CACHE_APPROVED_OLD");
        state.title="CACHE_HISTORY_CURRENT";state.hold=true;await page.goBack();await expect.poll(()=>new URL(page.url()).searchParams.get("id")).toBe("cache-policy");await page.clock.runFor(1);
        try{await expect.poll(()=>pending.length).toBe(1);}catch{throw Error("CACHE-08 history request missing: "+JSON.stringify({path:new URL(page.url()).pathname,headings:await page.locator("main h1,main h2").allTextContents()}));}
        await absent();pending.shift()();await ready(state.title);await page.goForward();await page.clock.runFor(1);await expect(page.getByRole("heading",{name:"Find a published stay",exact:true})).toBeVisible();await ready(state.title);await absent();
      });
    }
    await step(mode==="production"?"CACHE-PROD cacheable upstream JSON fails closed":"CACHE-07 cacheable/missing upstream policy never reuses an old response",async({page,state,ready,absent})=>{
      for(const policy of [null,"public, max-age=600","no-cache"]){state.policy="no-store";await page.goto(site+"/listings/view/?id=cache-policy");await ready("CACHE_APPROVED_OLD");state.policy=policy;await page.clock.fastForward(30010);await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await absent();}
    });
    for(const key of ["auth_requests","writes","credential_headers","conditional_headers","unexpected_egress","page_errors","capability_logs"])assert.equal(proof[key],0,key);
    return proof;
  }finally{await browser.close();}
}
