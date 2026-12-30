import assert from "node:assert/strict";
import test from "node:test";
import { shopSearch, browseSearch, browseHref, listingHref } from "../../src/features/discovery/search.ts";
import { createPublicDiscoveryClient, readPublicListing, PublicReadError } from "../../src/lib/backend/public-discovery.ts";
import { filterChoices } from "../../supabase/functions/_shared/discovery.ts";

const id="e6640000-0000-4000-8000-000000000001",photo="e6640000-0000-4000-8000-000000000002";
const shop=()=>({id,slug:"shop-after-export",kind:"shop",category:"shop",title:"Synthetic commercial shop",city:"Méerut",locality:"Synthetic locality",rent:8000,deposit:0,description:"Synthetic independently reviewed commercial premises.",amenities:["Shutter"],house_rules:[],availability:"available_now",approved_photo_ids:[photo],reviewed_for_publication:true,shop_category:"Stationery",business_hours:"09:00–18:00",updated_at:"2026-12-30T15:00:00Z"});
const residential=()=>({...shop(),kind:"residential",category:"pg",meals:"Meals included"});
const response=(data,meta={limit:20,has_more:false,next_cursor:null})=>new Response(JSON.stringify({data,meta}),{headers:{"cache-control":"no-store","content-type":"application/json"}});
const client=fetcher=>createPublicDiscoveryClient({baseUrl:"https://api.example.test",publishableKey:"sb_publishable_shop_fixture",fetcher});
test("shop URLs always bind the commercial domain and preserve supported server filters",()=>{
  const q=shopSearch(new URLSearchParams({type:"Shop",city:" Méerut ",locality:"Synthetic locality",minRent:"0",maxRent:"9000",sort:"rent-low",limit:"2",cursor:"opaque_next"}));
  assert.deepEqual(Object.fromEntries(q),{kind:"shop",category:"shop",city:"Méerut",locality:"Synthetic locality",min_rent:"0",max_rent:"9000",sort:"rent_asc",limit:"2",cursor:"opaque_next"});
  assert.equal(shopSearch(new URLSearchParams()).get("category"),"shop");assert.equal(q.has("meals"),false);
});
test("shops and residential categories never normalize into one another or silently broaden bad links",()=>{
  for(const q of ["kind=residential","category=pg","type=PG","category=whole_apartment","meals=","meals=included","shop_category=Office","business_hours=Daytime","owner_id=private","status=pending","limit=0","limit=51","category=shop&type=Shop","city_id=bad","city_id="+id+"&city=Méerut","min_rent=9&max_rent=1","cursor=bad!","page=2","city=x&city=y"])assert.throws(()=>shopSearch(new URLSearchParams(q)),/INVALID_BROWSE_LINK/);
  for(const q of ["kind=shop","category=shop","type=Shop"])assert.throws(()=>browseSearch(new URLSearchParams(q)),/INVALID_BROWSE_LINK/);
});
test("commercial pagination and detail links stay on exported shop routes with encoded slugs",()=>{
  const q=shopSearch(new URLSearchParams({city:"Méerut",cursor:"old_cursor"}));
  assert.ok(browseHref(q,"new_cursor").startsWith("/shops/?"));assert.equal(new URL(browseHref(q),"https://site.test").searchParams.has("cursor"),false);
  assert.equal(listingHref("new / shop?", "shop"),"/shops/view/?id=new%20%2F%20shop%3F");assert.equal(listingHref("stay"),"/listings/view/?id=stay");
});
test("approved commercial DTOs require bounded dedicated fields and discard residential/private fields",()=>{
  const value=readPublicListing({...shop(),meals:"PRIVATE_RESIDENTIAL",occupancy:"PRIVATE_RESIDENTIAL",bedrooms:"PRIVATE_RESIDENTIAL",owner_id:"PRIVATE_OWNER",storage_path:"PRIVATE_PATH",payload:{title:"PRIVATE_PENDING"}});
  assert.equal(value.shop_category,"Stationery");assert.equal(value.business_hours,"09:00–18:00");assert.equal(JSON.stringify(value).includes("PRIVATE"),false);
  const home=readPublicListing({...residential(),shop_category:"COMMERCIAL_ONLY",business_hours:"COMMERCIAL_ONLY"});assert.equal(home.meals,"Meals included");assert.equal(JSON.stringify(home).includes("COMMERCIAL_ONLY"),false);
  for(const patch of [{shop_category:null},{shop_category:" "},{shop_category:"x".repeat(121)},{shop_category:"x".repeat(120)+" "},{business_hours:undefined},{business_hours:" "},{business_hours:"x".repeat(501)},{business_hours:"x".repeat(500)+" "},{kind:"residential"},{category:"pg"},{reviewed_for_publication:false},{approved_photo_ids:[]}])assert.throws(()=>readPublicListing({...shop(),...patch}),PublicReadError);
});
test("shop pages retain cursors but reject residential/pending rows and accept successful empty results",async()=>{
  const q=shopSearch(new URLSearchParams({limit:"1"}));let target;
  const c=client(async(url,init)=>{target=url;assert.equal(init.cache,"no-store");assert.equal(init.credentials,"omit");return response([shop()],{limit:1,has_more:true,next_cursor:"next_shop"});});
  assert.equal((await c.browse(q)).meta.next_cursor,"next_shop");assert.equal(new URL(target).searchParams.get("kind"),"shop");
  for(const row of [residential(),{...shop(),reviewed_for_publication:false}])await assert.rejects(client(async()=>response([row])).browse(new URLSearchParams({kind:"shop"})),PublicReadError);
  assert.deepEqual((await client(async()=>response([])).browse(new URLSearchParams({kind:"shop"}))).data,[]);
});
test("location catalogs and server filter choices remain domain-specific",async()=>{
  assert.deepEqual(filterChoices("shop").categories,["shop"]);assert.deepEqual(filterChoices("shop").meals,[]);assert.equal(filterChoices("residential").categories.includes("shop"),false);
  const q=new URLSearchParams({kind:"shop"}),data={kind:"shop",cities:[{id,name:"Méerut",state:"Synthetic"}],localities:[]},meta={mode:"cities",limit:20,has_more:false,next_cursor:null};
  assert.equal((await client(async()=>response(data,meta)).locations(q)).data.cities[0].name,"Méerut");
  await assert.rejects(client(async()=>response({...data,kind:"residential"},meta)).locations(q),PublicReadError);
});
test("shop details use the same approved projection and canonical not-found privacy boundary",async()=>{
  const result=await client(async()=>response(shop())).detail("shop-after-export");assert.equal(result.kind,"shop");assert.equal(result.business_hours,shop().business_hours);
  await assert.rejects(client(async()=>response({...shop(),slug:"foreign"})).detail("shop-after-export"),PublicReadError);
  await assert.rejects(client(async()=>new Response(JSON.stringify({error:{code:"LISTING_NOT_FOUND",message:"PRIVATE_PENDING"}}),{status:404,headers:{"cache-control":"no-store"}})).detail("pending-shop"),e=>e instanceof PublicReadError&&e.kind==="not-found"&&!e.message.includes("PRIVATE"));
});
