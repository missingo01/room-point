import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createPreviewState,previewReducer} from '../../src/features/admin-preview/preview-state.ts';

test('preview operations remain isolated, temporary and cannot target backend UUIDs',()=>{
 const first=createPreviewState(),other=createPreviewState(),before=structuredClone(first);
 for(const owner of first.owners)Object.freeze(owner);for(const listing of first.listings)Object.freeze(listing);Object.freeze(first.owners);Object.freeze(first.listings);Object.freeze(first);
 const updated=previewReducer(first,{type:'owner-status',id:first.owners[0].id,status:'suspended'});
 assert.equal(updated.owners[0].status,'suspended');assert.deepEqual(first,before);assert.deepEqual(other,before);
 assert.equal(previewReducer(first,{type:'owner-status',id:'11111111-1111-4111-8111-111111111111',status:'suspended'}),first);
 const decided=previewReducer(first,{type:'listing-decision',id:first.listings[0].id,status:'approved'});
 assert.equal(previewReducer(decided,{type:'listing-decision',id:first.listings[0].id,status:'rejected'}),decided);
 const reset=previewReducer(updated,{type:'reset'});assert.equal(reset.owners[0].status,'active');assert.equal(reset.maintenance,false);
});

test('public preview dependency boundary has no backend, session, network or persistence capability',()=>{
 const root='src/features/admin-preview';
 for(const name of readdirSync(root).filter(v=>/\.tsx?$/.test(v))){
  const source=readFileSync(join(root,name),'utf8');
  const imports=[...source.matchAll(/(?:from\s*|import\s*)["']([^"']+)["']/g)].map(v=>v[1]);
  assert.ok(imports.every(v=>['react','next/link'].includes(v)||/^\.\/admin-preview\.module\.css$|^\.\/preview-state$/.test(v)),name+' imports authority outside the preview');
  assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|createClient)\b/);
 }
});
