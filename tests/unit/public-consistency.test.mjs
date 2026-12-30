import assert from "node:assert/strict";
import test from "node:test";
import { createPublicView, publicSnapshotMs, publicReadTimeoutMs, invalidatePublicViews, onPublicViewsInvalidated } from "../../src/features/discovery/consistency.ts";
import { createAuthProvider } from "../../src/features/auth/provider.ts";
import { createPublicDiscoveryClient, PublicReadError } from "../../src/lib/backend/public-discovery.ts";

const tick=async()=>{await Promise.resolve();await Promise.resolve();};
function clock(){let time=0,sequence=0;const tasks=new Map();return {now:()=>time,schedule:(fn,ms)=>{const id=++sequence;tasks.set(id,{fn,at:time+ms});return id;},cancel:id=>tasks.delete(id),jump:ms=>{time+=ms;},advance:async ms=>{time+=ms;for(const[id,task]of [...tasks].sort((a,b)=>a[1].at-b[1].at))if(tasks.has(id)&&task.at<=time){tasks.delete(id);task.fn();}await tick();},tasks};}
const view=(load,extra={})=>{const time=clock(),events=[],life=createPublicView({...time,load,publish:state=>events.push(state),...extra});return {time,events,life};};

test("the visible lease starts before transport and clears data before renewal, never extending old content",async()=>{
  assert.equal(publicSnapshotMs,30000);assert.equal(publicReadTimeoutMs,12000);
  const pending=[],v=view(signal=>new Promise((resolve,reject)=>pending.push({signal,resolve,reject})));
  v.life.setVisible(true);await v.time.advance(5000);pending[0].resolve({title:"Approved v1"});await tick();assert.equal(v.events.at(-1).status,"ready");
  await v.time.advance(24999);assert.equal(pending.length,1);await v.time.advance(1);assert.equal(v.events.at(-1).status,"loading");assert.equal("data" in v.events.at(-1),false);assert.equal(pending.length,2);
  pending[1].reject(new PublicReadError("not-found"));await tick();assert.equal(v.events.at(-1).status,"error");assert.equal("data" in v.events.at(-1),false);assert.equal(v.time.tasks.size,0);v.life.dispose();
});
test("hide, offline, return and disposal fence in-flight/late responses and leave no timers",async()=>{
  const pending=[],v=view(signal=>new Promise(resolve=>pending.push({signal,resolve})));
  v.life.setVisible(true);v.life.setVisible(false);assert.equal(pending[0].signal.aborted,true);pending[0].resolve("old");await tick();assert.equal(v.events.at(-1).status,"loading");await v.time.advance(120000);assert.equal(pending.length,1);
  v.life.setVisible(true);v.life.offline();assert.equal(v.events.at(-1).status,"error");pending[1].resolve("old offline");await tick();assert.equal(v.events.at(-1).status,"error");
  v.life.setVisible(true);pending[2].resolve("current");await tick();assert.equal(v.events.at(-1).data,"current");v.life.dispose();const count=v.events.length;await v.time.advance(120000);assert.equal(v.events.length,count);assert.equal(v.time.tasks.size,0);
});
test("deadline and expired late results fail closed without a retry storm",async()=>{
  const pending=[],v=view(signal=>new Promise(resolve=>pending.push({signal,resolve})));
  v.life.setVisible(true);await v.time.advance(12000);assert.equal(v.events.at(-1).status,"error");assert.equal(pending[0].signal.aborted,true);pending[0].resolve("stale");await tick();await v.time.advance(120000);assert.equal(pending.length,1);assert.equal(v.time.tasks.size,0);v.life.dispose();
  const x=view(async()=>{x.time.jump(30001);return "old by the time it arrived";});x.life.setVisible(true);await tick();assert.equal(x.events.at(-1).status,"error");assert.equal(x.time.tasks.size,0);x.life.dispose();
});
test("empty success renews for later approval; failures and negative results require a new activation",async()=>{
  let rows=[],calls=0;const v=view(async()=>{calls++;return rows;});v.life.setVisible(true);await tick();assert.deepEqual(v.events.at(-1).data,[]);rows=["New approval"];await v.time.advance(30000);assert.equal(calls,2);assert.deepEqual(v.events.at(-1).data,["New approval"]);v.life.dispose();
  let available=false;const x=view(async()=>{if(!available)throw new PublicReadError("not-found");return "Reopened";});x.life.setVisible(true);await tick();await x.time.advance(120000);assert.equal(x.events.at(-1).error.kind,"not-found");available=true;x.life.setVisible(false);x.life.setVisible(true);await tick();assert.equal(x.events.at(-1).data,"Reopened");x.life.dispose();
});
test("explicit invalidation is synchronous but network work is deferred/coalesced and old requests are fenced",async()=>{
  const pending=[],v=view(signal=>new Promise(resolve=>pending.push({signal,resolve})));
  v.life.setVisible(true);pending[0].resolve("Old actor");await tick();v.life.invalidate();assert.equal(v.events.at(-1).status,"loading");assert.equal(pending.length,1);v.life.invalidate();await v.time.advance(0);assert.equal(pending.length,2);v.life.invalidate();pending[1].resolve("Late previous actor");await tick();assert.equal(v.events.at(-1).status,"loading");await v.time.advance(0);pending[2].resolve("Anonymous current view");await tick();assert.equal(v.events.at(-1).data,"Anonymous current view");v.life.dispose();
});
test("payload-free invalidation clears all subscribers, isolates failures and unsubscribes",()=>{
  let a=0,b=0;const stopA=onPublicViewsInvalidated(()=>{a++;throw Error("Synthetic broken view");}),stopB=onPublicViewsInvalidated(()=>b++);
  invalidatePublicViews();assert.equal(a,1);assert.equal(b,1);stopA();invalidatePublicViews();assert.equal(a,1);assert.equal(b,2);stopB();invalidatePublicViews();assert.equal(b,2);
});
test("the browser EventTarget invalidation bridge is payload-free, isolated and removable",()=>{
  const target=new EventTarget();let count=0;
  globalThis.window=target;
  try{
    const broken=onPublicViewsInvalidated(()=>{throw Error("Synthetic failing view");}),stop=onPublicViewsInvalidated(()=>count++);
    invalidatePublicViews();assert.equal(count,1);stop();invalidatePublicViews();assert.equal(count,1);broken();
  }finally{delete globalThis.window;}
});
test("logout invalidates views before remote revoke, including failure, while the disabled facade remains inert",async()=>{
  const order=[];let finish;
  const sdk={auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:()=>{order.push("remote");return new Promise(resolve=>{finish=resolve;});}}};
  for(const failure of [false,true]){
    order.length=0;const auth=createAuthProvider(sdk,{enabled:true,appUrl:"http://localhost:3001",onSessionCleared:()=>order.push("cleared")});
    const promise=auth.signOut();assert.deepEqual(order,["cleared","remote"]);finish({error:failure?{status:503}:null});if(failure)await assert.rejects(promise);else await promise;auth.dispose();
  }
  order.length=0;const disabled=createAuthProvider(sdk,{enabled:false,appUrl:"http://localhost:3001",onSessionCleared:()=>order.push("unexpected")});await assert.rejects(disabled.signOut(),{code:"AUTH_DISABLED"});assert.deepEqual(order,[]);disabled.dispose();
});
test("a broken display cleanup cannot prevent remote logout or local credential clearing",async()=>{
  const order=[],sdk={auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>{order.push("remote");return {error:null};}}};
  const auth=createAuthProvider(sdk,{enabled:true,appUrl:"http://localhost:3001",sessionStore:{clearSession:()=>order.push("credentials")},onSessionCleared:()=>{order.push("display");throw Error("Synthetic UI failure");}});
  await auth.signOut();assert.deepEqual(order,["display","remote","credentials"]);auth.dispose();
});
test("cacheable/missing upstream cache policy fails closed and no conditional or 304 data reuse exists",async()=>{
  const data=[],meta={limit:20,has_more:false,next_cursor:null,version:"v1"};
  for(const policy of [null,"public, max-age=60","no-cache","no-store-elsewhere"]){
    const c=createPublicDiscoveryClient({baseUrl:"https://api.example.test",publishableKey:"sb_publishable_consistency_fixture",fetcher:async()=>new Response(JSON.stringify({data,meta}),{headers:policy?{"cache-control":policy}:{}})});
    await assert.rejects(c.browse(),PublicReadError);
  }
  const calls=[],c=createPublicDiscoveryClient({baseUrl:"https://api.example.test",publishableKey:"sb_publishable_consistency_fixture",fetcher:async(_,init)=>{calls.push(init);return new Response(JSON.stringify({data,meta}),{headers:{"cache-control":"private, No-Store"}});}});
  await c.browse();await c.browse();assert.equal(calls.length,2);assert.deepEqual(Object.keys(calls[1].headers).sort(),["Accept","apikey"]);assert.equal(calls[1].cache,"no-store");
  const notModified=createPublicDiscoveryClient({baseUrl:"https://api.example.test",publishableKey:"sb_publishable_consistency_fixture",fetcher:async()=>new Response(null,{status:304,headers:{"cache-control":"no-store"}})});await assert.rejects(notModified.browse(),PublicReadError);
});
