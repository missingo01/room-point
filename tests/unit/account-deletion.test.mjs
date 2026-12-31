import assert from 'node:assert/strict';
import test from 'node:test';
import { fulfillAccountDeletions } from '../../supabase/functions/_shared/account-deletion.ts';
test('deletion worker distinguishes initial revocation from due hard deletion and uses exact leases',async()=>{
 const calls=[],tasks=[{id:'a',user_id:'u1',lease_id:'l1',purge_due:false},{id:'b',user_id:'u2',lease_id:'l2',purge_due:true}];
 const client={rpc:async(name,p)=>{calls.push([name,p]);return {data:p.p_action==='claim'?tasks:{status:'recorded'},error:null};},auth:{admin:{updateUserById:async(id,p)=>{calls.push(['ban',id,p]);return {error:null};},getUserById:async()=>({data:{user:{id:'u2'}},error:null}),deleteUser:async id=>{calls.push(['purge',id]);return {error:null};}}}};
 assert.deepEqual(await fulfillAccountDeletions(client),{revoked:1,purged:1,retry:0});assert.ok(calls.some(c=>c[0]==='ban'&&c[1]==='u1'));assert.ok(calls.some(c=>c[0]==='purge'&&c[1]==='u2'));
 assert.ok(calls.some(c=>c[0]==='account_deletion_jobs'&&c[1].p_action==='purged'&&c[1].p_lease==='l2'));
});
test('provider outage leaves leased work retryable and never records a false completion',async()=>{
 const calls=[],client={rpc:async(n,p)=>{calls.push(p.p_action);return {data:[{id:'a',user_id:'u',lease_id:'l',purge_due:true}],error:null};},auth:{admin:{getUserById:async()=>({data:{user:{id:'u'}},error:null}),deleteUser:async()=>({error:{status:503}})}}};
 assert.deepEqual(await fulfillAccountDeletions(client),{revoked:0,purged:0,retry:1});assert.deepEqual(calls,['claim']);
});
