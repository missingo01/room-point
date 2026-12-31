// Standard age-encrypted SQL/Storage export. Run from an authorized operator
// session; this tool never applies migrations or restores into a hosted project.
import { spawn,spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createReadStream,createWriteStream,mkdirSync,writeFileSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { resolve,join,relative,isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const environment=process.argv[2],projects={staging:'ggoqxphkqmivoikxolgt',production:'xlixjbcuvlpkdjdysqaw'},project=projects[environment];
const recipient=process.env.ROOM_POINT_BACKUP_AGE_RECIPIENT,directory=process.env.ROOM_POINT_BACKUP_DIRECTORY;
if(!project||!recipient||!/^age1[a-z0-9]+$/.test(recipient)||!directory||!isAbsolute(directory))throw Error('Select staging/production, an age recipient and an absolute private backup directory.');
const location=resolve(directory),scope=relative(resolve('.'),location);if(!scope.startsWith('..')&&!isAbsolute(scope))throw Error('Live backups must be outside the Git workspace.');
const age=resolve('test-results/tools/age-v1.4.0/age/age'+(process.platform==='win32'?'.exe':''));
const stamp=new Date().toISOString().replace(/[:.]/g,''),output=join(location,environment,project,stamp);mkdirSync(output,{recursive:true});
const files=[],started=Date.now();
async function encryptedFile(name,stream){const path=join(output,name),worker=spawn(age,['--encrypt','--recipient',recipient],{stdio:['pipe','pipe','pipe'],windowsHide:true});
 worker.stderr.on('data',()=>{});const done=once(worker,'close');
 try{const [result]=await Promise.all([done,pipeline(stream,worker.stdin),pipeline(worker.stdout,createWriteStream(path,{flags:'wx',mode:0o600}))]);
  if(result[0]!==0)throw Error('Backup encryption failed; no plaintext was written.');
 }catch{worker.kill();throw Error('Backup encryption failed; partial ciphertext is not a valid backup.');}
 const hash=createHash('sha256');let bytes=0;for await(const part of createReadStream(path)){hash.update(part);bytes+=part.length;}
 files.push({file:name,encrypted_bytes:bytes,encrypted_sha256:hash.digest('hex')});
}
function cli(args){return spawn('pwsh',['-NoProfile','-Command',"$OutputEncoding=[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); npx --yes supabase@3.8.0 --agent yes "+args],{stdio:['ignore','pipe','pipe'],windowsHide:true});}
for(const [section,flags]of [['roles','--role-only'],['schema',''],['data','--data-only --use-copy --schema public,private,auth,storage,supabase_migrations']]){
 const worker=cli(`db dump --remote=${project} --output-format text ${flags}`),done=once(worker,'close');worker.stderr.on('data',()=>{});
 await encryptedFile(section+'.sql.age',worker.stdout);const [code]=await done;if(code!==0)throw Error('Provider export failed. Partial ciphertext is not a valid backup.');
}
const query=resolve('test-results/operations/backup-paths-'+crypto.randomUUID()+'.sql');mkdirSync(resolve('test-results/operations'),{recursive:true});
writeFileSync(query,"select bucket_id,name from storage.objects where bucket_id in ('listing-media','listing-media-quarantine') order by bucket_id,name;\n");
const reply=spawnSync('pwsh',['-NoProfile','-Command',`npx --yes supabase@3.8.0 --agent yes db query --remote=${project} --read-only --file '${query.replaceAll('\\','/')}' --output-format json`],{encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024,timeout:120000});
if(reply.status!==0)throw Error('Storage inventory export failed.');
const rows=JSON.parse(reply.stdout.slice(reply.stdout.indexOf('{'))).rows;
const objects=[];let sdk;
for(const row of rows){
 if(!process.env.ROOM_POINT_STORAGE_BACKUP_KEY)throw Error('Private Storage objects require an operator-provided protected Storage backup key.');
 sdk ||= createClient(`https://${project}.supabase.co`,process.env.ROOM_POINT_STORAGE_BACKUP_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(60000)})}});
 const result=await sdk.storage.from(row.bucket_id).download(row.name);if(result.error)throw Error('A private Storage object could not be exported.');
 const filename='object-'+String(objects.length+1).padStart(8,'0')+'.age';await encryptedFile(filename,result.data.stream());objects.push({bucket:row.bucket_id,path:row.name,file:filename});
}
const {Readable}=await import('node:stream');await encryptedFile('storage-inventory.json.age',Readable.from([Buffer.from(JSON.stringify(objects))]));
writeFileSync(join(output,'manifest.json'),JSON.stringify({environment,project,created_at:new Date().toISOString(),format:'age-v1',tool_version:'1.4.0',files,storage_objects:objects.length,elapsed_ms:Date.now()-started,plaintext_written:false},null,2)+'\n',{mode:0o600});
console.log(JSON.stringify({environment,project,encrypted_files:files.length,storage_objects:objects.length,output,plaintext_written:false}));
// Query text contains no data or secrets and is safe to keep with local evidence.
