import assert from 'node:assert/strict';
import {forwardGoogleAuthProbe} from '../worker/google-auth-bridge.mjs';
import {createGoogleAuthProbe} from '../worker/google-auth-probe.mjs';
import worker from '../worker/index.mjs';
const url='https://kitchen.example/api/market/google-auth-probe',token='test-token-01234567890123456789',id='00000000-0000-4000-8000-000000000001';
const req=(headers={},method='POST',body=undefined)=>new Request(url,{method,headers:{Origin:new URL(url).origin,Authorization:'Bearer '+token,Cookie:'must-not-forward',...headers},body});
let forwards=0,limits=0;
const probe=createGoogleAuthProbe({authorize:async(t)=>t===token?{id}:null});
const env={GOOGLE_AUTH_PROBE_ENABLED:'true',GOOGLE_AUTH_PROBE_LIMIT:{limit:async()=>{limits++;return {success:true}}},GOOGLE_LAB:{fetch:async(r)=>{forwards++;assert.equal(r.url,'https://google-lab.internal/api/market/google-auth-probe');assert.equal(r.headers.get('Cookie'),null);assert.equal(r.body,null);return probe(r,{GOOGLE_TESTER_ID:id,ROAD_AUTH_PUBLISHABLE_KEY:'test-only',GOOGLE_PLACES_ENABLED:'false'})}}};
assert.equal((await forwardGoogleAuthProbe(req(),{})).status,503);
assert.equal((await forwardGoogleAuthProbe(req({},'GET'),env)).status,405);
assert.equal((await forwardGoogleAuthProbe(req({Origin:'https://other.example'}),env)).status,403);
assert.equal((await forwardGoogleAuthProbe(req({},'POST','x'),env)).status,400);
assert.equal((await forwardGoogleAuthProbe(req({Authorization:''}),env)).status,401);
assert.equal(forwards,0);assert.equal(limits,0);
assert.equal((await forwardGoogleAuthProbe(req(),{...env,GOOGLE_AUTH_PROBE_LIMIT:{limit:async()=>({success:false})}})).status,429);
assert.equal(forwards,0);
const realFetch=globalThis.fetch;
try{
 globalThis.fetch=async()=>Response.json({id,is_anonymous:false});
 const directEnv={...env,GOOGLE_LAB:undefined,GOOGLE_TESTER_ID:id,ROAD_AUTH_PUBLISHABLE_KEY:'test-only'};
 assert.equal((await worker.fetch(req(),directEnv)).status,200);
 assert.equal((await worker.fetch(req(),{...directEnv,GOOGLE_TESTER_ID:'other'})).status,403);
 assert.equal((await worker.fetch(req(),{...directEnv,GOOGLE_TESTER_ID:undefined})).status,503);
 assert.equal((await worker.fetch(req(),{...directEnv,GOOGLE_AUTH_PROBE_LIMIT:{limit:async()=>({success:false})}})).status,429);
}finally{globalThis.fetch=realFetch;}
assert.equal((await forwardGoogleAuthProbe(req(),env)).status,200);
assert.equal((await forwardGoogleAuthProbe(req({Authorization:'Bearer other-token-0123456789012345'}),env)).status,403);
assert.equal((await forwardGoogleAuthProbe(req(),{...env,GOOGLE_LAB:{fetch:async()=>{throw Error('offline')}}})).status,503);
assert.equal((await forwardGoogleAuthProbe(req(),{...env,GOOGLE_LAB:{fetch:async()=>Response.json({status:'unexpected'})}})).status,503);
assert.equal(forwards,2);
console.log('PASS: internal identity bridge, disabled by default, rate limit, strict forwarding and failure handling (mock)');

const expectCode=async(e,code)=>{const response=await forwardGoogleAuthProbe(req(),e);assert.equal(response.status,503);assert.equal((await response.json()).code,code)};
await expectCode({},'D01');
await expectCode({...env,GOOGLE_AUTH_PROBE_LIMIT:{limit:async()=>{throw Error('private')}}},'D02');
await expectCode({...env,GOOGLE_AUTH_PROBE_LIMIT:{limit:async()=>({})}},'D02');
await expectCode({...env,GOOGLE_LAB:{fetch:async()=>{throw Error('private')}}},'D03');
await expectCode({...env,GOOGLE_LAB:{fetch:async()=>new Response('bad response')}},'D04');
await expectCode({...env,GOOGLE_LAB:{fetch:async()=>Response.json({status:'not_configured'},{status:503})}},'D01');
await expectCode({...env,GOOGLE_LAB:{fetch:async()=>Response.json({status:'unavailable'},{status:503})}},'D05');
console.log('PASS: distinct safe diagnostic codes');

 // Reproduce a POST with an actual, zero-byte stream, not a null body.
const streamReq=(chunks,headers={})=>new Request(url,{method:'POST',headers:{Origin:new URL(url).origin,Authorization:'Bearer '+token,...headers},body:new ReadableStream({start(c){for(const chunk of chunks)c.enqueue(new Uint8Array(chunk));c.close()}}),duplex:'half'});
assert.equal((await forwardGoogleAuthProbe(streamReq([]),env)).status,200);
assert.equal((await forwardGoogleAuthProbe(streamReq([[]],{'Content-Length':'0'}),env)).status,200);
assert.equal((await forwardGoogleAuthProbe(streamReq([[]],{Authorization:''}),env)).status,401);
assert.equal((await forwardGoogleAuthProbe(streamReq([[120]]),env)).status,400);
assert.equal((await forwardGoogleAuthProbe(streamReq([[120]],{'Content-Length':'0'}),env)).status,400);
assert.equal((await forwardGoogleAuthProbe(streamReq([],{ 'Content-Length':'1'}),env)).status,400);
assert.equal((await forwardGoogleAuthProbe(streamReq(Array.from({length:8},()=>[])),env)).status,400);
console.log('PASS: empty POST stream accepted, nonempty or excessive chunks rejected');

for(const code of ['D06','D07','D08','D09'])await expectCode({...env,GOOGLE_LAB:{fetch:async()=>Response.json({status:'unavailable',code},{status:503})}},code);
await expectCode({...env,GOOGLE_LAB:{fetch:async()=>Response.json({status:'unavailable',code:'unexpected'},{status:503})}},'D05');

for(const code of ['E01','E02','E03','E04','E05','E06','E07'])await expectCode({...env,GOOGLE_LAB:{fetch:async()=>Response.json({status:'unavailable',code},{status:503})}},code);
