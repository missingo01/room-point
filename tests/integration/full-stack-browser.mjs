// Actual disposable Auth/API/Storage browser acceptance; no credential traces,
// screenshots, request URLs, email bodies or session values are recorded.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { resolve, join, basename, relative, isAbsolute, extname } from "node:path";
import { tmpdir } from "node:os";
import { createClient } from "@supabase/supabase-js";
import { chromium, expect } from "@playwright/test";
import { initFixtureCodec, syntheticImage } from "./media-fixtures.mjs";
import { fulfillAccountDeletions } from "../../supabase/functions/_shared/account-deletion.ts";

const workspace=resolve(process.env.ROOM_POINT_AUTH_TEST_WORKSPACE||""),gateway=process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
assert.equal(resolve(workspace,".."),resolve(tmpdir())); assert.match(basename(workspace),/^room-point-auth-/);
assert.match(gateway||"",/^http:\/\/127\.0\.0\.1:\d+$/);
const project=/^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(readFileSync(join(workspace,"supabase/config.toml"),"utf8"))?.[1];assert.ok(project);
const key=process.env.ROOM_POINT_AUTH_TEST_ANON_KEY,service=process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY;assert.ok(key&&service);
const root=resolve('.'),out=join(root,'out'),evidence=join(root,'test-results/full-stack');mkdirSync(evidence,{recursive:true});
const admin=createClient(gateway,service,{auth:{persistSession:false,autoRefreshToken:false}}),accounts={},cases=[];
const password='Synthetic-'+crypto.randomUUID()+'-9a!',nonce=crypto.randomUUID().slice(0,8),title='Synthetic browser residence '+nonce;
const proof={scope:'disposable local synthetic integration; not public onboarding',google:false,cases,started_at:new Date().toISOString()};
function sql(text){const r=spawnSync('docker',['exec','-i','supabase_db_'+project,'psql','-XqAt','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],{input:text,encoding:'utf8',timeout:60000});if(r.status!==0)throw Error('Synthetic fixture SQL failed: '+r.stderr);return r.stdout.trim();}
function run(file,args,env=process.env){const r=spawnSync(process.execPath,[file,...args],{cwd:root,env,encoding:'utf8',timeout:600000,maxBuffer:8*1024*1024});writeFileSync(join(evidence,basename(file)+'.log'),(r.stdout||'')+(r.stderr||''));assert.equal(r.status,0,basename(file)+' failed; see redacted build log');}
async function check(name,fn){const start=Date.now();await fn();cases.push({name,status:'passed',milliseconds:Date.now()-start});console.log('PASS: '+name);}
async function emailLink(email,purpose){
 const port=/\[local_smtp\][\s\S]*?\nport = (\d+)/.exec(readFileSync(join(workspace,'supabase/config.toml'),'utf8'))?.[1];assert.ok(port);
 const mail='http://127.0.0.1:'+port;
 for(let n=0;n<40;n++){
  const inbox=await fetch(mail+'/api/v1/messages').then(r=>r.json());
  for(const message of inbox.messages||[]){if(!message.To?.some(r=>r.Address===email))continue;
   const content=await fetch(mail+'/api/v1/message/'+message.ID).then(r=>r.json());
   for(const value of (content.HTML||content.Text||'').match(/https?:[^\s"<>]+/g)||[]){const url=new URL(value.replaceAll('&amp;','&'));if(url.origin===gateway&&url.pathname==='/auth/v1/verify'&&url.searchParams.get('type')===purpose)return url.href;}
  }
  await new Promise(done=>setTimeout(done,250));
 }
 throw Error('Synthetic verification email was not delivered.');
}
let server,browser;
try{
 for(const role of ['owner','student','moderator','admin','other']){
  const email=`full-${role}-${nonce}@example.test`,r=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role:role==='owner'||role==='other'?'owner':'student',full_name:'Synthetic '+role}});
  assert.equal(r.error,null);accounts[role]={id:r.data.user.id,email};
 }
 sql(`select private.grant_staff_membership('${accounts.moderator.id}','moderator',null,'Synthetic browser review','TEST-FULL-STACK');select private.grant_staff_membership('${accounts.admin.id}','admin',null,'Synthetic browser administration','TEST-FULL-STACK');update public.media_capacity set uploads_enabled=true,last_cleanup_at=now() where id;`);
 const env={...process.env};for(const name of Object.keys(env))if(!name.startsWith('NEXT_PUBLIC_')&&/TOKEN|SECRET|PASSWORD|SUPABASE|ROOM_POINT|DATABASE|DB_URL|PRIVATE_KEY|AWS_ACCESS|S3_ACCESS/i.test(name))delete env[name];
 Object.assign(env,{GITHUB_PAGES:'true',NEXT_PUBLIC_BACKEND_MODE:'staging',NEXT_PUBLIC_ENABLE_REAL_LOGIN:'true',NEXT_PUBLIC_APP_URL:'http://localhost:3001/room-point',NEXT_PUBLIC_BASE_PATH:'/room-point',NEXT_PUBLIC_API_BASE_URL:gateway+'/functions/v1/api',NEXT_PUBLIC_SUPABASE_URL:gateway,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:key});
 await check('staging-mode static Pages export contains no private runtime modules or secrets',async()=>{run('scripts/build-pages.mjs',[],env);for(const file of ['scripts/check-pages-routes.mjs','scripts/check-pages-boundary.mjs','scripts/check-pages-environment.mjs','scripts/check-pages-media.mjs'])run(file,[],env);});
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.txt':'text/plain','.json':'application/json','.woff2':'font/woff2','.ico':'image/x-icon'};
 server=createServer((req,res)=>{try{if(!['GET','HEAD'].includes(req.method))throw Error();const path=decodeURIComponent(new URL(req.url,'http://localhost:3001').pathname);if(!path.startsWith('/room-point/'))throw Error();let target=resolve(out,path.slice(12));const scope=relative(out,target);if(scope.startsWith('..')||isAbsolute(scope))throw Error();if(statSync(target).isDirectory())target=join(target,'index.html');const bytes=readFileSync(target);res.writeHead(200,{'content-type':types[extname(target)]||'application/octet-stream','cache-control':'no-store'});res.end(req.method==='HEAD'?undefined:bytes);}catch{res.writeHead(404,{'content-type':'text/plain'});res.end('Unavailable');}});
 await new Promise((done,reject)=>{server.once('error',reject);server.listen(3001,'localhost',done);});
 browser=await chromium.launch({headless:true});
 async function login(role,returnTo,credential=password){const context=await browser.newContext({baseURL:'http://localhost:3001/room-point/'}),page=await context.newPage();page.setDefaultTimeout(15000);
  await page.goto('http://localhost:3001/room-point/sign-in/'+(returnTo?'?returnTo='+encodeURIComponent('/room-point'+returnTo):''));await page.getByLabel('Email address',{exact:true}).fill(accounts[role].email);await page.getByLabel('Password',{exact:true}).fill(credential);await page.getByRole('button',{name:'Continue',exact:true}).click();
  if(returnTo?.startsWith('/listings/'))await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible({timeout:30000});
  else await expect(page.getByRole('button',{name:'Sign out',exact:true})).toBeVisible({timeout:30000});return page;
 }
 const owner=await login('owner');let listingId,slug;
 await check('owner draft persists through real API with actor-bound identity',async()=>{
  await owner.getByRole('link',{name:'Create a listing',exact:true}).click();await owner.getByLabel('Title',{exact:true}).fill(title);await owner.keyboard.press('Tab');await expect(owner.getByLabel('City',{exact:true})).toBeFocused();assert.notEqual(await owner.getByLabel('City',{exact:true}).evaluate(e=>getComputedStyle(e).outlineStyle),'none');
  await owner.getByLabel('City',{exact:true}).selectOption({label:'Meerut'});await owner.getByLabel('Locality',{exact:true}).selectOption({label:'Daurli'});
  await owner.getByLabel('Monthly rent (INR)',{exact:true}).fill('5000');await owner.getByLabel('Security deposit (INR)',{exact:true}).fill('1000');await owner.getByLabel('Occupancy',{exact:true}).fill('Single');
  await owner.getByLabel('Description',{exact:true}).fill('Synthetic residence for end-to-end testing. Plain text: <img src=x onerror="window.__rpUnexpectedMarkup=true">');await owner.getByLabel('I am authorized to list this property and these details are accurate.',{exact:true}).check();await owner.getByRole('button',{name:'Save draft',exact:true}).click();
  await expect(owner.getByText('Draft saved on the server.',{exact:true})).toBeVisible();
  await owner.waitForURL(url=>/^[0-9a-f-]{36}$/i.test(url.searchParams.get('edit')||''));listingId=new URL(owner.url()).searchParams.get('edit');assert.match(listingId,/^[0-9a-f-]{36}$/i);
  const row=await admin.from('listings').select('id,owner_id,status,slug').eq('id',listingId).single();assert.equal(row.error,null);assert.equal(row.data.owner_id,accounts.owner.id);assert.equal(row.data.status,'draft');slug=row.data.slug;
  const revisions=await admin.from('listing_revisions').select('id').eq('listing_id',listingId);assert.equal(revisions.data.length,1);
 });
 await check('commercial owner drafts persist separately and private forms remain keyboard accessible',async()=>{
  await owner.getByRole('link',{name:'My listings',exact:true}).click();await owner.getByRole('link',{name:'List a shop',exact:true}).click();await owner.getByLabel('Title',{exact:true}).fill('Synthetic browser shop '+nonce);
  await owner.getByLabel('City',{exact:true}).selectOption({label:'Meerut'});await owner.getByLabel('Locality',{exact:true}).selectOption({label:'Daurli'});await owner.getByLabel('Monthly rent (INR)',{exact:true}).fill('9000');
  await owner.getByLabel('Shop category',{exact:true}).fill('Stationery');await owner.getByLabel('Business hours',{exact:true}).fill('09:00–18:00');await owner.getByLabel('Description',{exact:true}).fill('Synthetic commercial premises for integration acceptance only.');await owner.getByLabel('I am authorized to list this property and these details are accurate.',{exact:true}).check();await owner.getByRole('button',{name:'Save draft',exact:true}).click();
  await expect(owner.getByText('Draft saved on the server.',{exact:true})).toBeVisible();await owner.waitForURL(url=>!!url.searchParams.get('edit'));
  const saved=await admin.from('listings').select('kind,category,status').eq('id',new URL(owner.url()).searchParams.get('edit')).single();assert.equal(saved.error,null);assert.deepEqual(saved.data,{kind:'shop',category:'shop',status:'draft'});
  await owner.getByRole('link',{name:'My listings',exact:true}).click();await owner.getByRole('article').filter({has:owner.getByRole('heading',{name:title,exact:true})}).getByRole('link',{name:'Edit / revision',exact:true}).click();await expect(owner.getByLabel('Title',{exact:true})).toHaveValue(title);
 });
 await check('private image upload, normalization, finalization and submission work in the browser',async()=>{
  let failOnce=true;const storagePattern=gateway+'/storage/v1/object/listing-media-quarantine/**';await owner.route(storagePattern,route=>{if(failOnce){failOnce=false;return route.abort('failed');}return route.continue();});
  await initFixtureCodec();const image=syntheticImage('png',640,480,{profile:true});await owner.getByLabel('Choose property photograph').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(image)});
  await owner.getByRole('button',{name:'Upload and validate',exact:true}).click();await expect(owner.getByRole('alert').filter({hasText:'Image upload failed.'})).toBeVisible();await owner.getByRole('button',{name:'Retry / check upload',exact:true}).click();await expect(owner.getByText('Photo validated and finalized on the server.',{exact:true})).toBeVisible({timeout:120000});await owner.unroute(storagePattern);
  const photos=await admin.from('listing_media').select('processing_state,policy_version,processed_at').eq('listing_id',listingId);assert.equal(photos.data.length,1);assert.equal(photos.data[0].processing_state,'ready');assert.equal(photos.data[0].policy_version,'rp-media-v1');
  assert.equal((await admin.from('media_uploads').select('id').eq('listing_id',listingId)).data.length,1,'interrupted network retry must reuse one upload capability');
  await owner.getByRole('button',{name:'Remove photo',exact:true}).click();await expect(owner.getByText('Photo removed.',{exact:true})).toBeVisible();
  await owner.getByLabel('Choose property photograph').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(image)});await owner.getByRole('button',{name:'Upload and validate',exact:true}).click();await expect(owner.getByText('Photo validated and finalized on the server.',{exact:true})).toBeVisible({timeout:120000});
  assert.equal((await admin.from('listing_media').select('id').eq('listing_id',listingId).is('deleted_at',null)).data.length,1,'replacement leaves one active normalized photo');
  await owner.getByRole('button',{name:'Submit for review',exact:true}).click();await expect(owner.getByText('Submission confirmed. Your revision is awaiting staff review.',{exact:true})).toBeVisible();
 });
 const moderator=await login('moderator');
 await check('staff approval transaction publishes the exact validated revision',async()=>{
  await moderator.getByRole('article').filter({has:moderator.getByRole('heading',{name:title,exact:true})}).getByRole('link',{name:'Review revision',exact:true}).click();
  moderator.once('dialog',dialog=>dialog.accept());await moderator.getByRole('button',{name:'Approve and publish',exact:true}).click();await expect(moderator.getByText('Decision confirmed and recorded in audit history.',{exact:true})).toBeVisible();
  const row=await admin.from('listings').select('status,published_revision_id').eq('id',listingId).single();assert.equal(row.data.status,'published');assert.ok(row.data.published_revision_id);
 });
 const student=await login('student','/listings/view?id='+slug);
 await check('user-supplied markup renders as text and never executes in the public listing',async()=>{
  await expect(student.getByText('Synthetic residence for end-to-end testing. Plain text: <img src=x onerror="window.__rpUnexpectedMarkup=true">',{exact:true})).toBeVisible();assert.equal(await student.evaluate(()=>window.__rpUnexpectedMarkup),undefined);assert.equal(await student.locator('[onerror]').count(),0);
 });
 await check('public API discovery and private student enquiry create no localStorage authority',async()=>{
  await expect(student.getByRole('heading',{name:title,exact:true})).toBeVisible();await student.getByLabel('Message to the owner',{exact:true}).fill('Synthetic student browser enquiry.');await student.getByRole('button',{name:'Send enquiry',exact:true}).click();await expect(student.getByText(/Enquiry confirmed\./)).toBeVisible();
  const e=await admin.from('enquiries').select('student_id,owner_id,published_revision_id').eq('listing_id',listingId);assert.equal(e.data.length,1);assert.equal(e.data[0].student_id,accounts.student.id);assert.equal(e.data[0].owner_id,accounts.owner.id);assert.ok(e.data[0].published_revision_id);
  for(const page of [owner,student,moderator]){const saved=await page.evaluate(()=>({local:Object.values(localStorage),tab:Object.values(sessionStorage)}));assert.equal(JSON.stringify(saved).includes('access_token'),false);assert.equal(JSON.stringify(saved).includes('refresh_token'),false);}
 });
 await check('one owner response and student close preserve private history',async()=>{
  await owner.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Enquiries',exact:true}).click();await owner.getByRole('link',{name:'Open private conversation',exact:true}).click();await owner.getByLabel('Owner response',{exact:true}).fill('Synthetic single owner response.');await owner.getByRole('button',{name:'Send response',exact:true}).click();await expect(owner.getByText('Response confirmed by the server.',{exact:true})).toBeVisible();
  await student.getByRole('link',{name:'View your enquiries',exact:true}).click();await student.getByRole('link',{name:'Open private conversation',exact:true}).click();await expect(student.getByText('Synthetic single owner response.',{exact:true})).toBeVisible();student.once('dialog',d=>d.accept());await student.getByRole('button',{name:'Close enquiry',exact:true}).click();await expect(student.getByText('Enquiry closed.',{exact:true})).toBeVisible();
  const e=await admin.from('enquiries').select('id,state').eq('listing_id',listingId).single();assert.equal(e.data.state,'closed');const messages=await admin.from('enquiry_messages').select('id').eq('enquiry_id',e.data.id);assert.equal(messages.data.length,2);
 });
 await check('private reports and staff resolution use durable server state',async()=>{
  await student.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Find a stay',exact:true}).click();
  await student.locator(`a[href*="id=${slug}"]`).first().click();await student.getByText('Report a concern',{exact:true}).click();
  await student.getByLabel('Explanation (optional)',{exact:true}).fill('Synthetic private concern for browser resolution.');await student.getByRole('button',{name:'Submit private report',exact:true}).click();await expect(student.getByText('Report submitted. Your identity is not shown publicly.',{exact:true})).toBeVisible();
  await moderator.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Reports',exact:true}).click();
  const report=await admin.from('listing_reports').select('id').eq('listing_id',listingId).single();assert.equal(report.error,null);
  await moderator.locator(`a[href*="id=${report.data.id}"]`).click();await moderator.getByLabel('Internal escalation reason',{exact:true}).fill('Synthetic escalation for staff review.');moderator.once('dialog',d=>d.accept());await moderator.getByRole('button',{name:'Escalate for staff review',exact:true}).click();await expect(moderator.getByText('Report escalated for staff review.',{exact:true})).toBeVisible();await expect(moderator.getByText('Escalated: Synthetic escalation for staff review.',{exact:true})).toBeVisible();await expect(moderator.getByLabel('Resolution reason',{exact:true})).toHaveValue('');
  await moderator.getByLabel('Resolution reason',{exact:true}).fill('Synthetic concern investigated and resolved.');moderator.once('dialog',d=>d.accept());await moderator.getByRole('button',{name:'Confirm resolution',exact:true}).click();await expect(moderator.getByText('Report resolution recorded.',{exact:true})).toBeVisible();
  const row=await admin.from('listing_reports').select('status,resolved_by,resolution_reason,escalated_by').eq('id',report.data.id).single();assert.equal(row.data.status,'resolved');assert.equal(row.data.resolved_by,accounts.moderator.id);assert.equal(row.data.escalated_by,accounts.moderator.id);
  await student.getByRole('link',{name:'Account',exact:true}).click();await student.getByRole('link',{name:'My reports',exact:true}).click();await expect(student.getByText('Resolution: Synthetic concern investigated and resolved.',{exact:true})).toBeVisible();await expect(student.getByText('Synthetic escalation for staff review.',{exact:false})).toHaveCount(0);
 });
 const administrator=await login('admin');
 await check('provisioned admin and staff-only audit screens use protected server records',async()=>{
  await administrator.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Admin',exact:true}).click();await expect(administrator.getByRole('heading',{name:'Platform administration',exact:true})).toBeVisible();await expect(administrator.getByRole('heading',{name:'Owner accounts',exact:true})).toBeVisible();
  await administrator.getByLabel('Reason for an account or maintenance change',{exact:true}).fill('Synthetic browser maintenance rehearsal.');administrator.once('dialog',d=>d.accept());await administrator.getByRole('button',{name:'Turn on maintenance',exact:true}).click();await expect(administrator.getByText('Maintenance setting confirmed.',{exact:true})).toBeVisible();
  const maintenance=await fetch(gateway+'/functions/v1/api/v1/listings?limit=1',{headers:{apikey:key}});assert.equal(maintenance.status,503);assert.equal((await maintenance.json()).error.code,'MAINTENANCE');
  administrator.once('dialog',d=>d.accept());await administrator.getByRole('button',{name:'Turn off maintenance',exact:true}).click();await expect(administrator.getByRole('button',{name:'Turn on maintenance',exact:true})).toBeVisible();
  await administrator.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Audit',exact:true}).click();await expect(administrator.getByRole('heading',{name:'Immutable audit history',exact:true})).toBeVisible();await expect(administrator.getByRole('article').first()).toBeVisible();
 });
 await check('revoked staff loses loaded internal notes on the next denied request',async()=>{
  await expect(moderator.getByText('Escalated: Synthetic escalation for staff review.',{exact:true})).toBeVisible();
  sql(`select private.revoke_staff_membership(id,null,'Synthetic browser access revocation','TEST-FULL-STACK') from public.staff_memberships where user_id='${accounts.moderator.id}' and active;`);
  // Dispatch the ordinary refresh action without a focus event, to verify the
  // resource-denial path independently of the session provider's focus check.
  await moderator.getByRole('button',{name:'Refresh report',exact:true}).dispatchEvent('click');await expect(moderator.getByRole('alert').filter({hasText:'This account cannot access this record.'})).toBeVisible();
  await expect(moderator.getByText('Escalated: Synthetic escalation for staff review.',{exact:true})).toHaveCount(0);await expect(moderator.getByText('Synthetic private concern for browser resolution.',{exact:true})).toHaveCount(0);
  await moderator.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(moderator.getByRole('heading',{name:'Access restricted',exact:true})).toBeVisible();
 });
 await check('cross-account navigation is denied by real API and RLS',async()=>{const other=await login('other','/owner/listings/new?edit='+listingId);await expect(other.getByRole('alert').filter({hasText:/unavailable|cannot|access/i})).toContainText(/unavailable|cannot|access/i);});
 await check('mobile API outage is explicit and never falls back to demo listings',async()=>{
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();await page.route(gateway+'/functions/v1/api/v1/listings**',route=>route.fulfill({status:503,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'http://localhost:3001'},body:JSON.stringify({error:{code:'LISTINGS_UNAVAILABLE',message:'Synthetic outage'}})}));
  await page.goto('http://localhost:3001/room-point/listings/');await expect(page.getByRole('heading',{name:'Listings temporarily unavailable',exact:true})).toBeVisible();assert.equal((await page.locator('body').innerText()).includes('Sunrise Girls PG'),false);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 });
 await check('full document reload loses in-memory login and requires authentication',async()=>{await owner.reload();await expect(owner.getByRole('heading',{name:'Sign in required',exact:true})).toBeVisible();});
 await check('explicit sign-out clears private screens',async()=>{await administrator.getByRole('button',{name:'Sign out',exact:true}).click();await expect(administrator.getByRole('heading',{name:'Sign in required',exact:true})).toBeVisible();});
 const registrationContext=await browser.newContext(),registration=await registrationContext.newPage(),email='full-register-'+nonce+'@example.test';let recoveredPassword;
 await check('student registration and emailed PKCE verification work under the Pages base path',async()=>{
  await registration.goto('http://localhost:3001/room-point/register/student/');await registration.getByLabel('Full name',{exact:true}).fill('Synthetic registration');await registration.getByLabel('Email address',{exact:true}).fill(email);await registration.getByLabel('Password',{exact:true}).fill(password);
  await registration.getByRole('checkbox').check();await registration.getByRole('button',{name:'Create student account',exact:true}).click();await expect(registration.getByRole('status')).toContainText('check your email');
  await registration.goto(await emailLink(email,'signup'));await expect(registration.getByText('Your email is confirmed. Continue to sign in.',{exact:true})).toBeVisible({timeout:30000});
  assert.equal(new URL(registration.url()).search,'');assert.equal(new URL(registration.url()).hash,'');
 });
 await check('password recovery uses the emailed PKCE flow and clears the recovery session',async()=>{
  await registration.getByRole('link',{name:'Continue to sign in',exact:true}).click();await registration.getByRole('link',{name:'Forgot password?',exact:true}).click();
  // Email exists on both forms. Wait for the destination before filling it so
  // a fast CI runner cannot fill the departing sign-in form during navigation.
  await expect(registration.getByRole('heading',{name:'Reset your password',exact:true})).toBeVisible();
  await registration.getByLabel('Email address',{exact:true}).fill(email);await registration.getByRole('button',{name:'Send reset instructions',exact:true}).click();await expect(registration.getByRole('status')).toContainText('If the account is eligible');
  await registration.goto(await emailLink(email,'recovery'));const replacement='Changed-'+crypto.randomUUID()+'-8b!';recoveredPassword=replacement;await registration.getByLabel('Password',{exact:true}).fill(replacement);await registration.getByLabel('Confirm password',{exact:true}).fill(replacement);await registration.getByRole('button',{name:'Save new password',exact:true}).click();await expect(registration.getByText('Your password was changed. Sign in with your new password.',{exact:true})).toBeVisible({timeout:30000});
  const probe=createClient(gateway,key,{auth:{persistSession:false,autoRefreshToken:false}});assert.ok((await probe.auth.signInWithPassword({email,password})).error);assert.equal((await probe.auth.signInWithPassword({email,password:replacement})).error,null);await probe.auth.signOut();
 });
 await check('reauthenticated deletion disables access, then the leased worker performs the due Auth purge',async()=>{
  accounts.registered={email};const page=await login('registered',undefined,recoveredPassword);await page.getByRole('link',{name:'My account',exact:true}).click();await page.getByLabel('Confirm account email',{exact:true}).fill(email);await page.getByLabel('Confirm current password',{exact:true}).fill(recoveredPassword);await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Request account deletion',exact:true}).click();await expect(page.getByRole('heading',{name:'Account deletion requested',exact:true})).toBeVisible({timeout:30000});
  const due=JSON.parse(sql("select json_agg(row_to_json(r)) from (select user_id,requested_at,purge_after from private.account_deletion_requests where completed_at is null) r"));assert.equal(due.length,1);
  const revoked=await fulfillAccountDeletions(admin);assert.equal(revoked.retry,0);assert.equal(revoked.revoked,1);
  const probe=createClient(gateway,key,{auth:{persistSession:false,autoRefreshToken:false}});assert.ok((await probe.auth.signInWithPassword({email,password:recoveredPassword})).error);
  sql(`update private.account_deletion_requests set requested_at=now()-interval '31 days',purge_after=now()-interval '1 day' where user_id='${due[0].user_id}'`);
  const purged=await fulfillAccountDeletions(admin);assert.equal(purged.retry,0);assert.equal(purged.purged,1);assert.equal((await admin.auth.admin.getUserById(due[0].user_id)).error?.status,404);
  assert.equal(sql(`select count(*) from private.account_deletion_requests where user_id='${due[0].user_id}' and completed_at is not null`),'1');
 });
 proof.status='passed';proof.completed_at=new Date().toISOString();
}catch(error){proof.status='failed';proof.failure=(error instanceof Error?error.message:'Browser acceptance failed').replaceAll(password,'[REDACTED]').replaceAll(service,'[REDACTED]').replaceAll(key,'[REDACTED]');
 if(browser){proof.visible_pages=[];for(const context of browser.contexts())for(const page of context.pages())proof.visible_pages.push({route:new URL(page.url()).pathname,text:(await page.locator('body').innerText().catch(()=>'' )).slice(0,6000)});}
 throw Error(proof.failure);}
finally{writeFileSync(join(evidence,'browser-acceptance.json'),JSON.stringify(proof,null,2)+'\n');if(browser)await browser.close();if(server)await new Promise(done=>server.close(done));}
