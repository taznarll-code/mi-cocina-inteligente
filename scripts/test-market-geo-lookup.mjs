import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const a=html.indexOf('async function marketGeoLookup('),b=html.indexOf('async function marketGeoRefresh()',a);
assert.ok(a>=0&&b>a);
const ctx=vm.createContext({AbortController,URLSearchParams,setTimeout,clearTimeout});
vm.runInContext(html.slice(a,b),ctx);
const signal=new AbortController().signal;
const ok=data=>({ok:true,json:async()=>data});
const run=async responses=>{
 let calls=[];
 const result=await ctx.marketGeoLookup(39.57,2.65,20,signal,async(url,init)=>{
  calls.push(url);assert.equal(init.credentials,'omit');assert.equal(init.referrerPolicy,'no-referrer');assert.match(init.body.get('data'),/around:20100,39.57,2.65/);
  const x=responses.shift();if(x instanceof Error)throw x;return x;
 });
 return {result,calls};
};
const complete={elements:[{id:1}]};
let r=await run([ok(complete)]);assert.equal(r.calls.length,1);
r=await run([{ok:false},ok(complete)]);assert.equal(r.calls.length,2);assert.notEqual(r.calls[0],r.calls[1]);assert.equal(r.result,complete);
r=await run([new Error('network'),ok({elements:[]})]);assert.equal(r.result.elements.length,0);
r=await run([ok({remark:'timeout',elements:[{id:2}]}),ok(complete)]);assert.equal(r.result,complete);
r=await run([ok({remark:'timeout',elements:[{id:2}]}),{ok:false}]);assert.equal(r.result.remark,'timeout');
await assert.rejects(run([{ok:false},{ok:false}]),/unavailable/);
const aborted=new AbortController();aborted.abort();
await assert.rejects(ctx.marketGeoLookup(39.57,2.65,20,aborted.signal,()=>assert.fail('network after cancellation')),/Cancelled/);
assert.ok(html.includes("marketGeoReady?'No se encontraron supermercados en el radio de búsqueda.':'Sin resultados confirmados todavía.'"));
console.log('PASS: primary, fallback, partial results, confirmed empty, total failure and cancellation (mock providers)');
