// v2: encrypted SQL/Storage plus independently comparable restore metadata.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {createWriteStream,createReadStream,mkdirSync,writeFileSync,unlinkSync,appendFileSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {Readable,Transform} from 'node:stream';
import {resolve,join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {backupTarget,backupSchemas,tableCatalogSQL,sequenceCatalogSQL,snapshotSQL} from './backup-format.mjs';

const environment=process.argv[2],recipient=process.env.ROOM_POINT_BACKUP_AGE_RECIPIENT;
const target=backupTarget(environment,recipient,process.env.ROOM_POINT_BACKUP_DIRECTORY),stamp=new Date().toISOString().replace(/[:.]/g,''),output=join(target.directory,environment,target.project,stamp);
mkdirSync(output,{recursive:true});
const age=resolve('test-results/tools/age-v1.4.0/age/age'+(process.platform==='win32'?'.exe':'')),files=[],plaintextFiles=[],started=Date.now();
// The closed-gate prelaunch database normally changes only at cleanup ticks.
// Avoid starting a multi-dump proof immediately before that known writer.
const secondsIntoQuarter=(new Date().getUTCMinutes()%15)*60+new Date().getUTCSeconds();
let quietWait=secondsIntoQuarter>780?900-secondsIntoQuarter+10:secondsIntoQuarter<10?10-secondsIntoQuarter:0;
while(quietWait>0){const slice=Math.min(20,quietWait);await new Promise(done=>setTimeout(done,slice*1000));quietWait-=slice;}
function cli(args){return spawn('pwsh',['-NoProfile','-Command',`$OutputEncoding=[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); npx --yes supabase@3.8.0 --agent yes ${args}`],{stdio:['ignore','pipe','pipe'],windowsHide:true});}
function query(sql){
 const file=resolve('test-results/operations/offsite-query-'+randomUUID()+'.sql');mkdirSync(resolve('test-results/operations'),{recursive:true});writeFileSync(file,sql);
 try{const r=spawnSync('pwsh',['-NoProfile','-Command',`npx --yes supabase@3.8.0 --agent yes db query --remote=${target.project} --read-only --file '${file.replaceAll('\\','/')}' --output-format json`],{encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024,windowsHide:true});if(r.status!==0)throw Error('Backup verification query failed; no provider payload logged.');return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))).rows;}finally{unlinkSync(file);}
}
async function encrypt(name,source){
 const path=join(output,name),child=spawn(age,['--encrypt','--recipient',recipient],{stdio:['pipe','pipe','pipe'],windowsHide:true}),done=once(child,'close');child.stderr.on('data',()=>{});
 const plaintext=createHash('sha256');let plaintextBytes=0;
 const measured=new Transform({transform(chunk,_,next){plaintext.update(chunk);plaintextBytes+=chunk.length;next(null,chunk);}});
 try{const [code]=await Promise.all([done,pipeline(source,measured,child.stdin),pipeline(child.stdout,createWriteStream(path,{flags:'wx',mode:0o600}))]);if(code[0]!==0)throw Error('Encryption failed');}catch{child.kill();throw Error('Backup encryption failed; partial ciphertext is not a valid export.');}
 const encrypted=createHash('sha256');let encryptedBytes=0;for await(const chunk of createReadStream(path)){encrypted.update(chunk);encryptedBytes+=chunk.length;}
 files.push({file:name,encrypted_bytes:encryptedBytes,encrypted_sha256:encrypted.digest('hex')});const result={file:name,plaintext_bytes:plaintextBytes,plaintext_sha256:plaintext.digest('hex')};plaintextFiles.push(result);return result;
}
const tables=query(tableCatalogSQL),sequences=query(sequenceCatalogSQL),before=query(snapshotSQL(tables,sequences))[0].evidence;
// Supabase's logical dump intentionally omits these provider migration rows.
// Preserve them separately inside encrypted verification metadata as well.
const providerLedgers=query("select jsonb_build_object('auth.schema_migrations',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from auth.schema_migrations x),'storage.migrations',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from storage.migrations x)) ledgers")[0].ledgers;
for(const [name,flags]of [['roles','--role-only'],['schema','--schema '+backupSchemas.join(',')],['data','--data-only --use-copy --schema '+backupSchemas.join(',')]]){
 const child=cli(`db dump --remote=${target.project} --output-format text ${flags}`),done=once(child,'close');child.stderr.on('data',()=>{});
 await encrypt(name+'.sql.age',child.stdout);if((await done)[0]!==0)throw Error('Provider dump failed; no complete backup manifest created.');
}
const rows=query("select bucket_id,name,coalesce(metadata->>'mimetype','application/octet-stream') content_type from storage.objects order by bucket_id,name"),objects=[];let sdk;
for(const row of rows){
 if(!process.env.ROOM_POINT_STORAGE_BACKUP_KEY)throw Error('Private objects exist; configure the protected Storage backup credential before calling this a complete backup.');
 sdk||=createClient(`https://${target.project}.supabase.co`,process.env.ROOM_POINT_STORAGE_BACKUP_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(60000)})}});
 const value=await sdk.storage.from(row.bucket_id).download(row.name);if(value.error)throw Error('A private object could not be exported.');
 const name='object-'+String(objects.length+1).padStart(8,'0')+'.age',measured=await encrypt(name,value.data.stream());objects.push({...row,file:name,plaintext_bytes:measured.plaintext_bytes,plaintext_sha256:measured.plaintext_sha256});
}
const after=query(snapshotSQL(tables,sequences))[0].evidence;
try{assert.deepEqual(after,before);}catch{throw Error('Source changed across the export; no complete manifest created. Retry during a quiet interval.');}
await encrypt('storage-inventory.json.age',Readable.from([Buffer.from(JSON.stringify(objects))]));
const verification={format:'room-point-restore-verification-v2',environment,project:target.project,tables,sequences,provider_ledgers:providerLedgers,snapshot:before,plaintext_files:[...plaintextFiles],source_stable_before_after:true};
await encrypt('verification.json.age',Readable.from([Buffer.from(JSON.stringify(verification))]));
if(files.reduce((total,file)=>total+file.encrypted_bytes,0)>33554432)throw Error('Encrypted export exceeds the fixed 32 MiB free-budget guard; no upload manifest created. Review capacity and destination before increasing it.');
writeFileSync(join(output,'manifest.json'),JSON.stringify({format:'room-point-age-v2',environment,project:target.project,created_at:new Date().toISOString(),source_sha:process.env.GITHUB_SHA||null,workflow_run_id:process.env.GITHUB_RUN_ID||null,age_version:'1.4.0',files,storage_objects:objects.length,source_stable_before_after:true,plaintext_written:false},null,2)+'\n',{mode:0o600});
if(process.env.GITHUB_OUTPUT){if(/[\r\n]/.test(output))throw Error('Unexpected artifact path');appendFileSync(process.env.GITHUB_OUTPUT,'backup_directory='+output+'\n');}
console.log(JSON.stringify({status:'passed',environment,project:target.project,output,encrypted_files:files.length,storage_objects:objects.length,table_count:tables.length,elapsed_ms:Date.now()-started,plaintext_written:false}));
