// Operator/test infrastructure only: never imported by Pages or deployed functions.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {basename,join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {createClient} from "@supabase/supabase-js";
import {authorizationWorkspace} from "./authorization-environment.mjs";

export const uuid=value=>{assert.match(value,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);return value;};
export const text=value=>"'"+String(value).replaceAll("'","''")+"'";
export const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function safeFetch(url,init){try{return await fetch(url,{...init,signal:init?.signal||AbortSignal.timeout(30000)});}catch{throw new Error("Media security HTTP request unavailable (URL suppressed)");}}

export function securityHarness(mode){
  assert.ok(["local","staging"].includes(mode));
  const remote=mode==="staging",ref="ggoqxphkqmivoikxolgt";
  let base,key,service,workerSecret,project;
  if(remote){
    assert.equal(process.env.ROOM_POINT_MEDIA_STAGING_REHEARSAL,ref,"Explicit fixed staging selection required");
    base=`https://${ref}.supabase.co`;
    const values=[],visit=v=>{if(typeof v==="string")values.push(v);else if(v&&typeof v==="object")Object.values(v).forEach(visit);};
    visit(JSON.parse(process.env.ROOM_POINT_STAGING_OPERATOR_KEYS||"null"));
    key=values.find(v=>v.startsWith("sb_publishable_"));
    service=values.find(v=>{try{return JSON.parse(Buffer.from(v.split(".")[1],"base64url")).role==="service_role";}catch{return false;}});
    workerSecret=process.env.ROOM_POINT_STAGING_RETENTION_SECRET;
  }else{
    const workspace=resolve(authorizationWorkspace()||"");
    assert.equal(resolve(workspace,".."),resolve(tmpdir()));assert.match(basename(workspace),/^room-point-auth-/);
    project=/^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(readFileSync(join(workspace,"supabase/config.toml"),"utf8"))?.[1];assert.ok(project);
    base=process.env.ROOM_POINT_AUTH_TEST_GATEWAY;assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
    key=process.env.ROOM_POINT_AUTH_TEST_ANON_KEY;service=process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;
    workerSecret=process.env.ROOM_POINT_AUTH_TEST_MEDIA_SECRET;
  }
  assert.ok(key&&service&&workerSecret);
  const options={auth:{persistSession:false,autoRefreshToken:false},global:{fetch:safeFetch}},admin=createClient(base,service,options);
  const people=[],prefix="stage43-"+crypto.randomUUID();let sequence=0;
  function execute(statement,write=false){
    let r;
    if(remote){
      const command="$input | npx --yes supabase@3.8.0 --agent yes db query --remote=ggoqxphkqmivoikxolgt "+(write?"--yes":"--read-only")+" --output-format json";
      r=spawnSync("pwsh",["-NoProfile","-Command",command],{input:write?"begin;set local role postgres;"+statement+";commit;":statement,encoding:"utf8",timeout:45000});
    }else{
      r=spawnSync("docker",["exec","-i","supabase_db_"+project,"psql","-XqAt","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],
        {input:write?"begin;"+statement+";commit;":"select coalesce(json_agg(q),'[]'::json) from ("+statement.replace(/;\s*$/,"")+") q;",encoding:"utf8",timeout:30000});
    }
    assert.equal(r.error,undefined,"Media security operator process failed");assert.equal(r.status,0,"Media security operator SQL failed: "+r.stderr);
    if(write)return;
    return remote?JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))).rows:JSON.parse(r.stdout.trim());
  }
  const rows=sql=>execute(sql),write=sql=>execute(sql,true);
  const rpc=async(name,args)=>{const r=await admin.rpc(name,args);assert.equal(r.error,null,r.error?.code+": "+r.error?.message);return r.data;};
  async function identity(role="owner"){
    const email=`${prefix}-${++sequence}@example.test`,password="Synthetic-"+crypto.randomUUID()+"-9q!";
    const r=await admin.auth.admin.createUser({email,email_confirm:true,...(!remote?{password}:{}),user_metadata:{account_type:role,full_name:"Synthetic media security"}});
    assert.equal(r.error,null,r.error?.code);const person={id:uuid(r.data.user.id),sdk:createClient(base,key,options)};people.push(person);
    let session;
    if(remote){const link=await admin.auth.admin.generateLink({type:"magiclink",email});assert.equal(link.error,null,link.error?.code);
      session=await person.sdk.auth.verifyOtp({token_hash:link.data.properties.hashed_token,type:"magiclink"});
    }else session=await person.sdk.auth.signInWithPassword({email,password});
    assert.equal(session.error,null,session.error?.code);person.token=session.data.session.access_token;return person;
  }
  async function authOff(){if(remote){const r=await safeFetch(base+"/auth/v1/settings",{headers:{apikey:key}}),s=await r.json();assert.equal(r.status,200);
    assert.equal(s.disable_signup,true);assert.equal(s.external.email,false);assert.equal(s.external.google,false);}}
  async function api(person,path,method="GET",body,headers={}){
    const r=await safeFetch(base+"/functions/v1/api/v1/"+path,{method,headers:{apikey:key,"Content-Type":"application/json",...(person?{Authorization:"Bearer "+person.token}:{}),...headers},
      ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(120000)});
    return {status:r.status,headers:r.headers,body:await r.json()};
  }
  async function clean(person){
    if(person.cleaned)return;
    const objects=rows(`select bucket_id,name from storage.objects where bucket_id in('listing-media','listing-media-quarantine') and name like ${text(person.id+"/%")}`);
    for(const bucket of ["listing-media","listing-media-quarantine"]){const paths=objects.filter(o=>o.bucket_id===bucket).map(o=>o.name);
      if(paths.length){const r=await admin.storage.from(bucket).remove(paths);assert.equal(r.error,null,r.error?.message);}}
    write(`delete from public.media_holds where media_id in(select id from public.listing_media where uploaded_by='${person.id}');
      delete from public.listings where owner_id='${person.id}';
      delete from public.media_deletions d where d.storage_path like ${text(person.id+"/%")} and not exists(select 1 from storage.objects o where o.bucket_id=d.bucket_id and o.name=d.storage_path)`);
    await person.sdk.auth.dispose();const d=await admin.auth.admin.deleteUser(person.id);assert.equal(d.error,null,d.error?.code);person.cleaned=true;
  }
  return {mode,base,key,service,workerSecret,admin,people,prefix,rows,write,rpc,identity,authOff,api,clean,
    baseline:()=>rows("select (select count(*) from auth.users) users,(select count(*) from public.listings) listings,(select count(*) from storage.objects) objects,(select count(*) from public.media_uploads) uploads,(select count(*) from public.media_variants) variants,(select count(*) from public.staff_memberships) staff,(select uploads_enabled from public.media_capacity where id) enabled")[0]};
}
