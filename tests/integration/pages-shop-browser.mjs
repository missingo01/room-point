import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { initFixtureCodec, syntheticImage } from "./media-fixtures.mjs";

const site="http://localhost:3001/room-point",id="e6640000-0000-4000-8000-000000000001",photo="e6640000-0000-4000-8000-000000000002",city="e6640000-0000-4000-8000-000000000011",locality="e6640000-0000-4000-8000-000000000012",canary="SHOP_MEDIA_CANARY";
const slug="shop-created-after-export/"+"commercial-".repeat(12);
const row=(reference=slug,patch={})=>({id,slug:reference,kind:"shop",category:"shop",title:"SHOP_RUNTIME_APPROVED",city:"Méerut",locality:"Synthetic locality",rent:8000,deposit:1000,description:"Synthetic independently approved commercial property.",amenities:["Shutter"],house_rules:["Respect building hours"],availability:"available_now",approved_photo_ids:[photo],reviewed_for_publication:true,updated_at:"2026-12-30T15:00:00Z",shop_category:"Stationery",business_hours:"09:00–18:00",meals:"RESIDENTIAL_FIELD_CANARY",bedrooms:"RESIDENTIAL_FIELD_CANARY",occupancy:"RESIDENTIAL_FIELD_CANARY",owner_contact:"PRIVATE_CONTACT_CANARY",exact_address:"PRIVATE_ADDRESS_CANARY",payload:{title:"PRIVATE_PENDING_CANARY"},...patch});
const residence=reference=>row(reference,{kind:"residential",category:"pg",title:"RESIDENTIAL_RUNTIME_APPROVED",meals:"Meals included",occupancy:"Single",shop_category:"SHOP_ONLY_CANARY",business_hours:"SHOP_ONLY_CANARY"});
export async function shopBrowserAcceptance(mode="staging",evidenceDirectory){
  await initFixtureCodec();const jpeg=Buffer.from(syntheticImage("jpeg")),browser=await chromium.launch({headless:true}),base="https://"+(mode==="production"?"xlixjbcuvlpkdjdysqaw":"ggoqxphkqmivoikxolgt")+".supabase.co";
  const proof={mode,cases:[],auth_requests:0,writes:0,credential_headers:0,storage_credentials:0,storage_referrers:0,unexpected_egress:0,page_errors:0,capability_logs:0};
  async function step(name,fn){
    const context=await browser.newContext({serviceWorkers:"block"}),page=await context.newPage(),pending=[],queries=[],catalogs=[];
    const state={title:"SHOP_RUNTIME_APPROVED",behavior:"healthy",paginate:false,catalogPages:false};
    await page.clock.install();
    page.on("pageerror",()=>proof.page_errors++);page.on("console",m=>{if(m.text().includes(canary))proof.capability_logs++;});
    if(mode!=="mock")await context.addInitScript(()=>localStorage.setItem("roommx-owner-prototype-v1",JSON.stringify({listings:[{type:"Shop",status:"Published",title:"PRIVATE_LOCAL_SHOP_CANARY"}]})));
    await context.route("**/*",async route=>{
      const request=route.request(),url=new URL(request.url()),h=request.headers();
      if(url.origin==="http://localhost:3001")return route.continue();
      if(url.origin!==base){proof.unexpected_egress++;return route.abort();}
      if(url.pathname.includes("/auth/v1/")){proof.auth_requests++;return route.abort();}
      if(!["GET","OPTIONS"].includes(request.method())){proof.writes++;return route.abort();}
      if(h.authorization||h.cookie)proof.credential_headers++;
      const headers={"Access-Control-Allow-Origin":"http://localhost:3001","Access-Control-Allow-Headers":"apikey,content-type,x-request-id,authorization","Access-Control-Allow-Methods":"GET,OPTIONS","Cache-Control":"no-store"};
      if(request.method()==="OPTIONS")return route.fulfill({status:204,headers});
      if(url.pathname.includes("/storage/v1/object/sign/")){if(h.apikey||h.authorization||h.cookie)proof.storage_credentials++;if(h.referer)proof.storage_referrers++;return route.fulfill({status:200,headers:{...headers,"Content-Type":"image/jpeg"},body:jpeg});}
      if(url.pathname.includes("/api/v1/media/")){const media=url.pathname.split("/").at(-1),variant=url.searchParams.get("variant");return route.fulfill({status:200,headers,json:{data:{url:base+"/storage/v1/object/sign/listing-media/"+[media,media,media,media,media,variant+".jpg"].join("/")+"?token="+canary,expires_in:60,variant},meta:{version:"v1",request_id:crypto.randomUUID()}}});}
      if(url.pathname.endsWith("/v1/listing-filters")){
        catalogs.push(new URLSearchParams(url.search));if(state.behavior==="catalog-error")return route.fulfill({status:503,headers,json:{error:{message:"PRIVATE_CATALOG_CANARY"}}});
        const kind=url.searchParams.get("kind"),local=url.searchParams.has("city")||url.searchParams.has("city_id"),next=url.searchParams.has("cursor"),limit=Number(url.searchParams.get("limit")||20);
        const cities=state.catalogPages?Array.from({length:limit},(_,i)=>({id:"e6640000-0000-4000-8000-"+String(i+100).padStart(12,"0"),name:(next?"Next shop city ":"Shop city ")+i,state:"Synthetic"})):[{id:city,name:"Méerut",state:"Synthetic"}];
        return route.fulfill({status:200,headers,json:{data:{kind,cities:local?[]:cities,localities:local?[{id:locality,city_id:city,name:"Synthetic locality"}]:[]},meta:{version:"v1",mode:local?"localities":"cities",limit,has_more:state.catalogPages&&!local&&!next,next_cursor:state.catalogPages&&!local&&!next?"shop_catalog_next":null}}});
      }
      if(!url.pathname.includes("/v1/listings")){proof.unexpected_egress++;return route.abort();}
      queries.push(new URLSearchParams(url.search));
      const detail=!url.pathname.endsWith("/v1/listings"),kind=url.searchParams.get("kind"),reference=detail?decodeURIComponent(url.pathname.split("/").at(-1)):slug;
      const isShop=detail?!reference.startsWith("residential"):kind==="shop",second=url.searchParams.has("cursor"),limit=Number(url.searchParams.get("limit")||20);
      let data=isShop?row(reference,{title:second?"SHOP_SECOND_PUBLIC":state.title}):residence(reference);
      if(state.behavior==="foreign")data=isShop?residence(reference):row(reference);
      if(state.behavior==="pending")data={...data,reviewed_for_publication:false};if(state.behavior==="missing-fields")data={...data,shop_category:null};
      if(state.behavior==="html")data={...data,business_hours:'<svg onload="window.__shopInjection=true">Text only</svg>'};
      const payload=detail&&state.behavior==="missing"?{status:404,headers,json:{error:{code:"LISTING_NOT_FOUND",message:"PRIVATE_UNPUBLISHED_CANARY"}}}:{status:200,headers,json:{data:detail?data:state.behavior==="empty"||state.behavior==="missing"?[]:[data],meta:{version:"v1",limit,has_more:state.paginate&&!second,next_cursor:state.paginate&&!second?"shop_next":null}}};
      if(state.behavior==="slow"){await new Promise(resolve=>pending.push(resolve));}
      if(state.behavior==="offline")return route.abort();
      if(state.behavior==="error")return route.fulfill({status:503,headers,json:{error:{message:"PRIVATE_PROVIDER_CANARY"}}});
      if(state.behavior==="malformed")return route.fulfill({status:200,headers,body:"PRIVATE_BROKEN_JSON"});
      return route.fulfill(payload).catch(()=>{});
    });
    const ready=(title=state.title)=>expect(page.getByRole("heading",{name:title,exact:true})).toBeVisible();
    const clean=async()=>{const text=await page.locator("main").innerText();assert.equal(/PRIVATE_|RESIDENTIAL_FIELD_CANARY|Corner retail shop near campus/.test(text),false);};
    try{await fn({page,context,state,pending,queries,catalogs,ready,clean});proof.cases.push({name,status:"passed"});console.log("Shop integration: "+name+" passed");}
    catch(error){throw new Error(name+": "+(error instanceof Error?error.message:"unavailable"));}
    finally{for(const release of pending)release();await context.close();}
  }
  try{
    if(mode==="mock")await step("SHOP-MOCK fictional directory and static detail keep Auth/API inert",async({page})=>{await page.goto(site+"/shops/");await expect(page.getByText(/All listings are fictional prototype data/)).toBeVisible();await page.goto(site+"/shops/view/?id=unbuilt-shop");await expect(page.getByRole("heading",{name:"Shop details are in demo mode"})).toBeVisible();});
    else if(mode==="invalid"||mode==="missing")await step("SHOP-CFG "+mode+" never substitutes demo shops",async({page,queries,clean})=>{for(const path of ["/shops/","/shops/view/?id=unbuilt-shop"]){await page.goto(site+path);await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await clean();}assert.equal(queries.length,0);});
    else{
      await step("SHOP-01 "+mode+" browse and post-build static detail display only approved commercial facts",async({page,queries,ready,clean})=>{
        await page.goto(site+"/shops/");await expect(page.getByRole("heading",{name:"Find a published shop",exact:true})).toBeVisible();await ready();assert.equal(queries.at(-1).get("kind"),"shop");assert.equal(queries.at(-1).get("category"),"shop");await clean();await expect.poll(()=>page.locator('article img[src^="blob:"]').count()).toBeGreaterThan(0);
        await page.getByRole("link",{name:/View details/}).click();await expect.poll(()=>new URL(page.url()).pathname).toBe("/room-point/shops/view/");await expect.poll(()=>new URL(page.url()).searchParams.get("id")).toBe(slug);await ready();await expect(page.getByText("09:00–18:00",{exact:true})).toBeVisible();await expect(page.getByText("Stationery",{exact:true})).toBeVisible();await clean();assert.equal((await page.reload()).status(),200);await ready();await expect(page.getByRole("link",{name:/Back to shops/})).toHaveAttribute("href","/room-point/shops/");
      });
      if(mode==="staging"){
        await step("SHOP-02 filters and paged location suggestions remain server-bound commercial queries",async({page,state,queries,catalogs,ready})=>{
          await page.goto(site+"/shops/?type=Shop&city=M%C3%A9erut&locality=Synthetic%20locality&minRent=0&maxRent=10000&sort=rent-low");await ready();assert.equal(queries.at(-1).get("sort"),"rent_asc");assert.equal(queries.at(-1).get("min_rent"),"0");assert.equal(queries.at(-1).has("meals"),false);await expect(page.getByLabel("Accommodation",{exact:true})).toHaveCount(0);await expect(page.getByLabel("Meals",{exact:true})).toHaveCount(0);
          await page.getByLabel("Maximum monthly rent (₹)").fill("9000");await page.getByRole("button",{name:"Apply filters"}).click();await ready();await expect.poll(()=>queries.at(-1).get("max_rent")).toBe("9000");assert.equal(new URL(page.url()).pathname,"/room-point/shops/");assert.ok(catalogs.every(q=>q.get("kind")==="shop"));
          await page.goto(site+"/shops/?city_id="+city+"&locality_id="+locality);await ready();await expect(page.getByRole("link",{name:"Change city"})).toBeVisible();assert.equal(queries.at(-1).get("locality_id"),locality);
          state.behavior="catalog-error";await page.goto(site+"/shops/");await expect(page.getByRole("button",{name:"Retry city suggestions"})).toBeVisible();state.behavior="healthy";state.catalogPages=true;await page.getByRole("button",{name:"Retry city suggestions"}).click();await page.getByRole("button",{name:"More city suggestions"}).click();await expect(page.locator("#public-cities option").first()).toHaveAttribute("value","Next shop city 0");
        });
        await step("SHOP-03 cursor next/first and browser history preserve filters and the shop route",async({page,state,queries,ready})=>{
          state.paginate=true;await page.goto(site+"/shops/?city=M%C3%A9erut&limit=1");await ready();await page.getByRole("link",{name:/Next listings/}).click();await ready("SHOP_SECOND_PUBLIC");assert.equal(new URL(page.url()).searchParams.get("cursor"),"shop_next");await page.goBack();await page.clock.runFor(1);await ready();await page.goForward();await page.clock.runFor(1);await ready("SHOP_SECOND_PUBLIC");await page.getByRole("link",{name:"First page",exact:true}).click();await ready();assert.equal(queries.at(-1).has("cursor"),false);assert.equal(queries.at(-1).get("city"),"Méerut");
        });
        await step("SHOP-04 loading, empty and failure/retry never fall back to mock or pending content",async({page,state,pending,ready,clean})=>{
          state.behavior="slow";await page.goto(site+"/shops/");await expect(page.getByRole("heading",{name:"Loading published listings…"})).toBeVisible();await expect.poll(()=>pending.length).toBe(1);state.behavior="healthy";pending.shift()();await ready();state.behavior="empty";await page.goto(site+"/shops/");await expect(page.getByRole("heading",{name:"No published shops match"})).toBeVisible();await clean();
          for(const behavior of ["error","offline","malformed","pending","missing-fields"]){state.behavior=behavior;await page.goto(site+"/shops/");await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await clean();state.behavior="healthy";await page.getByRole("button",{name:"Try again",exact:true}).click();await ready();}
        });
        await step("SHOP-05 domain substitution and invalid residential selectors fail closed; business text is escaped",async({page,state,ready,clean})=>{
          for(const path of ["/shops/?category=pg","/shops/?kind=residential","/shops/?meals=","/shops/?shop_category=Office"]){await page.goto(site+path);await expect(page.getByRole("heading",{name:"Check your search link"})).toBeVisible();await expect(page.getByRole("link",{name:"Browse published shops"})).toHaveAttribute("href","/room-point/shops/");}
          state.behavior="foreign";for(const path of ["/shops/","/listings/"]){await page.goto(site+path);await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();}state.behavior="healthy";await page.goto(site+"/shops/view/?id=residential-only");await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await expect(page.getByRole("heading",{name:"RESIDENTIAL_RUNTIME_APPROVED"})).toHaveCount(0);
          state.behavior="html";await page.goto(site+"/shops/view/?id=shop-text");await ready();await expect(page.locator('[aria-label="Commercial property details"]')).toContainText('<svg onload="window.__shopInjection=true">');assert.equal(await page.evaluate(()=>window.__shopInjection),undefined);await clean();
        });
        await step("SHOP-06 shared expiry/session invalidation removes withdrawn shop data and pixels",async({page,state,ready,clean})=>{
          await page.goto(site+"/shops/view/?id=shop-withdrawal");await ready();state.behavior="missing";await page.clock.fastForward(30010);await expect(page.getByRole("heading",{name:"Listing no longer available"})).toBeVisible();await expect(page.locator('main img[src^="blob:"]')).toHaveCount(0);await expect(page.getByRole("link",{name:"Browse published shops"})).toBeVisible();await clean();
          state.behavior="healthy";await page.goto(site+"/shops/");await ready();state.behavior="empty";await page.evaluate(()=>window.dispatchEvent(new Event("room-point:public-views-invalidated")));await page.clock.runFor(1);await expect(page.getByRole("heading",{name:"No published shops match"})).toBeVisible();
        });
        await step("SHOP-07 invalid references, legacy generic links and true static 404s preserve commercial navigation",async({page,ready})=>{
          for(const query of ["","?id=a&id=b","?id=a&kind=shop"]){await page.goto(site+"/shops/view/"+query);await expect(page.getByRole("heading",{name:"Shop reference invalid"})).toBeVisible();}
          await page.goto(site+"/listings/view/?id=legacy-shop");await ready();await expect(page.getByRole("link",{name:/Back to shops/})).toBeVisible();await expect(page.getByRole("heading",{name:"Commercial details"})).toBeVisible();assert.equal((await page.goto(site+"/shops/unbuilt-pretty-route/")).status(),404);
        });
        await step("SHOP-08 narrow shop browse/detail keeps controls and bounded commercial text usable",async({page,state,ready})=>{
          await page.setViewportSize({width:390,height:844});state.title="Shop "+"X".repeat(100);await page.goto(site+"/shops/");await ready();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);if(evidenceDirectory)await page.screenshot({path:evidenceDirectory+"/shop-mobile.png",fullPage:true});await page.getByRole("link",{name:/View details/}).click();await expect(page.getByRole("heading",{name:"Commercial details"})).toBeVisible();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        });
      }else await step("SHOP-PROD public failure never substitutes fictional production shops",async({page,state,clean})=>{state.behavior="error";await page.goto(site+"/shops/");await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await clean();});
    }
    for(const key of ["auth_requests","writes","credential_headers","storage_credentials","storage_referrers","unexpected_egress","page_errors","capability_logs"])assert.equal(proof[key],0,key);
    return proof;
  }finally{await browser.close();}
}
