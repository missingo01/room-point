import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {backupTarget,validateBackupManifest,digest,tableName} from '../../scripts/operations/backup-format.mjs';
import {acceptedCI,acceptedBackup} from '../../scripts/operations/verify-backup-ci.mjs';
import {operatorAlert} from '../../scripts/operations/notify-operator.mjs';

test('offsite exports refuse ambiguous projects, private recipients and source-tree output',()=>{
 const recipient='age1'+'q'.repeat(58),outside=resolve(tmpdir(),'room-point-backup-test');
 assert.equal(backupTarget('production',recipient,outside).project,'xlixjbcuvlpkdjdysqaw');
 for(const args of [['other',recipient,outside],['production','AGE-SECRET-KEY-PRIVATE',outside],['production',recipient,process.cwd()],['production',recipient,'relative']])assert.throws(()=>backupTarget(...args));
 assert.throws(()=>tableName('vault','decrypted_secrets'));assert.throws(()=>tableName('public','listings;select 1'));
});
test('encrypted archive verification rejects source confusion, traversal, duplicates and corruption',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'room-point-archive-'));
 try{
  const names=['roles.sql.age','schema.sql.age','data.sql.age','verification.json.age','storage-inventory.json.age'];
  const files=names.map(file=>{const bytes=Buffer.from('Synthetic ciphertext fixture '+file);writeFileSync(join(dir,file),bytes);return {file,encrypted_bytes:bytes.length,encrypted_sha256:digest(bytes)};});
  const manifest={format:'room-point-age-v2',environment:'production',project:'xlixjbcuvlpkdjdysqaw',storage_objects:0,files};
  const save=value=>writeFileSync(join(dir,'manifest.json'),JSON.stringify(value));save(manifest);
  assert.equal((await validateBackupManifest(dir,'production')).files.length,5);
  await assert.rejects(validateBackupManifest(dir,'staging'));
  save({...manifest,files:[{...files[0],file:'../roles.sql.age'},...files.slice(1)]});await assert.rejects(validateBackupManifest(dir,'production'));
  save({...manifest,files:[...files,files[0]]});await assert.rejects(validateBackupManifest(dir,'production'));
  save(manifest);writeFileSync(join(dir,'data.sql.age'),'Corrupted fixture');await assert.rejects(validateBackupManifest(dir,'production'));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('backup credentials require every exact-source main CI job and trusted archive lineage',()=>{
 const sha='a'.repeat(40),run={head_sha:sha,head_branch:'main',event:'push',conclusion:'success'},jobs=Array.from({length:15},()=>({conclusion:'success'}));
 assert.equal(acceptedCI(run,jobs,sha),true);
 assert.throws(()=>acceptedCI({...run,head_sha:'b'.repeat(40)},jobs,sha));
 assert.throws(()=>acceptedCI(run,[...jobs.slice(1),{conclusion:'skipped'}],sha));
 assert.throws(()=>acceptedCI(run,jobs.slice(1),sha));
 const archive={...run,event:'workflow_dispatch',path:'.github/workflows/backups.yml',head_repository:{full_name:'missingo01/room-point'}};
 assert.equal(acceptedBackup(archive,'missingo01/room-point'),sha);
 assert.throws(()=>acceptedBackup({...archive,path:'.github/workflows/other.yml'},'missingo01/room-point'));
 assert.throws(()=>acceptedBackup({...archive,head_branch:'untrusted'},'missingo01/room-point'));
 assert.throws(()=>acceptedBackup({...archive,conclusion:'failure'},'missingo01/room-point'));
});

test('operator alerts target only the repository owner and cannot include injected payloads',()=>{
 const notification=operatorAlert({repository:'missingo01/room-point',runId:123,rehearsal:true});
 assert.deepEqual(notification.assignees,['missingo01']);assert.match(notification.body,/Controlled notification rehearsal/);assert.doesNotMatch(notification.body,/sbp_|Bearer |storage\/v1\/object/);
 assert.throws(()=>operatorAlert({repository:'attacker/project',runId:123}));assert.throws(()=>operatorAlert({repository:'missingo01/room-point',runId:'123\nsecret'}));
});
