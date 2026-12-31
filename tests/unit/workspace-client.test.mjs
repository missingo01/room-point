import assert from 'node:assert/strict';
import test from 'node:test';
import { readThread, readOwnerListing } from '../../src/shared/contracts/private-workspace.ts';
const id='e1810000-0000-4000-8000-000000000001',other='e1810000-0000-4000-8000-000000000002',time='2026-12-31T10:00:00Z';
const thread={id,listing_id:other,message:'Synthetic question',state:'open',version:1,created_at:time,closed_at:null,enquiry_replies:null};
test('zero-or-one PostgREST reply relation is normalized without losing original or redacted history',()=>{
 assert.deepEqual(readThread(thread).enquiry_replies,[]);
 const reply={id:other,message:'Synthetic response',created_at:time};assert.deepEqual(readThread({...thread,enquiry_replies:reply}).enquiry_replies,[reply]);
 assert.deepEqual(readThread({...thread,state:'closed',message:null,closed_at:time,enquiry_replies:[{...reply,message:null}]}).enquiry_replies[0].message,null);
 assert.throws(()=>readThread({...thread,enquiry_replies:[reply,reply]}));assert.throws(()=>readThread({...thread,version:0}));
});
test('owner projection reconstructs only declared fields and rejects malformed identity/version data',()=>{
 const row={id,slug:'synthetic-listing',title:'Synthetic title',kind:'residential',category:'pg',status:'draft',version:1,published_revision_id:null,created_at:time,updated_at:time,owner_email:'PRIVATE',storage_path:'PRIVATE'};
 const safe=readOwnerListing(row);assert.equal(JSON.stringify(safe).includes('PRIVATE'),false);assert.throws(()=>readOwnerListing({...row,id:'forged'}));assert.throws(()=>readOwnerListing({...row,version:-1}));
 const legacy=readOwnerListing({...row,revisions:[{id:other,listing_id:id,payload:{legacy:'PRIVATE'},schema_version:0,status:'pending_review',version:1,revision_number:1,review_reason:null,created_at:time,submitted_at:null}]});
 assert.equal(legacy.revisions[0].payload,null);assert.equal(legacy.revisions[0].schema_version,0);
});
