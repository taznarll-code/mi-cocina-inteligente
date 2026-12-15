import assert from 'node:assert/strict';
import {createGoogleAuthProbe,authorizeLabUser} from '../worker/google-auth-probe.mjs';
import lab from '../worker/google-lab.mjs';
const url='https://kitchen.example/api/market/google-auth-probe',id='00000000-0000-4000-8000-000000000001',token='test-token-01234567890123456789';
const env={GOOGLE_TESTER_ID:id,ROAD_AUTH_PUBLISHABLE_KEY:'test-only',GOOGLE_PLACES_ENABLED:'false'};
const req=(headers={},method='POST',body=undefined)=>new Request(url,{method,headers:{Origin:new URL(url).origin,Authorization:'Bearer '+token,...headers},body});
let calls=0;
const probe=createGoogleAuthProbe({authorize:async(t)=>{calls++;assert.equal(t,token);return {id}}});
assert.equal((await probe(req({},'GET'),env)).status,405);
assert.equal((await probe(req(),{})).status,503);
assert.equal((await probe(req({Origin:'https://other.example'}),env)).status,403);
assert.equal((await probe(req({},'POST','x'),env)).status,400);
assert.equal((await probe(req({Authorization:''}),env)).status,401);
assert.equal(calls,0);
for(const user of [null,{id:'other'}])assert.equal((await createGoogleAuthProbe({authorize:async()=>user})(req(),env)).status,403);
assert.equal((await createGoogleAuthProbe({authorize:async()=>{throw Error('offline')}})(req(),env)).status,503);
const r=await probe(req(),env);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.deepEqual(await r.json(),{status:'authorized'});assert.equal(calls,1);
assert.equal((await lab.fetch(req({Authorization:''}),env)).status,401);
console.log('PASS: isolated identity probe, fail-closed authorization, no Google activation (mock)');

 // Reproduce a POST with an actual, zero-byte stream, not a null body.
const streamReq=(chunks,headers={})=>new Request(url,{method:'POST',headers:{Origin:new URL(url).origin,Authorization:'Bearer '+token,...headers},body:new ReadableStream({start(c){for(const chunk of chunks)c.enqueue(new Uint8Array(chunk));c.close()}}),duplex:'half'});
assert.equal((await probe(streamReq([]),env)).status,200);
assert.equal((await probe(streamReq([[]],{'Content-Length':'0'}),env)).status,200);
assert.equal((await probe(streamReq([[]],{Authorization:''}),env)).status,401);
assert.equal((await probe(streamReq([[120]]),env)).status,400);
assert.equal((await probe(streamReq([[120]],{'Content-Length':'0'}),env)).status,400);
assert.equal((await probe(streamReq([],{ 'Content-Length':'1'}),env)).status,400);
assert.equal((await probe(streamReq(Array.from({length:8},()=>[])),env)).status,400);
console.log('PASS: empty POST stream accepted, nonempty or excessive chunks rejected');

const runAuth=fetcher=>authorizeLabUser(token,env,{fetcher});
assert.deepEqual(await runAuth(async(url,opts)=>{assert.equal(url,'https://evxuploifsajbobvqfry.supabase.co/auth/v1/user');assert.equal(opts.cache,undefined);assert.equal(opts.headers['Cache-Control'],'no-store');return Response.json({id,is_anonymous:false})}),{id});
assert.equal(await runAuth(async()=>new Response(null,{status:401})),null);
assert.deepEqual(await runAuth(async()=>{throw Error('offline')}),{diagnostic:'transport',category:'other'});
assert.deepEqual(await runAuth(async()=>new Response(null,{status:500})),{diagnostic:'upstream'});
assert.equal(await runAuth(async()=>Response.json({id,is_anonymous:true})),null);
assert.equal((await createGoogleAuthProbe({authorize:async()=>({diagnostic:'transport'})})(req(),env)).status,503);
console.log('PASS: portable auth fetch and separate transport failures');

for(const [status,diagnostic] of [[400,'bad_request'],[429,'throttled']])assert.deepEqual(await runAuth(async()=>new Response(null,{status})),{diagnostic});
for(const [diagnostic,code] of [['transport','D06'],['bad_request','D07'],['throttled','D08'],['upstream','D09']]){
 const r=await createGoogleAuthProbe({authorize:async()=>({diagnostic})})(req(),env);
 assert.equal(r.status,503);assert.equal((await r.json()).code,code);
}

// Simulate a runtime API which requires the global receiver.
const originalFetch=globalThis.fetch;
try{
 globalThis.fetch=function(url,options){assert.equal(this,globalThis);return Promise.resolve(Response.json({id,is_anonymous:false}));};
 assert.deepEqual(await authorizeLabUser(token,env),{id});
}finally{globalThis.fetch=originalFetch;}
console.log('PASS: global fetch receiver preserved');

for(const [message,category,code] of [['Illegal invocation','receiver','E01'],['Invalid header value','headers','E02'],['Unexpected redirect','redirect','E03'],['Timeout','timeout','E04'],['DNS resolution failed','network','E05'],['timeoutFactory is not a function','timeout','E04'],['fetch is not a function','runtime','E06'],['unknown','other','E07']]){
 const result=await runAuth(async()=>{throw Error(message)});
 assert.deepEqual(result,{diagnostic:'transport',category});
 const r=await createGoogleAuthProbe({authorize:async()=>result})(req(),env);
 assert.equal(r.status,503);assert.equal((await r.json()).code,code);
}

for(const status of [301,302,303,307,308]){
 let requests=0;
 const result=await runAuth(async(url,opts)=>{requests++;assert.equal(opts.redirect,'manual');return new Response(null,{status,headers:{Location:'https://other.example/auth'}})});
 assert.deepEqual(result,{diagnostic:'transport',category:'redirect'});assert.equal(requests,1);
}
console.log('PASS: redirect responses rejected without forwarding credentials');
