import assert from "node:assert/strict";
import test from "node:test";
import { createPublicDiscoveryClient, PublicReadError, readPublicListing } from "../../src/lib/backend/public-discovery.ts";
import { browseSearch, browseHref, listingHref } from "../../src/features/discovery/search.ts";

const id="e6620000-0000-4000-8000-000000000001",other="e6620000-0000-4000-8000-000000000002";
const row=()=>({id,slug:"new-after-export",kind:"residential",category:"pg",title:"Synthetic current residence",city:"Méerut",locality:"Synthetic locality",rent:5000,deposit:0,description:"Synthetic public information for static shell tests.",amenities:["Study desk"],availability:"available_now",approved_photo_ids:[other],reviewed_for_publication:true,updated_at:"2026-12-30T08:00:00Z"});
const response=(data,meta={limit:20,has_more:false,next_cursor:null})=>new Response(JSON.stringify({data,meta}),{headers:{"content-type":"application/json","cache-control":"no-store"}});
const client=(fetcher,extra={})=>createPublicDiscoveryClient({baseUrl:"https://api.example.test/api",publishableKey:"sb_publishable_static_unit_fixture",fetcher,...extra});
const safeError=e=>e instanceof PublicReadError&&!e.message.includes("PRIVATE");

test("public transport is anonymous, read-only, no-store and encodes a whole slug segment",async()=>{
  const calls=[],slug="new location/"+"x".repeat(220);
  const c=client(async(url,init)=>{calls.push({url,init});return response({...row(),slug});});
  const result=await c.detail(slug);
  assert.equal(result.slug,slug);assert.equal(calls[0].url,"https://api.example.test/api/v1/listings/"+encodeURIComponent(slug));
  const init=calls[0].init;assert.equal(init.method,"GET");assert.equal(init.cache,"no-store");assert.equal(init.credentials,"omit");assert.equal(init.redirect,"error");assert.equal(init.referrerPolicy,"no-referrer");
  assert.deepEqual(Object.keys(init.headers).sort(),["Accept","apikey"]);assert.equal(init.body,undefined);
});
test("projection strips unknown private fields and rejects unapproved or malformed public rows",()=>{
  const original={...row(),owner_id:"PRIVATE",exact_address:"PRIVATE",storage_path:"PRIVATE",payload:{title:"PRIVATE"}},publicRow=readPublicListing(original);
  assert.equal(JSON.stringify(publicRow).includes("PRIVATE"),false);assert.equal(publicRow.city,"Méerut");
  for(const patch of [{reviewed_for_publication:false},{approved_photo_ids:[]},{approved_photo_ids:[other,other]},{approved_photo_ids:["PRIVATE"]},{kind:"shop"},{rent:NaN},{rent:0},{deposit:-1},{title:"x"},{amenities:[{}]},{description:"short"},{updated_at:"bad"},{house_rules:[{}]}])assert.throws(()=>readPublicListing({...row(),...patch}),safeError);
  publicRow.amenities.push("Changed");assert.deepEqual(original.amenities,["Study desk"]);
  const shop={...row(),kind:"shop",category:"shop",shop_category:"Retail"};
  assert.equal(readPublicListing({...shop,business_hours:"x".repeat(500)}).business_hours.length,500);
  assert.throws(()=>readPublicListing({...shop,business_hours:"x".repeat(501)}),safeError);
});
test("browse retains bounded cursor metadata, passes exact filters and rejects cross-domain/duplicate rows",async()=>{
  const params=new URLSearchParams({kind:"residential",limit:"1",city:"Méerut",meals:"not_included",sort:"rent_desc"});
  const c=client(async(url)=>{assert.equal(new URL(url).searchParams.get("meals"),"not_included");return response([row()],{limit:1,has_more:true,next_cursor:"next_page"});});
  const page=await c.browse(params);assert.equal(page.meta.next_cursor,"next_page");assert.equal(page.data.length,1);
  for(const [rows,meta]of [[[row(),row()],{limit:20,has_more:false,next_cursor:null}],[[{...row(),kind:"shop",category:"shop"}],{limit:20,has_more:false,next_cursor:null}],[[],{limit:20,has_more:true,next_cursor:"next"}],[[row()],{limit:51,has_more:false,next_cursor:null}],[[row()],{limit:20,has_more:false,next_cursor:"unexpected"}]])await assert.rejects(client(async()=>response(rows,meta)).browse(),safeError);
  await assert.rejects(client(async()=>response([row()],{limit:1,has_more:true,next_cursor:"same"})).browse(new URLSearchParams({limit:"1",cursor:"same"})),safeError);
  await assert.rejects(c.browse(new URLSearchParams({limit:"2"})),safeError);
});
test("a valid empty page is distinguishable from malformed JSON, envelopes, mismatched slugs and provider errors",async()=>{
  assert.deepEqual((await client(async()=>response([])).browse()).data,[]);
  for(const fetcher of [async()=>new Response("PRIVATE not JSON",{headers:{"cache-control":"no-store"}}),async()=>new Response(JSON.stringify({}),{headers:{"cache-control":"no-store"}}),async()=>{throw Error("PRIVATE transport detail");},async()=>new Response(JSON.stringify({error:{code:"DB_ERROR",message:"PRIVATE SQL"}}),{status:503,headers:{"cache-control":"no-store"}}),async()=>new Response("Unavailable",{status:404,headers:{"cache-control":"no-store"}})])await assert.rejects(client(fetcher).browse(),safeError);
  await assert.rejects(client(async()=>response({...row(),slug:"other"})).detail("requested"),safeError);
  await assert.rejects(client(async()=>new Response(JSON.stringify({error:{code:"LISTING_NOT_FOUND",message:"PRIVATE"}}),{status:404,headers:{"cache-control":"no-store"}})).detail("missing"),e=>safeError(e)&&e.kind==="not-found");
  await assert.rejects(client(async()=>new Response(JSON.stringify({error:{code:"INVALID_DISCOVERY_QUERY",message:"PRIVATE"}}),{status:400,headers:{"cache-control":"no-store"}})).browse(),e=>safeError(e)&&e.kind==="invalid");
});
test("cancellation and timeout terminate requests; no insecure or privileged configuration reaches transport",async()=>{
  const pending=async(_,init)=>new Promise((_,reject)=>{if(init.signal.aborted)reject(Error("PRIVATE aborted"));else init.signal.addEventListener("abort",()=>reject(Error("PRIVATE aborted")),{once:true});});
  await assert.rejects(client(pending,{timeoutMs:10}).browse(),safeError);
  const controller=new AbortController(),request=client(pending).detail("new-after-export",controller.signal);controller.abort();await assert.rejects(request,safeError);
  for(const config of [{baseUrl:"http://external.example.test"},{baseUrl:"https://user:pass@example.test"},{baseUrl:"https://api.example.test/?token=PRIVATE"},{publishableKey:"not_a_public_key"},{configure:()=>{throw Error("PRIVATE config");}}]){
    let called=false;await assert.rejects(client(async()=>{called=true;return response([]);},config).browse(),safeError);assert.equal(called,false);
  }
});
test("location catalogs validate mode, domain, pagination and safe location projections",async()=>{
  const payload={kind:"residential",cities:[{id,name:"Méerut",state:"Synthetic",owner_contact:"PRIVATE"}],localities:[]};
  const c=client(async()=>response(payload,{mode:"cities",limit:20,has_more:false,next_cursor:null}));
  const page=await c.locations();assert.deepEqual(page.data.cities,[{id,name:"Méerut",state:"Synthetic"}]);assert.equal(JSON.stringify(page).includes("PRIVATE"),false);
  await assert.rejects(c.locations(new URLSearchParams({city_id:id})),safeError);
  const local=client(async()=>response({kind:"residential",cities:[],localities:[{id:other,city_id:id,name:"Synthetic locality"}]},{mode:"localities",limit:20,has_more:false,next_cursor:null}));
  assert.equal((await local.locations(new URLSearchParams({city_id:id}))).data.localities[0].city_id,id);
  await assert.rejects(client(async()=>response({...payload,kind:"shop"},{mode:"cities",limit:20,has_more:false,next_cursor:null})).locations(),safeError);
});
test("browser URL aliases normalize to API filters while residential and cursor scope remain intact",()=>{
  const params=browseSearch(new URLSearchParams({type:"Private room",city:" Méerut ",locality:"All localities",minRent:"0",maxRent:"9000",meals:"false",sort:"rent-low",page:"1"}));
  assert.deepEqual(Object.fromEntries(params),{kind:"residential",category:"private_room",city:"Méerut",min_rent:"0",max_rent:"9000",meals:"not_included",sort:"rent_asc",limit:"12"});
  assert.equal(new URL(browseHref(params,"opaque_cursor"),"https://site.example.test").searchParams.get("cursor"),"opaque_cursor");
  params.set("cursor","old");assert.equal(new URL(browseHref(params),"https://site.example.test").searchParams.has("cursor"),false);
  assert.equal(listingHref("new/slug ?"),"/listings/view/?id=new%2Fslug%20%3F");
});
test("ambiguous, unbounded or commercial residential search links fail instead of broadening silently",()=>{
  for(const value of ["category=shop","kind=shop","category=pg&type=PG","limit=1&limit=2","owner_id=PRIVATE","city_id=bad","city_id="+id+"&city=Meerut","min_rent=9&max_rent=1","maxRent=-1","maxRent=10000001","cursor=bad!","page=2","sort=bad","meals=bad","city="+"x".repeat(121)])assert.throws(()=>browseSearch(new URLSearchParams(value)),/INVALID_BROWSE_LINK/);
  assert.equal(browseSearch(new URLSearchParams("city=&locality=&category=&min_rent=&max_rent=&meals=")).get("kind"),"residential");
});
test("invalid backend modes fail closed and the unset local demo stays explicit",async()=>{
  const previous=process.env.NEXT_PUBLIC_BACKEND_MODE;
  try{
    for(const [mode,expected]of [[undefined,"mock"],["mock","mock"],["staging","staging"],["production","production"],["prodution","invalid"],["","invalid"]]){
      if(mode===undefined)delete process.env.NEXT_PUBLIC_BACKEND_MODE;else process.env.NEXT_PUBLIC_BACKEND_MODE=mode;
      const config=await import("../../src/lib/backend/config.ts?mode="+encodeURIComponent(String(mode)));
      assert.equal(config.backendMode,expected);
      if(expected==="invalid")assert.throws(config.assertBackendConfiguration);
    }
  }finally{if(previous===undefined)delete process.env.NEXT_PUBLIC_BACKEND_MODE;else process.env.NEXT_PUBLIC_BACKEND_MODE=previous;}
});
