import assert from "node:assert/strict";
import test from "node:test";
import { loadMediaImage, localPhotoSource, createImageLifecycle } from "../../src/features/media/delivery.ts";
import { containsPrivateMedia } from "../../scripts/check-pages-media.mjs";

const id="a1234000-0000-4000-8000-000000000001",base="https://staging.example.test",secret="SIGNED_CAPABILITY_CANARY";
const path=`/storage/v1/object/sign/listing-media/${id}/${id}/${id}/${id}/${id}/display.jpg`;
const body=new Uint8Array([255,216,1,2,255,217]);
const payload={url:base+path+"?token="+secret,expires_in:60,variant:"display"};
const options={id,variant:"display",storageBase:base,signal:new AbortController().signal,now:()=>1000,requestSigned:async()=>payload};

test("delivery accepts only a fixed private variant and omits caching, credentials and referrer",async()=>{
  let calls=0;
  const lease=await loadMediaImage({...options,fetcher:async(url,init)=>{
    calls++;assert.equal(url.origin,base);assert.equal(init.cache,"no-store");assert.equal(init.credentials,"omit");assert.equal(init.redirect,"error");assert.equal(init.referrerPolicy,"no-referrer");
    return new Response(body,{headers:{"content-type":"image/jpeg"}});
  }});
  assert.equal(calls,1);assert.equal(lease.expiresAt,61000);assert.equal(lease.blob.type,"image/jpeg");assert.deepEqual(new Uint8Array(await lease.blob.arrayBuffer()),body);
  assert.equal(JSON.stringify(lease).includes(secret),false);
});
test("untrusted URLs, IDs, variants, lifetimes and response fields fail before any object fetch",async()=>{
  const mutations=[{...payload,url:payload.url.replace(base,"https://evil.example.test")},{...payload,url:payload.url.replace("/sign/","/public/")},
    {...payload,url:payload.url.replace("listing-media/","listing-media-quarantine/")},{...payload,url:payload.url+"&width=100"},{...payload,url:payload.url+"#fragment"},
    {...payload,url:payload.url.replace("display.jpg","raw.jpg")},{...payload,url:payload.url.replace("https://","https://user:pass@")},
    {...payload,expires_in:3600},{...payload,variant:"thumbnail"},null];
  for(const value of mutations){let fetched=false;await assert.rejects(loadMediaImage({...options,requestSigned:async()=>value,fetcher:async()=>{fetched=true;throw Error(secret);}}),e=>e.message==="The photograph is unavailable.");assert.equal(fetched,false);}
  for(const patch of [{id:"../raw"},{variant:"__proto__"},{variant:"raw"}])await assert.rejects(loadMediaImage({...options,...patch}));
});
test("actual bytes, declared size, MIME, network errors and aborted/expired requests fail safely",async()=>{
  for(const response of [new Response(body,{headers:{"content-type":"image/svg+xml"}}),new Response(body,{status:403}),
    new Response(body,{headers:{"content-type":"image/jpeg","content-length":"393217"}}),new Response(new Uint8Array(393217),{headers:{"content-type":"image/jpeg"}}),
    new Response("not jpeg",{headers:{"content-type":"image/jpeg"}})]){
    await assert.rejects(loadMediaImage({...options,fetcher:async()=>response}),e=>!e.message.includes(secret));
  }
  await assert.rejects(loadMediaImage({...options,fetcher:async()=>{throw Error(payload.url);}}),e=>e.message==="The photograph is unavailable.");
  const c=new AbortController();c.abort();await assert.rejects(loadMediaImage({...options,signal:c.signal,fetcher:async()=>new Response(body,{headers:{"content-type":"image/jpeg"}})}));
});
test("mock assets get the Pages base path exactly once and remote/signed sources never become local images",()=>{
  assert.equal(localPhotoSource("/images/room-pg.svg","/room-point"),"/room-point/images/room-pg.svg");
  assert.equal(localPhotoSource("/room-point/images/room-pg.svg","/room-point"),"/room-point/images/room-pg.svg");
  assert.equal(localPhotoSource("data:image/png;base64,YQ=="),"data:image/png;base64,YQ==");
  for(const value of [payload.url,"//evil.test/photo.jpg","/images/../private.jpg","data:image/svg+xml;base64,YQ==","/images/room.jpg?token="+secret])assert.equal(localPhotoSource(value,"/room-point"),null);
});

function clock(){let time=0,seq=0;const tasks=new Map();return{now:()=>time,schedule:(fn,ms)=>{const id=++seq;tasks.set(id,{fn,at:time+ms});return id;},cancel:id=>tasks.delete(id),advance:async ms=>{time+=ms;for(const[id,task]of [...tasks])if(task.at<=time){tasks.delete(id);task.fn();}await Promise.resolve();await Promise.resolve();},tasks};}
test("lifecycle revokes before refresh, hides on tab departure and never publishes a late response",async()=>{
  const c=clock(),events=[],revoked=[],pending=[];let seq=0;
  const life=createImageLifecycle({...c,load:signal=>new Promise(resolve=>pending.push({signal,resolve})),publish:(src,state)=>events.push({src,state}),create:()=>"blob:"+(++seq),revoke:url=>revoked.push(url)});
  life.setVisible(true);pending[0].resolve({blob:new Blob(),expiresAt:60000});await Promise.resolve();assert.equal(events.at(-1).src,"blob:1");
  await c.advance(55000);assert.deepEqual(revoked,["blob:1"]);assert.equal(events.at(-1).state,"loading");
  life.setVisible(false);assert.equal(pending[1].signal.aborted,true);pending[1].resolve({blob:new Blob(),expiresAt:115000});await Promise.resolve();assert.equal(seq,1);
  await c.advance(120000);assert.equal(pending.length,2);life.setVisible(true);assert.equal(pending.length,3);life.dispose();
  const before=events.length;pending[2].resolve({blob:new Blob(),expiresAt:300000});await Promise.resolve();assert.equal(events.length,before);assert.equal(seq,1);assert.equal(c.tasks.size,0);
});
test("lifecycle times out, fails closed on denial and rejects expired leases without retry loops",async()=>{
  const c=clock(),events=[];let resolve;
  const life=createImageLifecycle({...c,load:()=>new Promise(r=>resolve=r),publish:(_,state)=>events.push(state)});
  life.setVisible(true);await c.advance(15000);assert.equal(events.at(-1),"unavailable");assert.equal(c.tasks.size,0);resolve({blob:new Blob(),expiresAt:60000});await Promise.resolve();assert.equal(events.at(-1),"unavailable");life.dispose();
  for(const load of [async()=>{throw Error(secret);},async()=>({blob:new Blob(),expiresAt:0})]){
    const x=createImageLifecycle({...c,load,publish:(_,state)=>events.push(state)});x.setVisible(true);await Promise.resolve();await Promise.resolve();assert.equal(events.at(-1),"unavailable");assert.equal(c.tasks.size,0);x.dispose();
  }
});
test("static artifact inspection rejects capabilities and object paths but permits safe local assets",()=>{
  for(const value of [payload.url,JSON.stringify({photo:payload.url}),"50% "+encodeURIComponent(payload.url),JSON.stringify(payload.url).replaceAll("/","\\/"),`listing-media/${id}/${id}/display.jpg`,`<img src="/photo?token=${secret}">`])assert.equal(containsPrivateMedia(value),true);
  for(const value of ["/room-point/images/photo-unavailable.svg","<img src='/images/room.jpg'>",base])assert.equal(containsPrivateMedia(value),false);
});
