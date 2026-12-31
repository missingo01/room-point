import assert from 'node:assert/strict';
import test from 'node:test';
import { requestMetric } from '../../supabase/functions/_shared/observability.ts';
import { privateRateBucket } from '../../supabase/functions/_shared/request-policy.ts';
test('resource and query fan-out cannot bypass the actor request bucket',()=>{
 const actor='e1840000-0000-4000-8000-000000000001';
 assert.equal(privateRateBucket(actor,'/api/v1/owner/listings/first','GET'),privateRateBucket(actor,'/api/v1/owner/listings/second?private=secret','GET'));
 assert.notEqual(privateRateBucket(actor,'/v1/owner/listings','GET'),privateRateBucket('another-actor','/v1/owner/listings','GET'));
 assert.equal(privateRateBucket(actor,'/v1/owner/listings/private-slug','GET').includes('private-slug'),false);
 assert.equal(privateRateBucket(actor,'/v1/owner/listings','DELETE').endsWith(':OTHER'),true);
});
test('request metrics allow only bounded operational facts, never path IDs, tokens or content',()=>{
 const event=requestMetric({method:'POST PRIVATE',pathname:'/api/v1/listings/PRIVATE_TOKEN/reports?message=PRIVATE_BODY',status:503,elapsedMs:Infinity,requestId:'PRIVATE_HEADER'});
 assert.equal(JSON.stringify(event).includes('PRIVATE'),false);assert.equal(event.request_id,null);assert.equal(event.route_group,'listings');assert.equal(event.method,'OTHER');assert.equal(event.elapsed_ms,300000);assert.equal(event.server_failure,true);
});
test('auth failures and valid correlation are measurable without actor identity',()=>{
 const id=crypto.randomUUID(),event=requestMetric({method:'GET',pathname:'/v1/me/enquiries',status:401,elapsedMs:1.8,requestId:id});
 assert.equal(event.request_id,id);assert.equal(event.auth_failure,true);assert.equal(event.elapsed_ms,2);assert.equal('actor_id' in event,false);
});
