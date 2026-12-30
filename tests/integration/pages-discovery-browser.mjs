import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const staging="https://ggoqxphkqmivoikxolgt.supabase.co",production="https://xlixjbcuvlpkdjdysqaw.supabase.co";
const site="http://localhost:3001/room-point",id="e6620000-0000-4000-8000-000000000001",second="e6620000-0000-4000-8000-000000000002",cityId="e6620000-0000-4000-8000-000000000011",localityId="e6620000-0000-4000-8000-000000000012";
export const staticRow=(slug="created-after-export",patch={})=>({id,slug,kind:"residential",category:"pg",title:"RUNTIME_ONLY_APPROVED_TITLE",city:"Méerut",locality:"Synthetic locality",rent:5000,deposit:0,description:"Synthetic public residence for the static runtime rehearsal.",amenities:["Study desk"],house_rules:[],meals:"Meals not included",furnishing:"Furnished",availability:"available_now",approved_photo_ids:[second],reviewed_for_publication:true,updated_at:"2026-12-30T08:00:00Z",...patch});

export async function discoveryBrowserAcceptance(mode="staging",evidenceDirectory) {
  const browser=await chromium.launch({headless:true}),context=await browser.newContext({serviceWorkers:"block",viewport:{width:1280,height:900}}),page=await context.newPage();
  const proof={mode,cases:[],auth_requests:0,writes:0,credential_headers:0,unexpected_egress:0,page_errors:0},base=mode==="production"?production:staging;
  let behavior="healthy",lastQuery,apiCalls=0,releaseSlow,slowStarted;
  page.on("pageerror",()=>proof.page_errors++);
  await context.addInitScript(()=>{
    localStorage.setItem("roommx-owner-prototype-v1",JSON.stringify({listings:[{id:"rmx-101",title:"PRIVATE_PENDING_LOCAL_CANARY",status:"Published",type:"PG",rent:"1"}]}));
    localStorage.setItem("roommx-admin-config-v1",JSON.stringify({siteName:"PRIVATE_LOCAL_BRAND_CANARY",logoUrl:"https://untrusted.example.test/logo.png"}));
  });
  await context.route("**/*",async route=>{
    const r=route.request(),url=new URL(r.url());
    if(url.origin==="http://localhost:3001")return route.continue();
    if(url.origin!==base){proof.unexpected_egress++;return route.abort();}
    if(url.pathname.includes("/auth/v1/")){proof.auth_requests++;return route.abort();}
    if(!["GET","OPTIONS"].includes(r.method())){proof.writes++;return route.abort();}
    if(r.headers().authorization||r.headers().cookie)proof.credential_headers++;
    const headers={"Access-Control-Allow-Origin":"http://localhost:3001","Access-Control-Allow-Headers":"apikey,content-type,x-request-id","Access-Control-Allow-Methods":"GET,OPTIONS","Cache-Control":"no-store"};
    if(r.method()==="OPTIONS")return route.fulfill({status:204,headers});
    if(url.pathname.includes("/v1/media/"))return route.fulfill({status:404,headers,json:{error:{code:"MEDIA_NOT_FOUND",message:"Unavailable"}}});
    apiCalls++;
    if(url.pathname.endsWith("/v1/listing-filters")){
      if(behavior==="catalog-error")return route.fulfill({status:503,headers,json:{error:{message:"PRIVATE_PROVIDER_MESSAGE"}}});
      const local=url.searchParams.has("city")||url.searchParams.has("city_id"),next=url.searchParams.has("cursor"),limit=Number(url.searchParams.get("limit")||20);
      const choices=Array.from({length:limit},(_,i)=>({id:"e6620000-0000-4000-8000-"+String(i+100).padStart(12,"0"),name:next?"Next synthetic city "+i:"Synthetic city "+i,state:"Synthetic"}));
      return route.fulfill({status:200,headers,json:{data:{kind:"residential",cities:local?[]:behavior==="catalog-pages"?choices:[{id:cityId,name:"Méerut",state:"Synthetic"}],localities:local?[{id:localityId,city_id:cityId,name:"Synthetic locality"}]:[]},meta:{mode:local?"localities":"cities",limit,has_more:behavior==="catalog-pages"&&!local&&!next,next_cursor:behavior==="catalog-pages"&&!local&&!next?"next_catalog":null}}});
    }
    if(!url.pathname.includes("/v1/listings")){proof.unexpected_egress++;return route.abort();}
    if(behavior==="slow"||behavior==="race"){
      const active=behavior;slowStarted?.();await new Promise(resolve=>{releaseSlow=resolve;});
      if(active==="race")return route.fulfill({status:200,headers,json:{data:staticRow("old-reference",{title:"OLD_RESPONSE_CANARY"})}}).catch(()=>{});
    }
    if(behavior==="offline")return route.abort();
    if(behavior==="error")return route.fulfill({status:503,headers,json:{error:{code:"LISTINGS_UNAVAILABLE",message:"PRIVATE_PROVIDER_MESSAGE"}}});
    if(behavior==="bad-json")return route.fulfill({status:200,headers,body:"PRIVATE malformed body"});
    const detail=!url.pathname.endsWith("/v1/listings");
    if(detail){
      if(behavior==="not-found")return route.fulfill({status:404,headers,json:{error:{code:"LISTING_NOT_FOUND",message:"Not found"}}});
      const slug=decodeURIComponent(url.pathname.split("/").at(-1));
      return route.fulfill({status:200,headers,json:{data:staticRow(slug,behavior==="unsafe"?{reviewed_for_publication:false}:{owner_id:"PRIVATE_OWNER",exact_address:"PRIVATE_ADDRESS",payload:{title:"PRIVATE_PENDING_CANARY"}})}});
    }
    lastQuery=new URLSearchParams(url.search);
    const limit=Number(url.searchParams.get("limit")||20),cursor=url.searchParams.get("cursor");
    let data=behavior==="empty"?[]:[staticRow(cursor?"second-cursor-page":"created-after-export",cursor?{id:second,title:"SECOND_PAGE_PUBLIC_TITLE"}:{})];
    if(behavior==="unsafe")data=[staticRow("not-approved",{reviewed_for_publication:false})];
    return route.fulfill({status:200,headers,json:{data,meta:{limit,has_more:behavior==="pagination"&&!cursor,next_cursor:behavior==="pagination"&&!cursor?"next_page":null}}});
  });
  const step=async(name,fn)=>{await fn();proof.cases.push({name,status:"passed"});console.log("Static discovery: "+name+" passed");};
  const noFixtures=async()=>{const text=await page.locator("main").innerText();for(const value of ["Sunrise Girls PG","Bright private room","PRIVATE_","OLD_RESPONSE_CANARY"])assert.equal(text.includes(value),false);};
  try{
    if(mode==="invalid"||mode==="missing"){
      await step("STATIC-CFG "+mode+" configuration never becomes demo",async()=>{await page.goto(site+"/");await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await noFixtures();assert.equal(apiCalls,0);});
    }else{
      await step("STATIC-01 "+mode+" home and unseen query-detail shell use runtime public data",async()=>{
        await page.goto(site+"/");await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();await noFixtures();
        await page.getByRole("link",{name:/View details/}).first().click();await expect.poll(()=>new URL(page.url()).searchParams.get("id")).toBe("created-after-export");
        await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE",exact:true})).toBeVisible();await noFixtures();
      });
      if(mode==="staging"){
        await step("STATIC-02 slow then healthy API shows loading without fixture substitution",async()=>{
          behavior="slow";const started=new Promise(resolve=>{slowStarted=resolve;});await page.goto(site+"/listings/");await started;
          await expect(page.getByRole("heading",{name:"Loading published listings…"})).toBeVisible();await noFixtures();behavior="healthy";releaseSlow();slowStarted=undefined;
          await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();
        });
        await step("STATIC-03 empty results, unavailable/offline/malformed responses and retry remain distinct",async()=>{
          behavior="empty";await page.goto(site+"/listings/");await expect(page.getByRole("heading",{name:"No published stays match"})).toBeVisible();await noFixtures();
          for(const state of ["error","offline","bad-json","unsafe"]){behavior=state;await page.goto(site+"/listings/");await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await noFixtures();behavior="healthy";await page.getByRole("button",{name:"Try again",exact:true}).click();await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();}
        });
        await step("STATIC-04 GET filters, legacy aliases, IDs and cursor navigation reach the API",async()=>{
          behavior="healthy";await page.goto(site+"/listings/?type=PG&city=M%C3%A9erut&locality=Synthetic%20locality&minRent=0&maxRent=7000&meals=false&sort=rent-low");
          await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();assert.equal(lastQuery.get("category"),"pg");assert.equal(lastQuery.get("meals"),"not_included");assert.equal(lastQuery.get("sort"),"rent_asc");assert.equal(lastQuery.get("city"),"Méerut");
          await page.getByLabel("Maximum monthly rent (₹)").fill("8000");await page.getByRole("button",{name:"Apply filters"}).click();await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();assert.equal(lastQuery.get("max_rent"),"8000");assert.equal(lastQuery.has("cursor"),false);
          await page.goto(site+"/listings/?city_id="+cityId+"&locality_id="+localityId);await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();assert.equal(lastQuery.get("city_id"),cityId);await expect(page.getByRole("link",{name:"Change city"})).toBeVisible();
          behavior="pagination";await page.goto(site+"/listings/?limit=1");await page.getByRole("link",{name:/Next listings/}).click();await expect(page.getByRole("heading",{name:"SECOND_PAGE_PUBLIC_TITLE"})).toBeVisible();assert.equal(new URL(page.url()).searchParams.get("cursor"),"next_page");
          await page.goBack();await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();await page.goForward();await expect(page.getByRole("heading",{name:"SECOND_PAGE_PUBLIC_TITLE"})).toBeVisible();behavior="healthy";
        });
        await step("STATIC-05 invalid links fail visibly and location suggestions have bounded pages/retry",async()=>{
          await page.goto(site+"/listings/?category=shop");await expect(page.getByRole("heading",{name:"Check your search link"})).toBeVisible();await noFixtures();
          behavior="catalog-error";await page.goto(site+"/listings/");await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();await expect(page.getByRole("button",{name:"Retry city suggestions"})).toBeVisible();behavior="catalog-pages";await page.getByRole("button",{name:"Retry city suggestions"}).click();await page.getByRole("button",{name:"More city suggestions"}).click();await expect(page.locator("#public-cities option").first()).toHaveAttribute("value","Next synthetic city 0");behavior="healthy";
        });
        await step("STATIC-06 missing/private details, stale response races and timeout fail closed",async()=>{
          behavior="not-found";await page.goto(site+"/listings/view/?id=not-public");await expect(page.getByRole("heading",{name:"Listing no longer available"})).toBeVisible();await noFixtures();
          behavior="error";await page.goto(site+"/listings/view/?id=temporary");await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();behavior="healthy";await page.getByRole("button",{name:"Try again",exact:true}).click();await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();
          behavior="race";const started=new Promise(resolve=>{slowStarted=resolve;});await page.goto(site+"/listings/view/?id=old-reference");await started;behavior="healthy";
          await page.evaluate(()=>window.history.pushState(null,"","/room-point/listings/view/?id=new-reference"));await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();releaseSlow();slowStarted=undefined;await noFixtures();
          await page.clock.install();behavior="slow";const pending=new Promise(resolve=>{slowStarted=resolve;});await page.goto(site+"/listings/view/?id=timeout");await pending;await page.clock.fastForward(12500);await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();behavior="healthy";releaseSlow();slowStarted=undefined;await page.clock.resume();
        });
        await step("STATIC-07 responsive shell keeps controls usable and unknown pretty paths remain true 404",async()=>{
          await page.setViewportSize({width:390,height:844});await page.goto(site+"/listings/");await expect(page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"})).toBeVisible();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
          assert.equal(await page.getByRole("heading",{name:"RUNTIME_ONLY_APPROVED_TITLE"}).evaluate(element=>element.scrollWidth<=element.clientWidth),true,"Long titles must wrap within the card");
          if(evidenceDirectory)await page.screenshot({path:evidenceDirectory+"/mobile-public-browse.png",fullPage:true});
          const unknown=await page.goto(site+"/listings/unbuilt-pretty-route/");assert.equal(unknown.status(),404);
        });
      }else{
        await step("STATIC-PROD production outage has no fixture fallback",async()=>{behavior="error";await page.goto(site+"/");await expect(page.getByRole("heading",{name:"Listings temporarily unavailable"})).toBeVisible();await noFixtures();});
      }
    }
    assert.equal(proof.auth_requests,0);assert.equal(proof.writes,0);assert.equal(proof.credential_headers,0);assert.equal(proof.unexpected_egress,0);assert.equal(proof.page_errors,0);
    return proof;
  }finally{releaseSlow?.();await context.close();await browser.close();}
}
