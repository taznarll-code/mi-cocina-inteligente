import assert from 'node:assert/strict';
import main from '../worker/index.mjs';
import lab from '../worker/google-lab.mjs';

const origin='https://kitchen.example';
let upstreamCalls=0, assetCalls=0;
globalThis.fetch=async()=>{upstreamCalls++;throw new Error('External requests forbidden in this test');};
const assets={fetch:async()=>{assetCalls++;return new Response('asset',{headers:{'Cache-Control':'public, max-age=60'}});}};
const cases=[
 [main,'/api/advertising/status','GET',200],
 [main,'/api/advertising/status','POST',405],
 [main,'/api/market/google-auth-probe','GET',405],
 [main,'/api/market/google-auth-probe','POST',503],
 [main,'/api/market/google-prototype','GET',405],
 [main,'/api/market/google-prototype','POST',503],
 [main,'/api/market/road-matrix','GET',405],
 [main,'/api/market/road-matrix','POST',503],
 [main,'/api/market/discovery','GET',405],
 [main,'/api/market/discovery','POST',403],
 [main,'/api/unknown','GET',404],
 [lab,'/api/market/google-auth-probe','POST',503],
 [lab,'/api/market/google-prototype','POST',503],
 [lab,'/api/unknown','GET',404],
];
const failures=[];
for(const [worker,path,method,status] of cases){
 const response=await worker.fetch(new Request(origin+path,{method}),{ASSETS:assets});
 const label=(worker===main?'main':'lab')+' '+method+' '+path;
 try{
  assert.equal(response.status,status);
  assert.match(response.headers.get('Content-Type')||'',/^application\/json(?:;|$)/i);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
  await response.json();
 }catch(e){failures.push(label+': '+e.message);}
}
const staticResponse=await main.fetch(new Request(origin+'/'),{ASSETS:assets});
assert.equal(await staticResponse.text(),'asset');
assert.equal(staticResponse.headers.get('Cache-Control'),'public, max-age=60');
assert.equal(assetCalls,1);
assert.equal(upstreamCalls,0);
assert.deepEqual(failures,[]);
console.log('PASS: '+cases.length+' API response contracts, static asset pass-through, no external calls');
