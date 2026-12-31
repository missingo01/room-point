"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { apiFetch, createOwnerListing, ownerCommand, readOwnerListing, readOwnerListings, type OwnerListing, type Snapshot } from "../../lib/backend/workspace";
import { uploadPhoto, type UploadAttempt } from "../../lib/backend/uploads";
import ListingImage from "../media/listing-image";
import { ApiFailure, styles, useCommand, usePrivateResource, Workspace } from "./shell";

const blank: Snapshot = {title:"",description:"",kind:"residential",category:"pg",city_id:"",locality_id:"",monthly_rent:0,security_deposit:0,
  occupancy:"",bedrooms:"",meals:"not_included",furnishing:"",amenities:[],house_rules:[],availability:"available_now",available_from:null,
  shop_category:null,business_hours:null,authorization_attested:false};
type Locations = {cities:{id:string;name:string;state:string}[];localities:{id:string;name:string;city_id:string}[]};
const readLocations = (value: unknown) => {
  const v = value as Locations;
  if (!v || !Array.isArray(v.cities) || !Array.isArray(v.localities) || [...v.cities,...v.localities].some(r=>typeof r.id!=="string"||typeof r.name!=="string")) throw Error("Invalid locations");
  return v;
};
export function ApiOwnerListings(){return <Workspace role="owner" title="My listings"><OwnerListings /></Workspace>;}
function OwnerListings(){
  const [offset,setOffset]=useState(0),command=useCommand(),resource=usePrivateResource(`/v1/owner/listings?limit=20&offset=${offset}`,readOwnerListings);
  return <><div className={styles.actions}><Link className={styles.button} href="/owner/listings/new">Create a listing</Link><Link href="/owner/listings/new?type=Shop">List a shop</Link><button onClick={resource.reload}>Refresh</button></div>
    {resource.loading&&<p role="status">Loading your listings…</p>}{resource.error&&<ApiFailure error={resource.error} retry={resource.reload}/>}
    {command.error&&<ApiFailure error={command.error}/>} {command.notice&&<p role="status">{command.notice}</p>}
    {resource.data?.length===0&&<section className={styles.panel}><h2>No listings yet</h2><p>Create your first draft. It becomes public only after staff approval.</p></section>}
    {resource.data?.map(row=><article className={styles.panel} key={row.id}><span className={styles.badge}>{row.status.replaceAll("_"," ")}</span><h2>{row.title}</h2>
      <p className={styles.muted}>{row.category.replaceAll("_"," ")} · Updated {new Date(row.updated_at).toLocaleString()}</p><div className={styles.actions}>
        <Link href={`/owner/listings/new?edit=${row.id}`}>Edit / revision</Link><Link href={`/owner/listings/preview?id=${row.id}`}>Preview</Link>
        {row.status==="published"&&<><Link href={`/${row.kind==="shop"?"shops":"listings"}/view?id=${encodeURIComponent(row.slug)}`}>View publication</Link><button disabled={command.busy} onClick={()=>void command.run(()=>ownerCommand(row,"pause"),"Listing paused.",resource.reload)}>Pause</button></>}
        {["published","paused"].includes(row.status)&&<button disabled={command.busy} onClick={()=>void command.run(()=>ownerCommand(row,"unavailable"),"Listing marked unavailable.",resource.reload)}>Mark unavailable</button>}
      </div></article>)}
    <div className={styles.actions}><button disabled={offset===0||resource.loading} onClick={()=>setOffset(n=>Math.max(0,n-20))}>Previous</button><button disabled={!resource.meta?.has_more||resource.loading} onClick={()=>setOffset(n=>n+20)}>Next</button></div></>;
}

export function ApiListingEditor({id}:{id?:string}){return <Workspace role="owner" title="Listing editor"><Suspense fallback={<p role="status">Loading form…</p>}><OwnerEditor id={id}/></Suspense></Workspace>;}
function OwnerEditor({id}:{id?:string}){
  const params=useSearchParams(),router=useRouter(),listingId=id||params.get("edit"),command=useCommand();
  const record=usePrivateResource(listingId?`/v1/owner/listings/${encodeURIComponent(listingId)}`:null,readOwnerListing);
  const [form,setForm]=useState<Snapshot>({...blank,...(params.get("type")==="Shop"?{kind:"shop" as const,category:"shop" as const,shop_category:"",business_hours:""}:{})});
  const [hydrated,setHydrated]=useState<string|null>(null),creationKey=useRef("");
  const locations=usePrivateResource(`/v1/owner/locations${form.city_id?`?city_id=${form.city_id}`:""}`,readLocations);
  const latest=record.data?.revisions?.[0],draft=record.data?.revisions?.find(r=>r.status==="draft");
  useEffect(()=>{
    if (!record.data || hydrated===record.data.id || !latest?.payload) return;
    const snapshot={...latest.payload,authorization_attested:latest.status==="draft"&&latest.payload.authorization_attested};
    queueMicrotask(()=>{setForm({...blank,...snapshot});setHydrated(record.data!.id);});
  },[record.data,latest,hydrated]);
  const pending=record.data?.revisions?.some(r=>r.schema_version===1&&r.status==="pending_review");
  const set=<K extends keyof Snapshot>(key:K,value:Snapshot[K])=>setForm(old=>({...old,[key]:value}));
  async function save(event:FormEvent){event.preventDefault();if(command.busy)return;
    if(!creationKey.current)creationKey.current=crypto.randomUUID();
    const snapshot={...form,amenities:form.amenities.map(v=>v.trim()).filter(Boolean),house_rules:form.house_rules.map(v=>v.trim()).filter(Boolean)};
    await command.run(async()=>{
      if(record.data)await ownerCommand(record.data,"save_revision",draft,snapshot);
      else { const result=await createOwnerListing(snapshot,creationKey.current); router.replace(`/owner/listings/new?edit=${result.id}`); }
    },"Draft saved on the server.",record.reload);
  }
  return <>{record.error&&<ApiFailure error={record.error} retry={record.reload}/>}{record.loading&&<p role="status">Loading listing…</p>}
    {pending&&<p className={styles.notice}>A revision is awaiting moderation. The approved version remains public until a replacement is approved.</p>}
    {record.data?.status==="hidden"&&<p className={styles.notice}>Staff must reopen this listing before another submission.</p>}
    {latest?.review_reason&&<p className={styles.notice}>Review reason: {latest.review_reason}</p>}
    {(!listingId||record.data)&&<><form onSubmit={save} className={styles.form} aria-busy={command.busy||record.loading}><fieldset disabled={command.busy||record.loading||!!pending||record.data?.status==="archived"} style={{border:0,padding:0,display:"contents"}}>
      <div className={styles.grid}><label>Property category<select value={form.category} onChange={e=>{set("category",e.target.value as Snapshot["category"]);set("kind",e.target.value==="shop"?"shop":"residential");}}><option value="pg">PG</option><option value="private_room">Private room</option><option value="whole_apartment">Whole apartment</option><option value="shop">Shop</option></select></label>
      <label>Title<input value={form.title} minLength={5} maxLength={120} required onChange={e=>set("title",e.target.value)}/></label>
      <label>City<select aria-label="City" value={form.city_id} required onChange={e=>{set("city_id",e.target.value);set("locality_id","");}}><option value="">Choose city</option>{locations.data?.cities.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Locality<select aria-label="Locality" value={form.locality_id} required onChange={e=>set("locality_id",e.target.value)}><option value="">Choose locality</option>{locations.data?.localities.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Monthly rent (INR)<input type="number" min={1} max={10000000} step={1} required value={form.monthly_rent||""} onChange={e=>set("monthly_rent",Number(e.target.value))}/></label>
      <label>Security deposit (INR)<input type="number" min={0} max={10000000} step={1} required value={form.security_deposit} onChange={e=>set("security_deposit",Number(e.target.value))}/></label>
      <label>Occupancy<input value={form.occupancy||""} maxLength={120} required={["pg","private_room"].includes(form.category)} onChange={e=>set("occupancy",e.target.value)}/></label>
      <label>Bedrooms / layout<input value={form.bedrooms||""} maxLength={120} required={form.category==="whole_apartment"} onChange={e=>set("bedrooms",e.target.value)}/></label>
      <label>Meals<select value={form.meals||"not_included"} onChange={e=>set("meals",e.target.value)}><option value="not_included">Not included</option><option value="included">Included</option><option value="available">Available separately</option></select></label>
      <label>Furnishing<input value={form.furnishing||""} maxLength={120} onChange={e=>set("furnishing",e.target.value)}/></label>
      <label>Availability<select value={form.availability} onChange={e=>{set("availability",e.target.value as Snapshot["availability"]);if(e.target.value!=="available_from")set("available_from",null);}}><option value="available_now">Available now</option><option value="available_from">Available from date</option><option value="unavailable">Unavailable</option></select></label>
      {form.availability==="available_from"&&<label>Available from<input type="date" required value={form.available_from||""} onChange={e=>set("available_from",e.target.value)}/></label>}
      {form.category==="shop"&&<><label>Shop category<input required maxLength={120} value={form.shop_category||""} onChange={e=>set("shop_category",e.target.value)}/></label><label>Business hours<input required maxLength={500} value={form.business_hours||""} onChange={e=>set("business_hours",e.target.value)}/></label></>}
      </div><label>Description<textarea required minLength={20} maxLength={3000} value={form.description} onChange={e=>set("description",e.target.value)}/></label>
      <label>Amenities (one per line)<textarea value={form.amenities.join("\n")} onChange={e=>set("amenities",e.target.value.split("\n").slice(0,30))}/></label>
      <label>House rules (one per line)<textarea value={form.house_rules.join("\n")} onChange={e=>set("house_rules",e.target.value.split("\n").slice(0,30))}/></label>
      <label className={styles.inline}><input type="checkbox" required checked={form.authorization_attested} onChange={e=>set("authorization_attested",e.target.checked)}/>I am authorized to list this property and these details are accurate.</label>
      <button type="submit">{command.busy?"Saving…":"Save draft"}</button></fieldset></form>
      {locations.error&&<ApiFailure error={locations.error} retry={locations.reload}/>}
      {record.data&&<><MediaEditor listing={record.data} reload={record.reload} refreshing={record.loading}/><div className={styles.actions}>
        <Link href={`/owner/listings/preview?id=${record.data.id}`}>Preview current draft</Link>
        <button disabled={command.busy||record.loading||!draft||!!pending||record.data.status==="hidden"} onClick={()=>void command.run(()=>ownerCommand(record.data!,"submit",draft),"Submission confirmed. Your revision is awaiting staff review.",record.reload)}>Submit for review</button></div></>}
    </>}{command.error&&<ApiFailure error={command.error} retry={record.reload}/>} {command.notice&&<p role="status" className={styles.notice}>{command.notice}</p>}
  </>;
}

function MediaEditor({listing,reload,refreshing}:{listing:OwnerListing;reload:()=>void;refreshing:boolean}){
  const draft=listing.revisions?.find(r=>r.status==="draft"),command=useCommand(),attempt=useRef<UploadAttempt>({key:""}),abort=useRef<AbortController|null>(null);
  const [file,setFile]=useState<File|null>(null),[progress,setProgress]=useState(0);
  useEffect(()=>()=>abort.current?.abort(),[]);
  const photos=listing.photos?.filter(p=>p.revision_id===draft?.id)||[];
  async function send(){if(!file||!draft||command.busy)return;abort.current=new AbortController();
    if(!attempt.current.key)attempt.current.key=crypto.randomUUID();
    const slot=[0,1,2,3,4].find(n=>!photos.some(p=>p.sort_order===n));if(slot===undefined)return;
    const result=await command.run(()=>uploadPhoto({revision:draft.id,listingVersion:listing.version,revisionVersion:draft.version,slot,
      file,attempt:attempt.current,signal:abort.current!.signal,progress:setProgress}),"Photo validated and finalized on the server.",reload);
    if(result){setFile(null);attempt.current={key:""};setProgress(0);}
  }
  return <section className={styles.panel}><h2>Private photographs</h2><p>Up to five static JPEG, PNG or WebP files, 5 MiB each. Images are private until the listing is approved. Validation strips metadata.</p>
    <div className={styles.photos}>{photos.map(photo=><div className={styles.photo} key={photo.id}><ListingImage mediaId={photo.id} alt="Private listing photograph" width={180} height={130}/>
      <p>{photo.processing_state}</p><button disabled={command.busy||refreshing||!draft} onClick={()=>void command.run(()=>apiFetch(`/v1/owner/media-uploads/${photo.id}/remove`,{method:"POST",body:JSON.stringify({listing_version:listing.version,revision_version:draft?.version})}),"Photo removed.",reload)}>Remove photo</button></div>)}</div>
    {draft&&photos.length<5&&<><label>Choose property photograph <input type="file" accept="image/jpeg,image/png,image/webp" disabled={command.busy} onChange={e=>{setFile(e.target.files?.[0]||null);attempt.current={key:""};e.target.value="";}}/></label>
      {file&&<p>Selected: {file.name} ({(file.size/1048576).toFixed(2)} MiB)</p>}
      <div className={styles.actions}><button disabled={!file||command.busy||refreshing} onClick={()=>void send()}>{command.busy?"Uploading / validating…":command.error?"Retry / check upload":"Upload and validate"}</button></div>
      {command.busy&&<progress aria-label="Photo upload progress" value={progress} max={100}/>}</>}
    {!draft&&<p>Save a new draft revision to add photographs.</p>}{!!command.error&&<ApiFailure error={command.error}/>} {command.notice&&<p role="status">{command.notice}</p>}
  </section>;
}

export function ApiListingPreview(){return <Workspace role="owner" title="Private listing preview"><Suspense fallback={<p>Loading preview…</p>}><Preview/></Suspense></Workspace>;}
function Preview(){const params=useSearchParams(),id=params.get("id"),resource=usePrivateResource(id?`/v1/owner/listings/${encodeURIComponent(id)}`:null,readOwnerListing);
  if(!id)return <p>Choose a listing from <Link href="/owner/listings">your portfolio</Link>.</p>;
  if(resource.error)return <ApiFailure error={resource.error} retry={resource.reload}/>;
  if(!resource.data)return <p role="status">Loading preview…</p>;
  const listing=resource.data,revision=listing.revisions?.[0];
  return <section className={styles.panel}><span className={styles.badge}>{listing.status}</span><h2>{revision?.payload?.title||listing.title}</h2><p className={styles.message}>{revision?.payload?.description}</p>
    <p>Monthly rent ₹{revision?.payload?.monthly_rent} · Deposit ₹{revision?.payload?.security_deposit}</p><p>This preview is private. Publication requires staff review.</p>
    <div className={styles.photos}>{listing.photos?.filter(p=>p.revision_id===revision?.id).map(p=><ListingImage key={p.id} mediaId={p.id} alt="Private property photograph" width={230} height={170}/>)}</div>
    <Link href={`/owner/listings/new?edit=${listing.id}`}>Return to editor</Link></section>;
}
