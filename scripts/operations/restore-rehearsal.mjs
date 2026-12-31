// Run only from the disposable Supabase acceptance harness. No hosted targets.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import { resolve,join,basename } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const workspace=resolve(process.env.ROOM_POINT_AUTH_TEST_WORKSPACE||''),gateway=process.env.ROOM_POINT_AUTH_TEST_GATEWAY;
assert.equal(resolve(workspace,'..'),resolve(tmpdir()));assert.match(basename(workspace),/^room-point-auth-/);assert.match(gateway||'',/^http:\/\/127\.0\.0\.1:\d+$/);
const project=/^project_id = "(rp-auth-[a-z0-9]+)"/m.exec(readFileSync(join(workspace,'supabase/config.toml'),'utf8'))?.[1];assert.ok(project);
const db='supabase_db_'+project,target='rp_restore_'+crypto.randomUUID().replaceAll('-',''),directory=resolve('test-results/operations');mkdirSync(directory,{recursive:true});
const suffix=process.platform==='win32'?'.exe':'',age=resolve('test-results/tools/age-v1.4.0/age/age'+suffix),keygen=resolve('test-results/tools/age-v1.4.0/age/age-keygen'+suffix);
const started=Date.now(),proof={scope:'synthetic local database recovery plus physical private Storage byte recovery',started_at:new Date().toISOString()};
const digest=b=>createHash('sha256').update(b).digest('hex');
function exec(cmd,args,input){const r=spawnSync(cmd,args,{input,timeout:120000,maxBuffer:128*1024*1024,windowsHide:true});if(r.status!==0)throw Error('Recovery tool failed: '+cmd+'; '+r.stderr?.toString().slice(0,400));return r.stdout;}
function sql(statement,database='postgres'){return exec('docker',['exec','-i',db,'psql','-XqAt','-U',database===target?'supabase_admin':'postgres','-d',database,'-v','ON_ERROR_STOP=1'],"set search_path='';\n"+statement).toString().trim();}
const sdk=createClient(gateway,process.env.ROOM_POINT_AUTH_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
let identity,plain,restored,schema,created=false;
const storagePath='synthetic-recovery/'+crypto.randomUUID()+'.txt',bytes=Buffer.from('Synthetic private storage recovery canary '+crypto.randomUUID());
try{
 // Private test bucket is local-only, separate from the image validation policy.
 const bucket='recovery-'+crypto.randomUUID();const b=await sdk.storage.createBucket(bucket,{public:false});assert.equal(b.error,null);
 const uploaded=await sdk.storage.from(bucket).upload(storagePath,bytes,{contentType:'text/plain',upsert:false});assert.equal(uploaded.error,null);
 const objectRows=JSON.parse(sql("select coalesce(json_agg(json_build_object('bucket',bucket_id,'path',name,'content_type',coalesce(metadata->>'mimetype','application/octet-stream')) order by bucket_id,name),'[]') from storage.objects;")),objects=[];let totalObjectBytes=0;
 for(const row of objectRows){const payload=await sdk.storage.from(row.bucket).download(row.path);assert.equal(payload.error,null);const content=Buffer.from(await payload.data.arrayBuffer());totalObjectBytes+=content.length;assert.ok(totalObjectBytes<=67108864,'Synthetic recovery fixture exceeds the bounded memory budget');objects.push({...row,bytes:content.toString('base64'),sha256:digest(content)});content.fill(0);}
 const tables=JSON.parse(sql("select coalesce(json_agg(format('%I.%I',schemaname,tablename) order by schemaname,tablename),'[]') from pg_tables where schemaname in('public','private','auth','storage');"));
 assert.ok(tables.length>10);
 const manifestQuery="select jsonb_object_agg(name,hash) from ("+tables.map(t=>`select '${t}' name,md5(coalesce((select jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text)::text from ${t} x),'[]')) hash`).join(' union all ')+") m;";
 const before=sql(manifestQuery),ledger=sql('select array_agg(version order by version) from supabase_migrations.schema_migrations');
 schema=exec('docker',['exec',db,'pg_dump','-U','postgres','-d','postgres','--schema-only','--schema=public','--schema=private','--schema=auth','--schema=storage']);
 plain=exec('docker',['exec',db,'pg_dump','-U','postgres','-d','postgres','--data-only','--no-owner','--no-privileges','--schema=public','--schema=private','--schema=auth','--schema=storage']);
 // Standard age format; ephemeral recipient is held in memory for this rehearsal.
 identity=exec(keygen,[]);const recipient=exec(keygen,['-y'],identity).toString().trim();
 const bundle=Buffer.from(JSON.stringify({format:'room-point-logical-backup-v1',schema:schema.toString('base64'),sql:plain.toString('base64'),ledger,
   storage:objects}));
 const encrypted=exec(age,['--encrypt','--recipient',recipient],bundle),file=join(directory,'synthetic-recovery.age');writeFileSync(file,encrypted);
 bundle.fill(0);restored=exec(age,['--decrypt','--identity','-',file],identity);
 const decoded=JSON.parse(restored.toString()),recovered=Buffer.from(decoded.sql,'base64');assert.equal(digest(recovered),digest(plain));
 // Restore into an empty database in the same disposable provider cluster.
 // Cluster roles/extension binaries are infrastructure, separately provisioned.
 exec('docker',['exec',db,'createdb','-U','postgres','--template=template0',target]);created=true;
 sql('drop schema public;create schema extensions;create extension pgcrypto with schema extensions;create extension "uuid-ossp" with schema extensions;',target);
 sql(Buffer.from(decoded.schema,'base64').toString(),target);
 const empty=sql("select (select count(*) from public.listings)+(select count(*) from auth.users)+(select count(*) from storage.objects)",target);assert.equal(empty,'0');
 sql('set session_replication_role=replica;\n'+recovered.toString(),target);recovered.fill(0);
 assert.equal(sql(manifestQuery,target),before,'Every restored table must match the pre-export digest');
 const functionsQuery="select jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'source',md5(p.prosrc),'config',p.proconfig,'definer',p.prosecdef,'owner',pg_get_userbyid(p.proowner)) order by p.oid::regprocedure::text) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private');";
 assert.equal(sql(functionsQuery,target),sql(functionsQuery),'Restored functions preserve source, definer, search path and owner');
 const policiesQuery="select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname) from pg_policies p where schemaname in('public','storage');";
 assert.equal(sql(policiesQuery,target),sql(policiesQuery),'Restored RLS policies preserve role and row predicates');
 const tableSecurityQuery="select jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,'rls',c.relrowsecurity,'forced',c.relforcerowsecurity,'owner',pg_get_userbyid(c.relowner),'acl',(select jsonb_agg(to_jsonb(a) order by grantor,grantee,privilege_type,is_grantable) from aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a),'columns',(select jsonb_agg(jsonb_build_object('column',a.attname,'acl',(select jsonb_agg(to_jsonb(g) order by grantor,grantee,privilege_type,is_grantable) from aclexplode(a.attacl) g)) order by a.attnum) from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped)) order by n.nspname,c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in('r','p') and n.nspname in('public','private','auth','storage');";
 const restoredSecurity=JSON.parse(sql(tableSecurityQuery,target)),originalSecurity=JSON.parse(sql(tableSecurityQuery));
 for(let i=0;i<originalSecurity.length;i++)assert.deepEqual(restoredSecurity[i],originalSecurity[i],`Restored table security differs: ${originalSecurity[i].schema}.${originalSecurity[i].table}`);
 const ledgerRows=JSON.parse(sql('select coalesce(json_agg(t order by version),\'[]\') from supabase_migrations.schema_migrations t'));
 sql('create schema supabase_migrations;create table supabase_migrations.schema_migrations(version text primary key);'+ledgerRows.map(r=>`insert into supabase_migrations.schema_migrations(version) values('${r.version}');`).join(''),target);
 assert.equal(sql('select array_agg(version order by version) from supabase_migrations.schema_migrations',target),ledger);
 // Every object in this generated local project is synthetic. Prove a full
 // physical object-set loss and recovery, including normalized listing photos.
 for(const item of decoded.storage){assert.equal((await sdk.storage.from(item.bucket).remove([item.path])).error,null);assert.ok((await sdk.storage.from(item.bucket).download(item.path)).error);}
 assert.equal(sql('select count(*) from storage.objects'),'0','The synthetic source Storage set must be empty before restore');
 for(const item of decoded.storage){const recoveredBytes=Buffer.from(item.bytes,'base64');assert.equal(digest(recoveredBytes),item.sha256);
  assert.equal((await sdk.storage.from(item.bucket).upload(item.path,recoveredBytes,{contentType:item.content_type,upsert:false})).error,null);recoveredBytes.fill(0);
  const download=await sdk.storage.from(item.bucket).download(item.path);assert.equal(download.error,null);assert.equal(digest(Buffer.from(await download.data.arrayBuffer())),item.sha256);
 }
 assert.equal(sql('select count(*) from storage.objects'),String(decoded.storage.length));
 assert.equal(sql(`select count(*) from storage.objects where bucket_id='${bucket}' and name='${storagePath}'`,target),'1');
 proof.status='passed';proof.table_count=tables.length;proof.table_digests_equal=true;proof.migration_ledger_equal=true;proof.target_was_empty=true;
 proof.physical_object_deleted_and_restored=true;proof.object_bytes=bytes.length;proof.object_sha256=digest(bytes);proof.ciphertext_sha256=digest(encrypted);proof.portable_age_roundtrip=true;
 proof.all_synthetic_objects_deleted_and_restored=true;proof.storage_object_count=objects.length;proof.storage_total_bytes=totalObjectBytes;
 proof.schema_restored_into_empty_database=true;
 proof.function_security_boundaries_equal=true;proof.RLS_policy_definitions_equal=true;proof.table_security_boundaries_equal=true;
 proof.limitations=['Restored into a new empty database in the same disposable provider cluster; cluster roles and extension binaries are provisioned infrastructure.','Storage bytes restored physically in the disposable local Storage service; restored DB references verified separately.','Ephemeral rehearsal identity is discarded; these synthetic artifacts are not production backups.','Production export recipient, off-site retention and recovery custody require operator configuration.'];
 await sdk.storage.from(bucket).remove([storagePath]);await sdk.storage.deleteBucket(bucket);
}catch(error){proof.status='failed';proof.failure=error instanceof Error?error.message:'Recovery failed';throw error;}
finally{if(created)exec('docker',['exec',db,'dropdb','-U','postgres','--force',target]);identity?.fill(0);plain?.fill(0);restored?.fill(0);schema?.fill(0);proof.elapsed_ms=Date.now()-started;proof.completed_at=new Date().toISOString();writeFileSync(join(directory,'restore-rehearsal.json'),JSON.stringify(proof,null,2)+'\n');}
console.log('PASS: portable encrypted synthetic backup, empty-target logical database restore and physical private Storage byte recovery');
