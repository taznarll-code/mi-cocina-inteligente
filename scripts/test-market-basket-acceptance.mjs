import assert from 'node:assert/strict';
import {optimizeBranchBasket as optimize} from './market-branch-optimizer.mjs';
// Synthetic fixtures only, never commercial data.
const row=(id,d,prices)=>({branch:{id},distance:d,lines:prices.map((p,i)=>({name:String(i),offer:p===null?null:{cents:p}}))});
const cases=[
 {name:'complete single store',rows:[row('a',2,[199,301,250])],count:3,cost:.25,total:850},
 {name:'complementary partial stores',rows:[row('a',2,[199,null]),row('b',3,[null,301])],count:2,cost:.25,total:750},
 {name:'uncovered ingredient',rows:[row('a',2,[199,null]),row('b',3,[301,null])],count:2,cost:.25,total:null},
 {name:'travel cancels savings',rows:[row('a',1,[200,300]),row('b',20,[null,100])],count:2,cost:.25,total:550},
 {name:'free travel',rows:[row('a',1,[200,300]),row('b',20,[null,100])],count:2,cost:0,total:300},
 {name:'minimum savings threshold',rows:[row('a',1,[200,300]),row('b',1,[null,100])],count:2,cost:.25,options:{minSavings:2},total:550}
];
for(const c of cases){const result=optimize(c.rows,c.count,c.cost,{maxStores:5,...c.options});assert.equal(result.best?.total??null,c.total,c.name);if(result.best){assert.equal(result.best.lines.length,c.count);assert.equal(result.best.total,result.best.subtotal+result.best.travel);assert.ok(result.best.lines.every(x=>x.offer.cents>0));}console.log('PASS: '+c.name);}

assert.equal(optimize(null,2,.25),null);
assert.equal(optimize([null,{branch:{id:'bad'},distance:0,lines:[null,null]}],2,.25).best,null);
assert.equal(optimize([row('a',1,[Number.MAX_SAFE_INTEGER,100])],2,.25).best,null);
assert.equal(optimize([row('a',1e100,[100])],1,.25).best,null);
assert.equal(optimize([row('a',1,[100])],1,.25,{requireRoad:true,route:()=>({})}).best,null);
const tied=[row('b',2,[100]),row('a',1,[100])];
assert.equal(optimize(tied,1,0).best.stores[0].id,'a');
assert.equal(optimize(tied.slice().reverse(),1,0).best.stores[0].id,'a');
assert.equal(optimize([row('a',1,[100,null]),row('b',1,[null,100])],2,0,{maxStores:0}).best,null);
console.log('PASS: malformed inputs, overflow, invalid routes, deterministic ties and store limit');

// Fifteen higher-ranked partial stores must not exclude the sole supplier of item 3.
const crowded=Array.from({length:15},(_,i)=>row('common-'+i,1,[100+i,100,null]));
const rare=row('rare',2,[null,null,200]);
let result=optimize([...crowded,rare],3,0,{maxStores:2});
assert.equal(result.best.total,400);assert.equal(result.best.stores.length,2);assert.ok(result.best.stores.some(s=>s.id==='rare'));assert.equal(result.limited,true);
assert.equal(optimize([...crowded,rare].reverse(),3,0,{maxStores:2}).best.total,400);
assert.equal(optimize([...crowded,rare],3,0,{maxStores:1}).best,null);
console.log('PASS: rare supplier preservation beyond fifteen candidates');
