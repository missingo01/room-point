import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {ImageMagick,MagickFormat} from "@imagemagick/magick-wasm";
import {initFixtureCodec,syntheticImage,jpegWithExif} from "./media-fixtures.mjs";
import {animatedPng,animatedWebp,concat} from "./media-security-fixtures.mjs";
import {delay,safeFetch,text,uuid} from "./media-security-harness.mjs";
import {cleanupMedia} from "../../supabase/functions/_shared/media/cleanup.ts";
import {realLoginEnabled} from "../../src/features/auth/provider.ts";

export async function runMediaSecurity(t,h){
  assert.equal(realLoginEnabled,false);await h.authOff();await initFixtureCodec();
  const before=h.baseline();assert.equal(before.enabled,false);assert.equal(before.objects,0);assert.equal(before.uploads,0);assert.equal(before.variants,0);
  const jpeg=syntheticImage("jpeg");let other,student,staff,completed=0;
  const setVersions=(s,r)=>{s.lv=r.listing_version??r.version;s.rv=r.revision_version;};
  const versions=s=>({listing_version:s.lv,revision_version:s.rv});
  async function draft(owner){
    const loc=await h.admin.from("localities").select("id,city_id").eq("name","Daurli").single();assert.equal(loc.error,null);
    const snapshot={title:"Synthetic Stage 4.3 security",description:"Synthetic security acceptance fixture, deleted after verification.",kind:"residential",category:"pg",
      city_id:loc.data.city_id,locality_id:loc.data.id,monthly_rent:5000,security_deposit:0,occupancy:"Single",amenities:[],house_rules:[],availability:"available_now",authorization_attested:true};
    const c=await h.rpc("create_listing_draft",{p_actor_id:owner.id,p_slug:h.prefix+"-"+crypto.randomUUID(),p_snapshot:snapshot});
    const r=await h.rpc("transition_listing",{p_actor_id:owner.id,p_listing_id:uuid(c.id),p_expected_version:c.version,p_action:"save_revision",p_snapshot:snapshot});
    return{owner,lid:c.id,rid:uuid(r.revision_id),lv:r.version,rv:r.revision_version,snapshot};
  }
  const input=(s,bytes=jpeg,extra={})=>({...versions(s),mime_type:"image/jpeg",extension:"jpg",byte_size:bytes.length,sort_order:0,...extra});
  async function reserve(s,bytes=jpeg,extra={},key=crypto.randomUUID(),who=s.owner){
    const r=await h.api(who,`owner/revisions/${s.rid}/media-uploads`,"POST",input(s,bytes,extra),{"idempotency-key":key});
    if(r.status===201)setVersions(s,r.body.data);return r;
  }
  async function ticket(s,bytes=jpeg,extra={}){const r=await reserve(s,bytes,extra);assert.equal(r.status,201,r.body.error?.code);uuid(r.body.data.id);return r.body.data;}
  const put=(u,bytes=jpeg,who)=>who.sdk.storage.from("listing-media-quarantine").upload(u.upload.path,bytes,{contentType:u.mime_type||"image/jpeg",cacheControl:"0",upsert:false});
  async function final(s,u,who=s.owner){
    const response=await h.api(who,`owner/media-uploads/${u.id}/finalize`,"POST",versions(s));
    // A processor deliberately retires 100 ms after its response. Respect the
    // drain between independent fixtures; never retry/accept a 503 as success.
    // Promise.all callers still issue simultaneous requests before this wait.
    await delay(200);return response;
  }
  async function finalize(s,u){
    let r;
    for(let n=0;n<8;n++){r=await final(s,u);if(r.status!==409||r.body.error?.code!=="MEDIA_BUSY")break;await delay(200);}
    if(r.status===200)setVersions(s,r.body.data);return r;
  }
  async function photo(s,bytes=jpeg,extra={}){const u=await ticket(s,bytes,extra);assert.equal((await put(u,bytes,s.owner)).error,null);
    const r=await finalize(s,u);assert.equal(r.status,200,r.body.error?.code);assert.equal(r.body.data.status,"ready");return u;}
  async function transition(s,action,person=s.owner){const r=await h.rpc("transition_listing",{p_actor_id:person.id,p_listing_id:s.lid,p_expected_version:s.lv,
    p_revision_id:s.rid,p_expected_revision_version:s.rv,p_action:action,...(["reject","hide"].includes(action)?{p_reason:"Synthetic security state transition"}:{})});setVersions(s,r);return r;}
  async function published(owner){const s=await draft(owner),u=await photo(s);await transition(s,"submit");await transition(s,"approve",staff);return{s,u};}
  async function signed(person,id,variant="display",expected=200){
    const r=await h.api(person,`media/${id}?variant=${variant}`);assert.equal(r.status,expected,r.body.error?.code||"Unexpected media authorization response");
    assert.equal(r.headers.get("cache-control"),"private, no-store");if(expected!==200)return;
    assert.equal(r.body.data.expires_in,60);const url=new URL(r.body.data.url);assert.equal(url.origin,h.base);
    const response=await safeFetch(url,{cache:"no-store"});assert.equal(response.status,200,"Signed variant positive control failed");
    return{url:url.href,bytes:new Uint8Array(await response.arrayBuffer()),headers:response.headers};
  }
  const mediaRows=id=>h.rows(`select count(*)::int n from public.listing_media where id='${uuid(id)}'`)[0].n;
  const objectCount=path=>h.rows(`select count(*)::int n from storage.objects where name=${text(path)}`)[0].n;
  async function step(id,label,fn){let passed=false;await t.test(`${id} ${label}`,async()=>{const owner=await h.identity();try{await fn(owner);}finally{await h.clean(owner);}passed=true;});
    assert.ok(passed,`${id} failed; further mutation cases stopped`);completed++;console.log(`${h.mode} ${id} passed`);}
  try{
    other=await h.identity();student=await h.identity("student");staff=await h.identity("student");
    // Prove trusted processing is available before temporarily opening uploads.
    let readiness;
    for(let n=0;n<8;n++){const r=await safeFetch(h.base+"/functions/v1/media-processor/benchmark",{method:"POST",headers:{apikey:h.service,"x-media-processor-secret":h.workerSecret,"Content-Type":"image/jpeg"},body:jpeg});
      readiness={status:r.status,body:await r.json()};if(r.status!==409||readiness.body.error?.code!=="MEDIA_BUSY")break;await delay(150);}
    assert.equal(readiness.status,200,readiness.body.error?.code);assert.ok(readiness.body.elapsed_ms<2000);
    h.write(`select private.grant_staff_membership('${staff.id}','moderator',null,'Synthetic media security test','TEST-STAGE43');update public.media_capacity set uploads_enabled=true where id`);

    await step("MSEC-01","invalid MIME declarations fail before a ticket is created",async owner=>{
      const s=await draft(owner);for(const mime_type of ["image/svg+xml","application/pdf","text/html","application/octet-stream","image/avif"]){
        assert.equal((await reserve(s,jpeg,{mime_type})).status,400);}
      assert.equal(h.rows(`select count(*)::int n from public.media_uploads where owner_id='${owner.id}'`)[0].n,0);
    });
    await step("MSEC-02","extension and actual-container spoofing are rejected",async owner=>{
      const s=await draft(owner);for(const extension of ["png","svg","jpg.exe","../jpg"]){assert.equal((await reserve(s,jpeg,{extension})).status,400);}
      const bytes=syntheticImage("png"),u=await ticket(s,bytes);assert.equal((await put(u,bytes,owner)).error,null);
      assert.equal((await finalize(s,u)).status,422);assert.equal(mediaRows(u.id),0);
    });
    await step("MSEC-03","declared/actual oversize and size mismatch fail closed",async owner=>{
      const s=await draft(owner);assert.equal((await reserve(s,jpeg,{byte_size:5242881})).status,400);
      const u=await ticket(s,jpeg);const huge=new Uint8Array(5242881);huge.set(jpeg);
      assert.ok((await put(u,huge,owner)).error);assert.equal(objectCount(u.upload.path),0);
      const short=await ticket(s,jpeg,{byte_size:jpeg.length-1,sort_order:1});assert.equal((await put(short,jpeg,owner)).error,null);
      assert.equal((await finalize(s,short)).status,409);assert.equal(mediaRows(short.id),0);
    });
    await step("MSEC-04","malformed and concatenated images never acquire readiness",async owner=>{
      const s=await draft(owner);for(const [slot,bytes]of [jpeg.slice(0,-2),concat(jpeg,jpeg),new TextEncoder().encode("not an image")].entries()){
        const u=await ticket(s,bytes,{sort_order:slot});assert.equal((await put(u,bytes,owner)).error,null);assert.equal((await finalize(s,u)).status,422);assert.equal(mediaRows(u.id),0);
        assert.equal((await h.api(owner,`owner/media-uploads/${u.id}`)).body.data.status,"failed");}
    });
    await step("MSEC-05","SVG/script payloads remain unserved and fail validation",async owner=>{
      const s=await draft(owner),bytes=new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>PRIVATE_METADATA_CANARY</script></svg>'),u=await ticket(s,bytes);
      assert.equal((await put(u,bytes,owner)).error,null);for(const who of [owner,other,staff])assert.ok((await who.sdk.storage.from("listing-media-quarantine").download(u.upload.path)).error);
      assert.equal((await finalize(s,u)).status,422);await signed(null,u.id,"display",404);assert.equal(mediaRows(u.id),0);
    });
    await step("MSEC-06","other owners, students, staff and anonymous callers cannot upload",async owner=>{
      const s=await draft(owner);for(const who of [null,other,student,staff])assert.equal((await reserve(s,jpeg,{},crypto.randomUUID(),who)).status,who?403:401);
      const u=await ticket(s);assert.ok((await put(u,jpeg,other)).error);assert.ok((await put(u,jpeg,staff)).error);
      assert.equal((await put(u,jpeg,owner)).error,null);assert.ok((await put(u,jpeg,owner)).error);
      assert.ok((await owner.sdk.storage.from("listing-media").upload(owner.id+"/forged.jpg",jpeg,{contentType:"image/jpeg"})).error);
      const rawList=await owner.sdk.storage.from("listing-media-quarantine").list(u.upload.path.slice(0,u.upload.path.lastIndexOf("/")));assert.deepEqual(rawList.data,[]);
    });
    await step("MSEC-07","pending, rejected, published and archived revisions are immutable for uploads",async owner=>{
      const a=await draft(owner);await photo(a);await transition(a,"submit");assert.equal((await reserve(a)).status,409);
      await transition(a,"reject",staff);assert.equal((await reserve(a)).status,409);
      const {s,u}=await published(owner);assert.equal((await reserve(s)).status,409);assert.ok((await put(u,jpeg,owner)).error);
      await transition(s,"archive");assert.equal((await reserve(s)).status,409);
    });
    await step("MSEC-08","aged raw/partial orphans are physically removed; recent objects survive",async owner=>{
      const old=[],recent=owner.id+"/orphan/recent.jpg";
      for(const [bucket,path]of [["listing-media-quarantine",owner.id+"/orphan/raw.jpg"],["listing-media",owner.id+"/orphan/display.jpg"],["listing-media",owner.id+"/orphan/thumbnail.jpg"]]){
        assert.equal((await h.admin.storage.from(bucket).upload(path,jpeg,{contentType:"image/jpeg",cacheControl:"0"})).error,null);old.push(path);}
      assert.equal((await h.admin.storage.from("listing-media").upload(recent,jpeg,{contentType:"image/jpeg",cacheControl:"0"})).error,null);
      h.write(`update storage.objects set created_at=now()-interval '25 hours' where name in(${old.map(text).join(",")})`);
      const r=await cleanupMedia(h.admin);assert.equal(r.retry,0);for(const path of old)assert.equal(objectCount(path),0);assert.equal(objectCount(recent),1);
      assert.equal((await cleanupMedia(h.admin)).retry,0);
    });
    await step("MSEC-09","both signed variants really expire after sixty seconds",async owner=>{
      const {u}=await published(owner),caps=[];
      for(const variant of ["display","thumbnail"]){const c=await signed(null,u.id,variant),token=new URL(c.url).searchParams.get("token");
        const claims=JSON.parse(Buffer.from(token.split(".")[1],"base64url"));assert.equal(claims.exp-claims.iat,60);
        // Storage's signed renderer uses Expires instead of the object's cache
        // header. Assert both the stored zero lifetime and the actual deadline.
        assert.equal(Date.parse(c.headers.get("expires")),claims.exp*1000);
        const cache=c.headers.get("cache-control");if(cache)assert.match(cache,/(?:max-age=0|no-cache|no-store)/);
        caps.push(c.url);}
      const cached=h.rows(`select o.metadata->>'cacheControl' cache from storage.objects o join public.media_variants v on v.storage_path=o.name where o.bucket_id='listing-media' and v.media_id='${u.id}'`);
      assert.equal(cached.length,2);for(const object of cached)assert.equal(object.cache,"max-age=0");
      console.log(`${h.mode} MSEC-09 observing real 67-second expiry; signed URLs are never logged`);
      for(let n=0;n<7;n++)await delay(n===6?7000:10000);
      for(const url of caps){const r=await safeFetch(url,{cache:"no-store",headers:{"Cache-Control":"no-cache"}});assert.ok([400,401,403,404].includes(r.status),"Expired signed capability was accepted");}
      const records=await h.admin.from("media_variants").select("storage_path").eq("media_id",u.id);assert.equal(records.error,null);
      for(const v of records.data){const r=await h.admin.storage.from("listing-media").download(v.storage_path);assert.equal(r.error,null,"Expiry negative control must retain actual object bytes");}
    });
    await step("MSEC-10","hide, pause, unavailability and suspension revoke new public access",async owner=>{
      const {s,u}=await published(owner);await signed(null,u.id);
      await transition(s,"pause");await signed(null,u.id,"display",404);await signed(null,u.id,"thumbnail",404);await signed(owner,u.id);
      const b=await published(owner);await transition(b.s,"unavailable");await signed(null,b.u.id,"display",404);
      const c=await published(owner);await transition(c.s,"hide",staff);await signed(null,c.u.id,"display",404);
      const d=await published(owner);h.write(`update public.profiles set status='suspended' where id='${owner.id}'`);await signed(null,d.u.id,"display",404);
      h.write(`update public.profiles set status='active' where id='${owner.id}'`);
    });
    await step("MSEC-11","pending media is private to its active owner and staff",async owner=>{
      const s=await draft(owner),u=await photo(s);for(const who of [null,other,student])for(const variant of ["display","thumbnail"])await signed(who,u.id,variant,404);
      for(const who of [owner,staff])for(const variant of ["display","thumbnail"])await signed(who,u.id,variant);
      const noPublic=await safeFetch(h.base+"/storage/v1/object/public/listing-media/"+u.id);assert.equal(noPublic.ok,false);
      const entries=await h.admin.from("media_variants").select("storage_path").eq("media_id",u.id);assert.equal(entries.error,null);
      for(const v of entries.data){const r=await safeFetch(h.base+"/storage/v1/object/authenticated/listing-media/"+v.storage_path,{headers:{apikey:h.key}});assert.equal(r.ok,false);}
    });
    await step("MSEC-12","simultaneous/replayed finalization commits exactly once",async owner=>{
      const s=await draft(owner),u=await ticket(s);assert.equal((await put(u,jpeg,owner)).error,null);
      const results=await Promise.all([final(s,u),final(s,u)]);assert.ok(results.some(r=>r.status===200));for(const r of results)assert.ok([200,409].includes(r.status),r.body.error?.code);
      const state=await h.api(owner,`owner/media-uploads/${u.id}`);assert.equal(state.body.data.status,"ready");setVersions(s,state.body.data);
      for(let n=0;n<2;n++)assert.equal((await final(s,u)).status,200);
      assert.equal((await final(s,u,other)).status,403);assert.equal(mediaRows(u.id),1);
      assert.equal(h.rows(`select count(*)::int n from public.media_variants where media_id='${u.id}'`)[0].n,2);
      assert.equal(h.rows(`select count(*)::int n from public.audit_events where target_id='${u.id}' and action='media.processed'`)[0].n,1);
      assert.ok((await put(u,jpeg,owner)).error);
    });
    await step("MSEC-13","animated formats and pixel bombs fail; progressive still JPEG succeeds",async owner=>{
      const s=await draft(owner),bomb=syntheticImage("png");new DataView(bomb.buffer).setUint32(16,100000);
      for(const [slot,bytes,mime,ext]of [[0,animatedPng(),"image/png","png"],[1,animatedWebp(),"image/webp","webp"],[2,bomb,"image/png","png"]]){
        const u=await ticket(s,bytes,{sort_order:slot,mime_type:mime,extension:ext});assert.equal((await put(u,bytes,owner)).error,null);
        assert.equal((await finalize(s,u)).status,422);assert.equal(mediaRows(u.id),0);}
      await photo(s,syntheticImage("pjpeg"),{sort_order:3});
    });
    await step("MSEC-14","metadata stripping, checksums, no transforms and no client provenance",async owner=>{
      const s=await draft(owner),u=await photo(s,jpegWithExif(syntheticImage("jpeg",640,480,{profile:true})));
      const rows=await h.admin.from("media_variants").select("variant,byte_size,width,height,checksum").eq("media_id",u.id);assert.equal(rows.error,null);assert.equal(rows.data.length,2);
      for(const v of rows.data){const c=await signed(owner,u.id,v.variant);assert.equal(c.bytes.length,v.byte_size);assert.equal(createHash("sha256").update(c.bytes).digest("hex"),v.checksum);
        ImageMagick.read(c.bytes,MagickFormat.Jpeg,image=>{assert.equal(image.width,v.width);assert.equal(image.height,v.height);assert.equal(image.hasAlpha,false);
          for(const p of ["exif","icc","xmp","iptc"])assert.equal(image.hasProfile(p),false);assert.ok(!image.comment);});
        assert.equal(new TextDecoder().decode(c.bytes).includes("PRIVATE_METADATA_CANARY"),false);}
      for(const query of ["variant=raw","variant=display&width=100","variant=display&variant=thumbnail","variant=display&transform=resize"]){assert.equal((await h.api(owner,`media/${u.id}?${query}`)).status,400);}
      assert.ok((await owner.sdk.from("listing_media").update({processing_state:"ready",approved:true}).eq("id",u.id)).error);
      assert.ok((await owner.sdk.rpc("complete_media_processing",{p_upload:u.id,p_lease:crypto.randomUUID(),p_display:{},p_thumbnail:{}})).error);
      assert.equal((await safeFetch(h.base+"/functions/v1/media-processor",{method:"POST",headers:{apikey:h.service,Authorization:"Bearer "+h.service}})).status,404);
    });
    await step("MSEC-15","reservation races, five-photo accounting and expired tickets stay bounded",async owner=>{
      const s=await draft(owner),body=input(s),path=`owner/revisions/${s.rid}/media-uploads`,key=crypto.randomUUID();
      const same=await Promise.all([h.api(owner,path,"POST",body,{"idempotency-key":key}),h.api(owner,path,"POST",body,{"idempotency-key":key})]);
      assert.ok(same.every(r=>r.status===201));assert.equal(same[0].body.data.id,same[1].body.data.id);setVersions(s,same[0].body.data);
      const raceBody=input(s,jpeg,{sort_order:1}),race=await Promise.all([h.api(owner,path,"POST",raceBody,{"idempotency-key":crypto.randomUUID()}),h.api(owner,path,"POST",raceBody,{"idempotency-key":crypto.randomUUID()})]);
      assert.equal(race.filter(r=>r.status===201).length,1);assert.equal(race.filter(r=>r.status===409).length,1);setVersions(s,race.find(r=>r.status===201).body.data);
      for(let i=2;i<5;i++)await ticket(s,jpeg,{sort_order:i});assert.equal((await reserve(s)).body.error.code,"MEDIA_PHOTO_LIMIT");
      const expired=same[0].body.data;h.write(`update public.media_uploads set expires_at=now()-interval '1 second' where id='${expired.id}'`);
      assert.ok((await put(expired,jpeg,owner)).error);assert.equal((await final(s,expired)).status,410);
    });
    await step("MSEC-16","holds/current references and derivative-deletion retries are enforced",async owner=>{
      const live=await published(owner),s=await draft(owner),u=await photo(s);const r=await h.api(owner,`owner/media-uploads/${u.id}/remove`,"POST",versions(s));assert.equal(r.status,200);
      h.write(`update public.listing_media set retire_at=now()-interval '1 day' where id in('${u.id}','${live.u.id}');select private.hold_media('${u.id}','Synthetic authorized security hold')`);
      assert.equal((await cleanupMedia(h.admin)).retry,0);const count=id=>h.rows(`select count(*)::int n from storage.objects o join public.media_variants v on v.storage_path=o.name where o.bucket_id='listing-media' and v.media_id='${id}'`)[0].n;
      assert.equal(count(u.id),2);assert.equal(count(live.u.id),2);
      h.write(`update public.media_holds set released_at=now() where media_id='${u.id}'`);
      const failed=await cleanupMedia({rpc:(n,p)=>h.admin.rpc(n,p),storage:{from:bucket=>({remove:paths=>bucket==="listing-media"?Promise.resolve({error:{message:"Synthetic storage failure"}}):h.admin.storage.from(bucket).remove(paths)})}});
      assert.equal(failed.retry,2);assert.equal(count(u.id),2);assert.equal((await cleanupMedia(h.admin)).retry,0);assert.equal(count(u.id),0);assert.equal(count(live.u.id),2);
      assert.equal((await cleanupMedia(h.admin)).retry,0);
    });
    await step("MSEC-17","owner rate limiting and the upload kill switch fail closed",async owner=>{
      const s=await draft(owner);for(let i=0;i<30;i++)assert.equal((await h.api(owner,`owner/revisions/${s.rid}/media-uploads`,"POST",{})).status,400);
      const limited=await reserve(s);assert.equal(limited.status,429);assert.ok(Number(limited.headers.get("retry-after"))>0);
      const fresh=await h.identity();try{const d=await draft(fresh);h.write("update public.media_capacity set uploads_enabled=false where id");
        assert.equal((await reserve(d)).status,503);assert.equal(h.rows(`select count(*)::int n from public.media_uploads where owner_id='${fresh.id}'`)[0].n,0);
      }finally{h.write("update public.media_capacity set uploads_enabled=true where id");await h.clean(fresh);}
    });
    assert.equal(completed,17);console.log(`${h.mode}: all 17 media security matrix cases passed`);
  }finally{
    h.write("update public.media_capacity set uploads_enabled=false where id");
    const failures=[];for(const person of h.people){try{await h.clean(person);}catch{failures.push(person.id);}}
    await h.authOff();const after=h.baseline();assert.deepEqual(after,before,"Security fixtures did not restore the original closed-gate baseline");
    assert.equal(failures.length,0,"Synthetic fixture cleanup failed");await h.admin.auth.dispose();
    console.log(`${h.mode}: original identity/listing/media/staff counts restored; upload gate closed; real login disabled`);
  }
}
