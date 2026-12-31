import assert from 'node:assert/strict';
import test from 'node:test';
import { createApiTransport, BackendApiError, shouldClearPrivateData } from '../../src/lib/backend/transport.ts';
import { browserPublicKey } from '../../src/lib/backend/public-key.ts';
const base = { baseUrl: 'https://backend.example.test/functions/v1/api', publishableKey: 'public-test', accessToken: async () => 'private-test-token' };
const good = data => Response.json({data,meta:{version:'v1'}});
test('definitive denials clear private records while recoverable failures preserve draft context',()=>{
 for(const status of [401,403,404,410])assert.equal(shouldClearPrivateData(new BackendApiError(status,{code:'FORBIDDEN',message:''})),true);
 for(const status of [409,429,500,503])assert.equal(shouldClearPrivateData(new BackendApiError(status,{code:'BACKEND_UNAVAILABLE',message:''})),false);
 assert.equal(shouldClearPrivateData(new TypeError('Network unavailable')),false);
});
test('legacy anon keys are confined to disposable loopback clients and never allow service credentials',()=>{
  const token=role=>'eyJ0eXAiOiJKV1QifQ.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.test';
  assert.equal(browserPublicKey(token('anon'),'http://127.0.0.1:54321'),true);
  assert.equal(browserPublicKey(token('anon'),'https://ggoqxphkqmivoikxolgt.supabase.co'),false);
  assert.equal(browserPublicKey(token('service_role'),'http://localhost:54321'),false);
  assert.equal(browserPublicKey('sb_secret_private','http://localhost:54321'),false);
});
test('private transport uses absolute API, verified token, correlation and no persistent caches',async()=>{
  const call=createApiTransport({...base,fetcher:async(url,init)=>{
    assert.equal(url,base.baseUrl+'/v1/me'); assert.equal(init.headers.get('authorization'),'Bearer private-test-token');
    assert.equal(init.headers.get('apikey'),'public-test'); assert.match(init.headers.get('x-request-id'),/^[0-9a-f-]{36}$/);
    assert.equal(init.cache,'no-store'); assert.equal(init.credentials,'omit'); assert.equal(init.redirect,'error');
    return good({id:'server'});
  }});
  assert.equal((await call('/v1/me',{headers:{Authorization:'Bearer forged'}})).data.id,'server');
});
test('only safe reads retry; a failed mutation is never synthesized or retried',async()=>{
  let calls=0; const call=createApiTransport({...base,fetcher:async()=>{calls++;return Response.json({error:{code:'OUTAGE',message:'PRIVATE SQL'}},{status:503});}});
  await assert.rejects(call('/v1/owner/listings',{method:'POST',body:'{}'}),e=>e instanceof BackendApiError&&!e.message.includes('PRIVATE')); assert.equal(calls,1);
  calls=0; await assert.rejects(call('/v1/me')); assert.equal(calls,2);
});
test('401 invalidates visible session; rate limits preserve retry information without provider text',async()=>{
  let cleared=false; const call=createApiTransport({...base,onUnauthorized:()=>{cleared=true;},fetcher:async()=>Response.json({error:{code:'SESSION_EXPIRED',message:'PRIVATE'}},{status:401})});
  await assert.rejects(call('/v1/me'),{code:'SESSION_EXPIRED'}); assert.equal(cleared,true);
  const limited=createApiTransport({...base,fetcher:async()=>Response.json({error:{code:'RATE_LIMITED',message:'PRIVATE'}},{status:429,headers:{'retry-after':'30'}})});
  await assert.rejects(limited('/v1/me'),e=>e.retryAfterSeconds===30&&!e.message.includes('PRIVATE'));
});
test('malformed and invalid projections fail closed; abort signals and unsafe paths are honored',async()=>{
  const invalid=createApiTransport({...base,fetcher:async()=>good({id:99})});
  await assert.rejects(invalid('/v1/me',{},v=>{if(typeof v.id!=='string')throw Error();return v;}),{code:'INVALID_RESPONSE'});
  for(const path of ['https://evil.test/v1/me','//evil.test/v1/me','/v1/../secret','/v1/%2e%2e/secret','/v1/owner\\secret'])await assert.rejects(invalid(path));
  const controller=new AbortController();controller.abort();await assert.rejects(invalid('/v1/me',{signal:controller.signal}),{name:'AbortError'});
});
