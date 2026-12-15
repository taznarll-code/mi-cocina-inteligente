import assert from 'node:assert/strict';
import {createGoogleHandler} from '../worker/google-handler.mjs';
import worker from '../worker/index.mjs';
const url='https://kitchen.example/api/market/google-prototype',id='00000000-0000-4000-8000-000000000001',token='test-token-01234567890123456789';
const env={GOOGLE_PLACES_ENABLED:'true',GOOGLE_PLACES_MODE:'demo',GOOGLE_PLACES_DEMO_KEY:'test-only',GOOGLE_MAPS_API_KEY:'billable-test-only',GOOGLE_TESTER_ID:id};
const p={lat:39.57,lon:2.65,radius:5,consent:true};
const req=(body=p,headers={},method='POST')=>new Request(url,{method,headers:{Origin:'https://kitchen.example','Content-Type':'application/json',Authorization:'Bearer '+token,...headers},body:method==='POST'?JSON.stringify(body):undefined});
let auth=0,quota=0,calls=0;
const deps={authorize:async(t)=>{auth++;assert.equal(t,token);return {id}},reserve:async()=>{quota++;return true},lookup:async(lat,lon,radius,opts)=>{calls++;assert.equal(opts.apiKey,'test-only');assert.equal(radius,5);return {status:'ok',places:[],complete:false,source:'Google Maps'}}};
const handle=createGoogleHandler(deps);
assert.equal((await handle(req(),{})).status,503);
assert.equal((await handle(req(),{...env,GOOGLE_TESTER_ID:undefined})).status,503);
assert.equal((await handle(req(p,{},'GET'),env)).status,405);
assert.equal((await handle(req(p,{Origin:'https://other.example'}),env)).status,403);
assert.equal((await handle(req(p,{'Content-Type':'text/plain'}),env)).status,415);
assert.equal((await handle(req(p,{Authorization:''}),env)).status,401);
assert.equal((await handle(req({...p,consent:false}),env)).status,400);
assert.equal((await handle(req({...p,lat:91}),env)).status,400);
assert.equal((await handle(req({...p,radius:100}),env)).status,400);
assert.equal((await handle(req({...p,extra:'x'.repeat(600)}),env)).status,413);
assert.equal(auth,0);assert.equal(quota,0);assert.equal(calls,0);
assert.equal((await createGoogleHandler({...deps,authorize:async()=>({id:'other'})})(req(),env)).status,403);
assert.equal(quota,0);assert.equal(calls,0);
assert.equal((await createGoogleHandler({...deps,reserve:async()=>false})(req(),env)).status,429);
assert.equal(calls,0);
const r=await handle(req(),env);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal((await r.json()).complete,false);assert.equal(calls,1);
assert.equal((await createGoogleHandler({...deps,lookup:async()=>({status:'rate_limited'})})(req(),env)).status,429);
assert.equal((await worker.fetch(req(),{})).status,503);
console.log('PASS: Google endpoint disabled by default, authorization, consent, request bounds, quota ordering and runtime dispatch (mock)');

// A failed auth request must never reserve quota or reach the paid provider.
const before=[quota,calls];
assert.equal((await createGoogleHandler({...deps,authorize:async()=>({diagnostic:'transport'})})(req(),env)).status,503);
assert.deepEqual([quota,calls],before);
const savedFetch=globalThis.fetch;
try{
 globalThis.fetch=async(url,opts)=>{assert.equal(url,'https://evxuploifsajbobvqfry.supabase.co/auth/v1/user');assert.equal(opts.redirect,'manual');return Response.json({id,is_anonymous:false});};
 const direct=createGoogleHandler({reserve:async()=>true,lookup:deps.lookup});
 assert.equal((await direct(req(),{...env,ROAD_AUTH_PUBLISHABLE_KEY:'test-only'})).status,200);
}finally{globalThis.fetch=savedFetch;}

const beforeBlocked=[auth,quota,calls];
for(const config of [{GOOGLE_PLACES_MODE:undefined},{GOOGLE_PLACES_MODE:'commercial'},{GOOGLE_PLACES_DEMO_KEY:undefined},{GOOGLE_PLACES_DEMO_KEY:'billable-test-only'},{GOOGLE_PLACES_ENABLED:'false'}])assert.equal((await handle(req(),{...env,...config})).status,503);
assert.deepEqual([auth,quota,calls],beforeBlocked);
console.log('PASS: no fallback to commercial key, no provider calls when demo configuration missing');
