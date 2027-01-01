import {createHash} from 'node:crypto';
import {isAbsolute,resolve,relative,basename} from 'node:path';
import {lstatSync,readFileSync,createReadStream} from 'node:fs';

export const backupProjects={staging:'ggoqxphkqmivoikxolgt',production:'xlixjbcuvlpkdjdysqaw'};
export const backupSchemas=['public','private','auth','storage','supabase_migrations'];
export const digest=value=>createHash('sha256').update(value).digest('hex');
export function backupTarget(environment,recipient,directory,workspace=process.cwd()){
 if(!backupProjects[environment]||!/^age1[a-z0-9]{20,4096}$/.test(recipient||'')||!isAbsolute(directory||''))throw Error('Select an isolated environment, age public recipient and absolute backup directory.');
 const location=resolve(directory),rel=relative(resolve(workspace),location);
 if(rel===''||(!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('Backup ciphertext must remain outside the source workspace.');
 return {project:backupProjects[environment],directory:location};
}
export async function validateBackupManifest(directory,expectedEnvironment){
 if(!backupProjects[expectedEnvironment])throw Error('Choose staging or production explicitly.');
 const folder=lstatSync(directory),index=lstatSync(resolve(directory,'manifest.json'));
 if(!folder.isDirectory()||folder.isSymbolicLink()||!index.isFile()||index.isSymbolicLink()||index.size>4*1024*1024)throw Error('Invalid backup directory or manifest.');
 const manifest=JSON.parse(readFileSync(resolve(directory,'manifest.json'),'utf8'));
 if(manifest.format!=='room-point-age-v2'||manifest.environment!==expectedEnvironment||manifest.project!==backupProjects[expectedEnvironment]||!Array.isArray(manifest.files)||manifest.files.length<5||manifest.files.length>100005)throw Error('Unexpected backup format, source or inventory.');
 let totalBytes=0;const seen=new Set();for(const file of manifest.files){
  if(typeof file.file!=='string'||basename(file.file)!==file.file||!/^(roles\.sql|schema\.sql|data\.sql|verification\.json|storage-inventory\.json|object-[0-9]{8})\.age$/.test(file.file)||seen.has(file.file))throw Error('Unsafe or duplicate backup artifact path.');
  seen.add(file.file);const path=resolve(directory,file.file),stat=lstatSync(path);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==file.encrypted_bytes||!Number.isSafeInteger(file.encrypted_bytes)||file.encrypted_bytes<1||!/^[a-f0-9]{64}$/.test(file.encrypted_sha256))throw Error('Encrypted backup file integrity failed.');
  const hash=createHash('sha256');for await(const chunk of createReadStream(path))hash.update(chunk);
  if(hash.digest('hex')!==file.encrypted_sha256)throw Error('Encrypted backup file integrity failed.');
  totalBytes+=file.encrypted_bytes;if(totalBytes>33554432)throw Error('Backup artifact exceeds the fixed recovery budget.');
 }
 for(const required of ['roles.sql.age','schema.sql.age','data.sql.age','verification.json.age','storage-inventory.json.age'])if(!seen.has(required))throw Error('Incomplete backup artifact.');
 if(!Number.isSafeInteger(manifest.storage_objects)||manifest.storage_objects<0||seen.size!==5+manifest.storage_objects)throw Error('Backup object count mismatch.');
 return manifest;
}

// SQL identifiers come from the provider catalog, never from a browser.
export function tableName(schema,table){
 if(!backupSchemas.includes(schema)||!/^[a-z_][a-z0-9_]*$/.test(table))throw Error('Unsupported backup relation.');
 return '"'+schema+'"."'+table+'"';
}
export const tableCatalogSQL="select schemaname,tablename from pg_tables where schemaname in ('public','private','auth','storage','supabase_migrations') order by schemaname,tablename";
export const sequenceCatalogSQL="select schemaname,sequencename from pg_sequences where schemaname in ('public','private','auth','storage','supabase_migrations') order by schemaname,sequencename";
export function snapshotSQL(tables,sequences=[]){
 if(!tables.length)throw Error('Empty backup table inventory.');
 // Aggregate sorted fixed-size row hashes instead of whole message/profile
 // records. Ciphertext integrity is independently authenticated by age.
 const contents=tables.map(t=>{const name=tableName(t.schemaname,t.tablename);return `select '${t.schemaname}.${t.tablename}' name,count(*) rows,encode(sha256(convert_to(coalesce(string_agg(h,'' order by h),''),'UTF8')),'hex') digest from (select encode(sha256(convert_to(to_jsonb(x)::text,'UTF8')),'hex') h from ${name} x) r`;}).join(' union all ');
 const sequenceValues=sequences.map(s=>`select '${s.schemaname}.${s.sequencename}' name,last_value::text value,is_called from ${tableName(s.schemaname,s.sequencename)}`).join(' union all ');
 return `select jsonb_build_object(
 'tables',(select jsonb_agg(to_jsonb(t) order by name) from (${contents}) t),
 'functions',(select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',p.proname,'arguments',replace(pg_get_function_identity_arguments(p.oid),'public.',''),'source',md5(p.prosrc),'definer',p.prosecdef,'config',p.proconfig,'owner',pg_get_userbyid(p.proowner),'acl',(select jsonb_agg(a::text order by a::text) from unnest(p.proacl) a)) order by n.nspname,p.proname,pg_get_function_identity_arguments(p.oid)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and p.prokind='f'),
 'policies',(select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname) from pg_policies p where schemaname in('public','storage')),
 'security',(select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,'rls',c.relrowsecurity,'forced',c.relforcerowsecurity,'owner',pg_get_userbyid(c.relowner),'acl',(select jsonb_agg(a::text order by a::text) from unnest(coalesce(c.relacl,acldefault('r',c.relowner))) a),'columns',(select jsonb_agg(jsonb_build_object('name',a.attname,'acl',(select jsonb_agg(x::text order by x::text) from unnest(a.attacl) x)) order by a.attnum) from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped)) order by n.nspname,c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','private','auth','storage','supabase_migrations') and c.relkind='r'),
 'sequences',${sequences.length?`(select jsonb_agg(to_jsonb(s) order by name) from (${sequenceValues}) s)`:'\'[]\'::jsonb'},
 'ledger',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations)) evidence`;
}
