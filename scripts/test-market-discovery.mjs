import assert from 'node:assert/strict';
import {marketDiscovery} from '../worker/market-discovery.mjs';
const url='https://kitchen.example/api/market/discovery';
const req=(p,origin='https://kitchen.example')=>new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(p)});
const p={lat:39.57123,lon:2.65123,radius:20,consent:true};
const env={MARKET_GEO_LIMIT:{limit:async()=>({success:true})}};
let calls=0;
const fetcher=async(u,i)=>{calls++;assert.match(i.body.get('data'),/around:20100,39.571,2.651/);assert.equal(i.redirect,'manual');return calls===1?new Response(null,{status:503}):Response.json({elements:[{id:1}]});};
assert.equal((await marketDiscovery(req(p,'https://other.example'),env,{fetcher})).status,403);
assert.equal((await marketDiscovery(req({...p,consent:false}),env,{fetcher})).status,400);
assert.equal((await marketDiscovery(req({...p,radius:200}),env,{fetcher})).status,400);
assert.equal((await marketDiscovery(req(p),{},{fetcher})).status,503);
assert.equal((await marketDiscovery(req(p),{MARKET_GEO_LIMIT:{limit:async()=>({success:false})}},{fetcher})).status,429);
assert.equal(calls,0);
const r=await marketDiscovery(req(p),env,{fetcher});assert.equal(r.status,200);assert.equal((await r.json()).elements.length,1);assert.equal(calls,2);
assert.equal((await marketDiscovery(req(p),env,{fetcher:async()=>new Response(null,{status:503})})).status,503);
console.log('PASS: bounded discovery, consent, rate limiting, alternate server and failure');

let redirects=0;
assert.equal((await marketDiscovery(req(p),env,{fetcher:async(url,opts)=>{redirects++;assert.equal(opts.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://other.example'}})}})).status,503);
assert.equal(redirects,2);

for(const radius of [5,10,20,30,50]){
 const r=await marketDiscovery(req({...p,radius}),env,{fetcher:async(u,i)=>{
  assert.match(i.body.get('data'),new RegExp('around:'+(radius*1000+100)+','));
  assert.match(i.body.get('data'),/ISO3166-1"="ES/);
  return Response.json({elements:[]});
 }});
 assert.equal(r.status,200);
}
console.log('PASS: five bounded rural search radii and Spanish country scope');
