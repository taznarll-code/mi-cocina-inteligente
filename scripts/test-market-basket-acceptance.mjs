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
