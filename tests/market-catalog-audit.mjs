import {readFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync('data/supermarket-prices.json','utf8'));
const branch=JSON.parse(readFileSync('data/market-branch-prices.json','utf8'));
const today=process.argv[2]||new Date().toISOString().slice(0,10);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
if(!date(today))throw Error('Invalid audit date');
const scope=new Map((catalog.geographicScope?.byOffer||[]).map(x=>[JSON.stringify(x.key),x.scope]));
const rows=[...catalog.offers.map(x=>({store:x[1],checked:x[7],valid:x[5],scope:scope.get(JSON.stringify(x))||'unknown'})),...catalog.productOffers.map(x=>({store:x.store,checked:x.checked,valid:x.valid,from:x.validFrom,scope:/^(national|nacional|españa|espana)$/i.test(String(x.region||'').trim())&&!x.branchId?'national':'unknown'}))];
const result={date:today,total:rows.length,current:0,expired:0,future:0,invalid:0,nationalCurrent:0,unknownCurrent:0,branchObservations:branch.observations.length,stores:{}};
for(const x of rows){
 const status=!date(x.checked)||!date(x.valid)||x.checked>x.valid||(x.from&&(!date(x.from)||x.from>x.valid))?'invalid':x.checked>today||(x.from&&x.from>today)?'future':x.valid<today?'expired':'current';
 result[status]++;
 if(status==='current'&&x.scope==='national')result.nationalCurrent++;
 if(status==='current'&&x.scope==='unknown')result.unknownCurrent++;
 const store=x.store||'unknown';const counts=result.stores[store]??={current:0,expired:0,future:0,invalid:0};counts[status]++;
}
console.log(JSON.stringify(result,null,2));
if(result.invalid)process.exitCode=1;
if(!result.nationalCurrent)console.log('::warning::No current nationally documented references. Do not infer local availability.');
if(!result.branchObservations)console.log('::warning::No branch price observations.');
