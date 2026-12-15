import assert from 'node:assert/strict';
import {reserveRoadQuota,RoadQuota} from '../worker/road-quota.mjs';
const now=1800000000000,user='12345678-1234-1234-1234-123456789abc';
assert.equal(reserveRoadQuota([],now,user).allowed,true);
assert.equal(reserveRoadQuota(Array.from({length:400},(_,i)=>({at:now-120000-i,user:'other'})),now,user).allowed,false);
assert.equal(reserveRoadQuota(Array.from({length:30},()=>({at:now-1000,user:'other'})),now,user).allowed,false);
assert.equal(reserveRoadQuota(Array.from({length:4},()=>({at:now-1000,user})),now,user).allowed,false);
assert.equal(reserveRoadQuota([{at:now-86400000,user}],now,user).entries.length,1);
let entries=[];const quota=new RoadQuota({storage:{transaction:async fn=>fn({get:async()=>entries,put:async(k,v)=>{entries=v}})}});
for(let i=0;i<5;i++){const r=await quota.fetch(new Request('https://quota.internal/',{method:'POST',body:JSON.stringify({user})}));assert.equal(r.status,i<4?204:429);}
assert.equal(entries.length,4);
console.log('PASS: rolling daily quota, global and per-user minute caps, reservation persistence (mock storage)');
