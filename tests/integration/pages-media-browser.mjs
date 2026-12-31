// Standalone browser acceptance: no trace/video/screenshot or request URL logging.
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { syntheticImage, initFixtureCodec } from "./media-fixtures.mjs";

export const fixtureMediaId="e4440000-0000-4000-8000-000000000001";
const second="e4440000-0000-4000-8000-000000000002",base="https://ggoqxphkqmivoikxolgt.supabase.co";
const canary="SIGNED_MEDIA_TEST_CANARY",slug="synthetic-pages-"+"neighborhood-".repeat(15)+"residential",shopSlug="synthetic-pages-shop";
const row=(shop=false)=>({id:fixtureMediaId,slug:shop?shopSlug:slug,kind:shop?"shop":"residential",category:shop?"shop":"pg",title:shop?"Synthetic Pages Shop":"Synthetic Pages Residence",city:"Meerut",locality:"Daurli",rent:5000,deposit:0,description:"Synthetic Pages media fixture.",amenities:["Synthetic amenity"],availability:"available_now",reviewed_for_publication:true,approved_photo_ids:[fixtureMediaId,second],updated_at:new Date().toISOString(),...(shop?{shop_category:"Retail",business_hours:"Daytime"}:{})});

export async function browserMediaAcceptance({live,fixtures,onRevoke,onRestore}) {
  const browser=await chromium.launch({headless:true}),context=await browser.newContext({baseURL:"http://localhost:3001/room-point/"});
  const page=await context.newPage(),proof={cases:[],auth_requests:0,capability_log_leaks:0,page_errors:0,storage_requests:0,signed_requests:0,storage_referrer_leaks:0,storage_auth_leaks:0};
  let behavior="normal",networkSource="normal";
  page.on("pageerror",()=>proof.page_errors++);
  page.on("console",message=>{if(message.text().includes(canary)||/\/storage\/v1\/object\/sign\//.test(message.text()))proof.capability_log_leaks++;});
  page.on("request",request=>{
    const url=new URL(request.url());if(url.pathname.includes("/auth/v1/"))proof.auth_requests++;
    if(url.pathname.includes("/api/v1/media/"))proof.signed_requests++;
    if(url.pathname.includes("/storage/v1/object/sign/")){proof.storage_requests++;const h=request.headers();if(h.referer)proof.storage_referrer_leaks++;if(h.authorization||h.apikey||h.cookie)proof.storage_auth_leaks++;}
  });
  await page.addInitScript(()=>{
    const p={created:0,revoked:0};window.__mediaProof=p;
    const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
    URL.createObjectURL=blob=>{p.created++;return create(blob);};URL.revokeObjectURL=url=>{p.revoked++;return revoke(url);};
  });
  if(!live){
    await initFixtureCodec();const jpeg=syntheticImage("jpeg");
    await page.route(base+"/**",async route=>{
      const url=new URL(route.request().url()),headers={"Access-Control-Allow-Origin":"http://localhost:3001","Access-Control-Allow-Headers":"apikey,content-type,x-request-id,authorization","Access-Control-Allow-Methods":"GET,OPTIONS","Cache-Control":"private, no-store"};
      if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
      if(url.pathname.includes("/storage/v1/object/sign/")){
        if(behavior==="storage-denied")return route.fulfill({status:403,headers,body:"Unavailable"});
        return route.fulfill({status:200,headers:{...headers,"Content-Type":behavior==="wrong-mime"?"image/svg+xml":"image/jpeg"},body:behavior==="oversize"?Buffer.alloc(393217):behavior==="broken-jpeg"?Buffer.from([255,216,255,217]):Buffer.from(jpeg)});
      }
      if(url.pathname.includes("/api/v1/media/")){
        if(behavior==="denied")return route.fulfill({status:404,headers,json:{error:{code:"MEDIA_NOT_FOUND",message:"Unavailable"}}});
        const id=url.pathname.split("/").at(-1),variant=url.searchParams.get("variant"),parts=[id,id,id,id,id,variant+".jpg"].join("/");
        let signed=base+"/storage/v1/object/sign/listing-media/"+parts+"?token="+canary;
        if(networkSource==="foreign")signed=signed.replace(base,"https://untrusted.example.test");
        if(networkSource==="raw")signed=signed.replace("listing-media/","listing-media-quarantine/");
        return route.fulfill({status:200,headers,json:{data:{url:signed,expires_in:60,variant},meta:{version:"v1",request_id:crypto.randomUUID()}}});
      }
      if(url.pathname.endsWith("/api/v1/listings"))return route.fulfill({status:200,headers,json:{data:url.searchParams.get("category")==="shop"?[row(true)]:[row(false)],meta:{limit:Number(url.searchParams.get("limit")||20),has_more:false,next_cursor:null}}});
      if(url.pathname.includes("/api/v1/listings/"))return route.fulfill({status:200,headers,json:{data:row(url.pathname.endsWith(shopSlug)),meta:{version:"v1",request_id:crypto.randomUUID()}}});
      return route.fulfill({status:404,headers,body:"Unavailable"});
    });
  }
  const publicSlug=live?fixtures.residential:slug,commercialSlug=live?fixtures.shop:shopSlug;
  const ready=async image=>{await expect.poll(()=>image.evaluate(node=>node.src.startsWith("blob:")&&node.complete&&node.naturalWidth>0),{timeout:20000}).toBe(true);};
  const unavailable=async image=>{await expect.poll(()=>image.evaluate(node=>node.getAttribute("data-media-state")==="unavailable"&&new URL(node.src).pathname==="/room-point/images/photo-unavailable.svg"&&node.complete&&node.naturalWidth>0),{timeout:20000}).toBe(true);};
  const allUnavailable=async()=>{await expect.poll(()=>page.locator("main img").evaluateAll(nodes=>nodes.length>0&&nodes.every(node=>node.getAttribute("data-media-state")==="unavailable"&&node.complete&&node.naturalWidth>0)),{timeout:20000}).toBe(true);};
  const step=async(name,fn)=>{try{await fn();}catch(error){throw Error(name+": "+(error instanceof Error?error.message:"Media acceptance failed"));}proof.cases.push({name,status:"passed"});console.log(`Pages media: ${name} passed`);};
  try{
    await step("PIMG-01 residential thumbnail and query detail display",async()=>{
      await page.goto("http://localhost:3001/room-point/listings/");
      const card=page.locator("article").filter({has:page.getByRole("heading",{name:live?fixtures.residentialTitle:"Synthetic Pages Residence",exact:true})});
      await ready(card.locator("img"));await card.getByRole("link",{name:/View details/}).click();
      await expect.poll(()=>new URL(page.url()).searchParams.get("id")).toBe(publicSlug);await ready(page.locator("main img").first());
      await expect(page.getByRole("button",{name:"Show photo 1",exact:true})).toBeVisible();
    });
    await step("PIMG-02 gallery selection and commercial images",async()=>{
      if(!live){const revoked=await page.evaluate(()=>window.__mediaProof.revoked);await page.getByRole("button",{name:"Show photo 2",exact:true}).click();await ready(page.locator("main img").first());await expect.poll(()=>page.evaluate(()=>window.__mediaProof.revoked)).toBeGreaterThan(revoked);}
      await page.goto("http://localhost:3001/room-point/shops/");await ready(page.locator("article img").first());
      await page.getByRole("link",{name:/View details/}).first().click();await expect.poll(()=>new URL(page.url()).searchParams.get("id")).toBe(commercialSlug);await ready(page.locator("main img").first());
    });
    await step("PIMG-03 no capability in markup, persistence, logs or referrers",async()=>{
      const clean=await page.evaluate(()=>{const stored=JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]);return !/token=|\/storage\/v1\/(?:object|render)\/|access_token|refresh_token/.test(stored+document.documentElement.outerHTML);});
      assert.equal(clean,true);assert.equal(proof.auth_requests,0);assert.equal(proof.capability_log_leaks,0);assert.equal(proof.storage_referrer_leaks,0);assert.equal(proof.storage_auth_leaks,0);assert.equal(proof.page_errors,0);
    });
    await step("PIMG-04 tab departure drops pixels; return reauthorizes and honors revocation",async()=>{
      const before=proof.signed_requests;
      await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
      // The consistency policy may unmount the whole listing/gallery. In both
      // cases every old blob must be gone before a persisted-page restore.
      await expect.poll(()=>page.locator('main img[src^="blob:"]').count()).toBe(0);
      if(live)await onRevoke();else behavior="denied";
      await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
      await unavailable(page.locator("main img").first());assert.ok(proof.signed_requests>before);
      if(live)await onRestore();else behavior="normal";
    });
    if(!live){
      await step("PIMG-05 scheduled refresh and denied reauthorization",async()=>{
        await page.clock.install();await page.goto("http://localhost:3001/room-point/listings/view/?id="+slug);await ready(page.locator("main img").first());
        const before=proof.signed_requests;await page.clock.fastForward(55000);await expect.poll(()=>proof.signed_requests).toBeGreaterThan(before);await ready(page.locator("main img").first());
        behavior="denied";await page.clock.fastForward(55000);await unavailable(page.locator("main img").first());behavior="normal";await page.clock.resume();
      });
      await step("PIMG-06 Storage errors, wrong MIME, oversized bytes and decode errors use placeholders",async()=>{
        for(const value of ["storage-denied","wrong-mime","oversize","broken-jpeg"]){behavior=value;await page.goto("http://localhost:3001/room-point/listings/view/?id="+slug);await allUnavailable();}behavior="normal";
      });
      await step("PIMG-07 foreign/quarantine capabilities are rejected without following them",async()=>{
        for(const value of ["foreign","raw"]){
          // Finish leaving the previous document before taking a counter.
          // Its already-authorized thumbnails may still start while goto is
          // committing; they must not be attributed to the hostile new page.
          await page.goto("about:blank");
          networkSource=value;const before=proof.storage_requests;
          await page.goto("http://localhost:3001/room-point/listings/view/?id="+slug);await allUnavailable();assert.equal(proof.storage_requests,before);
        }networkSource="normal";
      });
    }
    assert.equal(proof.auth_requests,0);assert.equal(proof.capability_log_leaks,0);assert.equal(proof.page_errors,0);
    return proof;
  }finally{await context.close();await browser.close();}
}

export async function mockPagesAcceptance(){
  const browser=await chromium.launch({headless:true}),page=await browser.newPage();let remote=0;
  page.on("request",r=>{if(new URL(r.url()).hostname.endsWith("supabase.co"))remote++;});
  try{
    await page.goto("http://localhost:3001/room-point/listings/sunrise-girls-pg-shastri-nagar/");
    const image=page.locator("main img").first();
    await expect.poll(()=>image.evaluate(node=>node.complete&&node.naturalWidth>0&&new URL(node.src).pathname==="/room-point/images/room-pg-photo.jpg")).toBe(true);
    await page.getByRole("button",{name:"Show photo 2",exact:true}).click();await expect.poll(()=>image.evaluate(node=>node.complete&&node.naturalWidth>0&&new URL(node.src).pathname==="/room-point/images/room-private-photo.jpg")).toBe(true);
    await page.goto("http://localhost:3001/room-point/sign-in/");await page.getByLabel("Email address").fill("preview@example.test");await page.getByLabel("Password",{exact:true}).fill("synthetic-preview-password");
    await page.getByRole("button",{name:"Continue",exact:false}).first().click();await expect(page.getByRole("status")).toContainText("Mock mode is active");assert.equal(remote,0);
    console.log("Pages media: PIMG-08 normal mock export/base path/gallery and no remote Auth/API passed");
    return{name:"PIMG-08 normal mock export/base path/gallery and no remote Auth/API",status:"passed"};
  }finally{await browser.close();}
}
