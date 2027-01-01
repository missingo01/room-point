import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join,resolve,basename } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient } from '@supabase/supabase-js';
const workspace=resolve(process.env.ROOM_POINT_AUTH_TEST_WORKSPACE||''),gateway=process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
assert.equal(resolve(workspace,'..'),resolve(tmpdir()));assert.match(basename(workspace),/^room-point-auth-/);assert.match(gateway||'',/^http:\/\/127\.0\.0\.1:\d+$/);
const project=/^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(readFileSync(join(workspace,'supabase/config.toml'),'utf8'))?.[1];assert.ok(project);
const key=process.env.ROOM_POINT_AUTH_TEST_ANON_KEY,service=process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;assert.ok(key&&service);
function sql(input){const r=spawnSync('docker',['exec','-i','supabase_db_'+project,'psql','-XqAt','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],{input,encoding:'utf8',timeout:20000});assert.equal(r.status,0,r.stderr);return r.stdout.trim();}
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
test('full-stack application routes enforce direct-call boundaries',{timeout:120000},async t=>{
 const admin=createClient(gateway,service,options),actors={},password='Synthetic-'+crypto.randomUUID()+'-7x!';
 const reviewerExisted=sql("select exists(select 1 from auth.users where id='e1300000-0000-4000-8000-000000000099')")==='t';
 try{
 for(const role of ['owner','student','other','moderator','admin']){
  const email='application-'+role+'-'+crypto.randomUUID()+'@example.test',sdk=createClient(gateway,key,options);
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role:['owner','other'].includes(role)?'owner':'student'}});assert.equal(created.error,null);
  const signed=await sdk.auth.signInWithPassword({email,password});assert.equal(signed.error,null);actors[role]={sdk,id:created.data.user.id,token:signed.data.session.access_token};
 }
 sql(`select private.grant_staff_membership('${actors.moderator.id}','moderator',null,'Synthetic API moderator','TEST-APPLICATION');select private.grant_staff_membership('${actors.admin.id}','admin',null,'Synthetic API admin','TEST-APPLICATION');`);
 async function api(role,path,{method='GET',body,headers={}}={}){
  const res=await fetch(gateway+'/functions/v1/api'+path,{method,headers:{apikey:key,origin:'http://localhost:3001',...(role?{authorization:'Bearer '+actors[role].token}:{}),...(body!==undefined?{'content-type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const json=await res.json();assert.match(res.headers.get('x-request-id')||'',/^[a-f0-9-]{36}$/);return {status:res.status,body:json,headers:res.headers};
 }
 let listing,report;
 await t.test('anonymous, wrong-role and unknown routes fail; infrastructure schemas stay outside the Data API',async()=>{
  assert.equal((await api(null,'/v1/owner/listings')).status,401);assert.equal((await api('student','/v1/owner/listings')).status,403);
  assert.equal((await api('moderator','/v1/admin/overview')).status,403);assert.equal((await api('student','/v1/me/not-a-route')).status,404);
  const internal=await fetch(gateway+'/rest/v1/http_request_queue?select=headers&limit=1',{headers:{apikey:key,'accept-profile':'net'}});
  assert.equal(internal.status,406);assert.equal((await internal.json()).code,'PGRST106');
 });
 await t.test('profiles reject role escalation, unknown fields, oversized bodies and invalid media types',async()=>{
  for(const body of [{display_name:'Synthetic',role:'admin'},{display_name:'x'},{display_name:'x'.repeat(20000)},null])assert.equal((await api('student','/v1/me',{method:'PATCH',body})).status,400);
  assert.equal((await api('student','/v1/me',{method:'PATCH',body:{display_name:'Synthetic'},headers:{'content-type':'text/plain'}})).status,400);
  assert.equal((await api('student','/v1/me',{method:'PATCH',body:{display_name:'Synthetic API profile'}})).status,200);
  const profile=(await api('student','/v1/me')).body.data;assert.equal(profile.staff_role,null);assert.equal(profile.account_type,'student');assert.equal('email' in profile,false);
 });
 await t.test('owner create is actor-bound, atomic and idempotent across network retries',async()=>{
  const locations=(await api('owner','/v1/owner/locations')).body.data,city=locations.cities[0];
  const localities=(await api('owner','/v1/owner/locations?city_id='+city.id)).body.data.localities;
  const snapshot={title:'Synthetic application API residence',description:'Synthetic application integration acceptance residence.',kind:'residential',category:'pg',city_id:city.id,locality_id:localities[0].id,monthly_rent:5000,security_deposit:0,occupancy:'Single',bedrooms:null,meals:'not_included',furnishing:'Furnished',amenities:[],house_rules:[],availability:'available_now',available_from:null,shop_category:null,business_hours:null,authorization_attested:true};
  const retry=crypto.randomUUID(),options={method:'POST',body:{snapshot},headers:{'idempotency-key':retry}};
  const first=await api('owner','/v1/owner/listings',options);assert.equal(first.status,201);listing=first.body.data;
  assert.deepEqual((await api('owner','/v1/owner/listings',options)).body.data,listing);
  assert.equal((await api('owner','/v1/owner/listings',{...options,body:{snapshot:{...snapshot,monthly_rent:6000}}})).status,409);
  assert.equal((await api('owner','/v1/owner/listings',{...options,body:{snapshot,owner_id:actors.other.id}})).status,400);
  const saved=await admin.from('listings').select('owner_id').eq('id',listing.id).single();assert.equal(saved.data.owner_id,actors.owner.id);
 });
 await t.test('private pages validate filters and preserve deterministic bounded results',async()=>{
  for(const path of ['/v1/owner/listings?limit=1000','/v1/owner/listings?offset=-1','/v1/owner/listings?limit=1&limit=2','/v1/me/reports?reporter_id='+actors.owner.id])assert.equal((await api(path.startsWith('/v1/me/')?'student':'owner',path)).status,400);
  const page=await api('owner','/v1/owner/listings?limit=1');assert.equal(page.status,200);assert.equal(page.body.data.length,1);assert.equal(page.body.meta.has_more,false);
  assert.equal((await api('other','/v1/owner/listings/'+listing.id)).status,404);
  assert.equal((await api('owner',`/v1/owner/listings/${listing.id}/commands`,{method:'POST',body:{action:'pause',listing_version:99}})).status,409);
 });
 await t.test('report notes require live staff membership even through raw PostgREST',async()=>{
  const fixture=readFileSync('supabase/tests/helpers/domain.inc','utf8')+'\n'+readFileSync('supabase/tests/helpers/discovery.inc','utf8');
  const id=sql(fixture+`\nselect pg_temp.discovery_fixture('${actors.owner.id}','application-report-${crypto.randomUUID()}');`).split('\n').at(-1).trim();
  const created=await api('student',`/v1/listings/${id}/reports`,{method:'POST',body:{category:'other_concern',explanation:'Synthetic private API report'},headers:{'idempotency-key':crypto.randomUUID()}});assert.equal(created.status,201);report=created.body.data;
  assert.equal((await api('student',`/v1/moderation/reports/${report.id}/escalate`,{method:'POST',body:{expected_version:1,reason:'Synthetic internal escalation'}})).status,403);
  const escalated=await api('moderator',`/v1/moderation/reports/${report.id}/escalate`,{method:'POST',body:{expected_version:1,reason:'Synthetic internal escalation'}});assert.equal(escalated.status,200);assert.equal(escalated.body.data.version,2);
  const raw=await actors.student.sdk.from('listing_reports').select('escalation_reason').eq('id',report.id);assert.equal(raw.error?.code,'42501');
  const own=await api('student','/v1/me/reports');assert.equal(own.status,200);assert.equal(own.body.data.length,1);assert.equal('escalation_reason' in own.body.data[0],false);
  const queue=await api('moderator','/v1/moderation/reports?escalated=true');assert.equal(queue.status,200);assert.ok(queue.body.data.some(r=>r.id===report.id&&r.escalation_reason==='Synthetic internal escalation'));
  sql(`select private.grant_staff_membership('${actors.student.id}','moderator',null,'Synthetic reporter conflict test','TEST-APPLICATION');`);
  assert.equal((await api('student',`/v1/moderation/reports/${report.id}`)).status,404);
  assert.equal((await api('student',`/v1/moderation/reports/${report.id}/escalate`,{method:'POST',body:{expected_version:2,reason:'Synthetic own report escalation'}})).status,403);
  sql(`select private.revoke_staff_membership(id,null,'Synthetic API access revocation','TEST-APPLICATION') from public.staff_memberships where user_id='${actors.moderator.id}' and active;`);
  assert.equal((await api('moderator','/v1/moderation/reports')).status,403);
 });
 await t.test('maintenance blocks writes and discovery while the protected admin recovery path stays available',async()=>{
  const settings=(await api('admin','/v1/admin/overview')).body.data.settings;
  try{
   assert.equal((await api('admin','/v1/admin/settings',{method:'PATCH',body:{maintenance:true,expected_version:settings.version,reason:'Synthetic maintenance API rehearsal'}})).status,200);
   assert.equal((await api(null,'/v1/listings?limit=1')).status,503);
   const denied=await api('student','/v1/me',{method:'PATCH',body:{display_name:'Synthetic not committed'}});assert.equal(denied.status,503);assert.equal(denied.body.error.code,'MAINTENANCE');
  }finally{const current=(await api('admin','/v1/admin/overview')).body.data.settings;assert.equal((await api('admin','/v1/admin/settings',{method:'PATCH',body:{maintenance:false,expected_version:current.version,reason:'Synthetic maintenance API recovery'}})).status,200);}
  assert.equal((await api(null,'/v1/listings?limit=1')).status,200);
 });
 }finally{
  const ids=Object.values(actors).map(a=>`'${a.id}'`).join(',');
  if(ids)sql(`delete from public.listing_reports where listing_id in(select id from public.listings where owner_id in(${ids}));delete from public.listings where owner_id in(${ids});`);
  for(const actor of Object.values(actors)){assert.equal((await admin.auth.admin.deleteUser(actor.id)).error,null);await actor.sdk.auth.dispose();}
  // This SQL-only policy fixture has no provider Auth instance/session. Remove
  // it through the same disposable SQL operator that created it, not Auth Admin.
  if(!reviewerExisted)sql("delete from auth.users where id='e1300000-0000-4000-8000-000000000099'");
  await admin.auth.dispose();
 }
});
