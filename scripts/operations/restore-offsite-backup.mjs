// Restore only in a disposable Docker database with no network/ports/host mounts.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {resolve,join} from 'node:path';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {validateBackupManifest,snapshotSQL,digest,tableName} from './backup-format.mjs';

const directory=resolve(process.env.ROOM_POINT_RESTORE_DIRECTORY||''),environment=process.argv[2],manifest=await validateBackupManifest(directory,environment);
if(process.env.ROOM_POINT_EXPECTED_BACKUP_RUN){assert.match(process.env.ROOM_POINT_EXPECTED_BACKUP_RUN,/^[1-9][0-9]{0,19}$/);assert.equal(String(manifest.workflow_run_id),process.env.ROOM_POINT_EXPECTED_BACKUP_RUN);assert.equal(manifest.source_sha,process.env.ROOM_POINT_BACKUP_SOURCE_SHA);}
const image='public.ecr.aws/supabase/postgres@sha256:407e2a430da86b95e9bd135dc2fab113265a6074d9c64b20e4f098829c98f626';
const age=resolve('test-results/tools/age-v1.4.0/age/age'+(process.platform==='win32'?'.exe':'')),container='rp-restore-'+randomUUID().replaceAll('-',''),database='room_point_recovered',label='com.roompoint.purpose=isolated-backup-recovery';
let identity=Buffer.from(process.env.ROOM_POINT_BACKUP_AGE_IDENTITY||''),created=false;delete process.env.ROOM_POINT_BACKUP_AGE_IDENTITY;
if(!identity.toString().includes('AGE-SECRET-KEY-'))throw Error('Protected recovery identity is required.');
const started=Date.now(),proof={format:'room-point-offsite-recovery-v2',source_environment:manifest.environment,source_project:manifest.project,started_at:new Date().toISOString(),no_hosted_restore_connection:true,no_network:true,no_published_ports:true,no_host_mounts:true};
function command(exe,args,input){const r=spawnSync(exe,args,{input,timeout:120000,maxBuffer:32*1024*1024,windowsHide:true});if(r.status!==0)throw Error('Isolated recovery command failed; provider/SQL diagnostics suppressed.');return r.stdout;}
function sql(statement,db=database){return command('docker',['exec','-i',container,'psql','-XqAt','-U','supabase_admin','-d',db,'-v','ON_ERROR_STOP=1'],"set search_path=public,extensions;\n"+statement).toString().trim();}
function decryptJSON(name){const data=command(age,['--decrypt','--identity','-',join(directory,name)],identity);try{return JSON.parse(data.toString('utf8'));}finally{data.fill(0);}}
async function restoreStream(name,args,expected){
 const decrypt=spawn(age,['--decrypt','--identity','-',join(directory,name)],{stdio:['pipe','pipe','pipe'],windowsHide:true}),finished=once(decrypt,'close');decrypt.stderr.on('data',()=>{});decrypt.stdin.end(identity);
 const target=spawn('docker',['exec','-i',container,...args],{stdio:['pipe','pipe','pipe'],windowsHide:true}),done=once(target,'close');let diagnostics='';target.stderr.on('data',c=>{diagnostics=(diagnostics+c.toString()).slice(-4096);});target.stdout.on('data',()=>{});
 const h=createHash('sha256');let size=0;const measure=new Transform({transform(chunk,_,next){h.update(chunk);size+=chunk.length;next(null,chunk);}});
 try{const [a,b]=await Promise.all([finished,done,pipeline(decrypt.stdout,measure,target.stdin)]);if(a[0]!==0||b[0]!==0)throw Error('Restore failed');assert.equal(h.digest('hex'),expected.plaintext_sha256);assert.equal(size,expected.plaintext_bytes);}catch{proof.failed_stream=name;proof.SQLSTATE=diagnostics.match(/ERROR:\s+([0-9A-Z]{5})/)?.[1]||null;proof.SQL_line=diagnostics.match(/<stdin>:(\d+)/)?.[1]||null;decrypt.kill();target.kill();throw Error('Encrypted restore stream or plaintext digest verification failed; no payload logged.');}finally{diagnostics='';}
}
try{
 proof.stage='encrypted metadata';const expected=decryptJSON('verification.json.age'),objects=decryptJSON('storage-inventory.json.age');
 assert.equal(expected.format,'room-point-restore-verification-v2');assert.equal(expected.project,manifest.project);assert.equal(expected.environment,environment);assert.equal(expected.source_stable_before_after,true);assert.equal(objects.length,manifest.storage_objects);
 const specs=new Map(expected.plaintext_files.map(f=>[f.file,f]));
 proof.stage='isolated container startup';const password=randomBytes(32).toString('hex'),childEnv={...process.env,POSTGRES_PASSWORD:password};
 const createdResult=spawnSync('docker',['run','--detach','--network','none','--name',container,'--label',label,'--env','POSTGRES_PASSWORD','--memory','1536m',image],{env:childEnv,encoding:'utf8',timeout:120000,windowsHide:true});delete childEnv.POSTGRES_PASSWORD;if(createdResult.status!==0)throw Error('Could not start isolated recovery database.');created=true;
 const settings=JSON.parse(command('docker',['inspect',container]).toString())[0];assert.equal(settings.HostConfig.NetworkMode,'none');assert.deepEqual(settings.HostConfig.PortBindings,{});assert.equal(settings.Mounts.some(m=>m.Type==='bind'),false);assert.equal(settings.Config.Labels['com.roompoint.purpose'],'isolated-backup-recovery');
 for(let n=0;;n++){const r=spawnSync('docker',['exec',container,'pg_isready','-h','127.0.0.1','-U','postgres'],{stdio:'ignore',windowsHide:true});if(r.status===0)break;if(n>=59)throw Error('Recovery database readiness timeout');await new Promise(done=>setTimeout(done,1000));}
 command('docker',['exec',container,'createdb','-U','supabase_admin','--template=template0',database]);
 sql('drop schema public;create schema extensions;create extension if not exists pgcrypto with schema extensions;create extension if not exists "uuid-ossp" with schema extensions;');
 proof.stage='schema restore';const psql=['psql','-Xq','-U','supabase_admin','-d',database,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=sqlstate'];
 await restoreStream('schema.sql.age',psql,specs.get('schema.sql.age'));
 const total=JSON.parse(sql("select jsonb_build_object('rows',(select coalesce(sum(n_live_tup),0) from pg_stat_user_tables),'ledger',(select count(*) from supabase_migrations.schema_migrations));"));assert.equal(total.ledger,0);
 // Disable triggers only in this new empty recovery database. No hosted or
 // existing development database is accepted or connected by this program.
 sql("alter database "+database+" set session_replication_role='replica';");
 proof.stage='data restore';await restoreStream('data.sql.age',psql,specs.get('data.sql.age'));
 sql("alter database "+database+" reset session_replication_role;");
 for(const name of ['auth.schema_migrations','storage.migrations']){
  const [schema,table]=name.split('.'),qualified=tableName(schema,table),rows=expected.provider_ledgers[name];assert.ok(Array.isArray(rows));
  if(sql('select count(*) from '+qualified)==='0'&&rows.length)sql(`insert into ${qualified} select * from jsonb_populate_recordset(null::${qualified},'${JSON.stringify(rows).replaceAll("'","''")}'::jsonb);`);
 }
 for(const sequence of expected.snapshot.sequences){const [schema,name]=sequence.name.split('.');tableName(schema,name);assert.match(sequence.value,/^[0-9]{1,20}$/);assert.equal(typeof sequence.is_called,'boolean');sql(`select setval('"${schema}"."${name}"'::regclass,${sequence.value}::bigint,${sequence.is_called});`);}
 proof.stage='all-table and security comparison';const actual=JSON.parse(sql(snapshotSQL(expected.tables,expected.sequences)));
 try{assert.deepEqual(actual,expected.snapshot);}catch{
  const equal=(a,b)=>{try{assert.deepEqual(a,b);return true;}catch{return false;}};
  proof.comparison_diagnostics=Object.keys(expected.snapshot).filter(k=>!equal(actual[k],expected.snapshot[k])).map(section=>({section,expected_count:expected.snapshot[section]?.length,actual_count:actual[section]?.length,objects:(expected.snapshot[section]||[]).flatMap((value,index)=>equal(value,actual[section]?.[index])?[]:[{name:value.name||value.tablename||String(index),schema:value.schema||value.schemaname,fields:value&&typeof value==='object'?[...new Set([...Object.keys(value),...Object.keys(actual[section]?.[index]||{})])].filter(k=>!equal(value[k],actual[section]?.[index]?.[k])):[],...(section==='security'?{expected_acl:value.acl,actual_acl:actual[section]?.[index]?.acl}:{})}]).slice(0,8)}));
  throw Error('Restored table/ledger/function/RLS/grant verification mismatch');
 }
 command('docker',['exec',container,'mkdir','-p','/tmp/recovered-objects']);
 proof.stage='private object recovery';let objectBytes=0;for(let index=0;index<objects.length;index++){
  const object=objects[index],name='object-'+String(index+1).padStart(8,'0')+'.age';assert.equal(object.file,name);
  const path='/tmp/recovered-objects/'+String(index+1).padStart(8,'0');
  await restoreStream(name,['sh','-c','cat > '+path],object);
  const restoredHash=command('docker',['exec',container,'sha256sum',path]).toString().split(/\s/)[0];assert.equal(restoredHash,object.plaintext_sha256);objectBytes+=object.plaintext_bytes;
 }
 proof.status='passed';Object.assign(proof,{table_count:expected.tables.length,all_table_digests_equal:true,migration_ledger:actual.ledger,function_security_RLS_table_column_grants_equal:true,target_was_empty:true,storage_object_count:objects.length,storage_bytes:objectBytes,all_private_object_bytes_recovered_and_hash_verified:true,source_snapshot_stable:true,encrypted_manifest_sha256:digest(Buffer.from(JSON.stringify(manifest))),roles_note:'Provider roles/extension binaries are provisioned infrastructure; logical owner/ACL definitions are verified, not applied to another live cluster.',storage_note:'Private object mappings and bytes are recovered in the isolated container. This is not a live provider Storage API import or a restore over a hosted Supabase project.'});
}catch{proof.status='failed';proof.failure='Recovery failed; encrypted artifacts retained, SQL/data/identity diagnostics suppressed.';process.exitCode=1;}
finally{
 identity.fill(0);identity=undefined;
 if(created){const check=JSON.parse(command('docker',['inspect',container]).toString())[0];if(check.Config.Labels['com.roompoint.purpose']==='isolated-backup-recovery'&&/^rp-restore-[a-f0-9]{32}$/.test(container))command('docker',['rm','--force','--volumes',container]);else throw Error('Unexpected recovery container; refusing cleanup.');}
 proof.completed_at=new Date().toISOString();proof.elapsed_ms=Date.now()-started;const output=resolve('test-results/operations');mkdirSync(output,{recursive:true});writeFileSync(join(output,'offsite-recovery.json'),JSON.stringify(proof,null,2)+'\n');
}
console.log(JSON.stringify({status:proof.status,table_count:proof.table_count,private_objects:proof.storage_object_count,no_network:true,no_hosted_restore:true}));
