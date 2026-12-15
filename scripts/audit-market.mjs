import vm from 'node:vm';
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(new URL('../data/supermarket-prices.json',import.meta.url),'utf8'));
const today=new Date().toISOString().slice(0,10);
const errors=[],warnings=[],seen=new Set(),stores={};
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
for(const group of ['offers','historicalOffers','productOffers','historicalProductOffers']){
 if(group==='historicalProductOffers'&&data[group]===undefined)continue;
 if(!Array.isArray(data[group])){errors.push('Missing '+group);continue;}
 for(const [i,row] of data[group].entries()){
 const x=group==='offers'?{name:row[0],store:row[1],description:row[2],price:row[3],amount:row[4],valid:row[5],source:row[6],checked:row[7],basis:'kg'}:group==='historicalOffers'?{name:row.ingredient,store:row.store,description:row.name,price:row.price,amount:row.kg,source:row.source,checked:row.retrieved,basis:'kg'}:group==='historicalProductOffers'?{...row,checked:row.retrieved}:row;
 const id=group+'['+i+']';
 if(!x.name||!x.store||!x.description||!Number.isFinite(x.price)||x.price<=0||!Number.isFinite(x.amount)||x.amount<=0||!['kg','l','unidad'].includes(x.basis))errors.push(id+' invalid fields');
 try{if(new URL(x.source).protocol!=='https:')throw Error();}catch{errors.push(id+' invalid source');}
 if(!date(x.checked)||x.checked>today)errors.push(id+' invalid observation date');
 if(!['historicalOffers','historicalProductOffers'].includes(group)){if(!date(x.valid)||x.valid<x.checked)errors.push(id+' invalid expiry');else if(x.valid<today)warnings.push(id+' expired');}
 const key=JSON.stringify([group,x.store,x.name,x.description,x.amount,x.basis,x.price,x.checked]);
 if(seen.has(key))warnings.push(id+' duplicate observation');seen.add(key);
 stores[x.store]=(stores[x.store]||0)+1;
 }
}
// Use the same built-in recipe catalogue and coverage engine as the browser.
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<=i)throw Error('Missing browser source: '+a);return html.slice(i,j)};
const context=vm.createContext({db:{},norm:n=>String(n||'').trim().toLocaleLowerCase('es'),fetch:async()=>({ok:true,json:async()=>data})});
vm.runInContext(slice('const recipes=[','const recipeCatalogStatus=')+'\n'+slice('function ingredientKey(','function unitFactor(')+'\n'+slice('const supermarketStores=',';')+';',context);
vm.runInContext(slice('function marketValidDate(','\n')+'\n'+slice('function validMarketOffer(','\n')+'\n'+slice('function marketIngredientKey(','function publishedMarketOffer(')+'\n'+slice('function recipePriceCoverage(','function recipePriceCoverageMarkup('),context);
const recipes=vm.runInContext('recipes',context);
const allowed=vm.runInContext('supermarketStores.map(x=>x[0])',context);
const offers=data.offers.filter(context.validMarketOffer);
const typed=data.productOffers.filter(x=>allowed.includes(x.store)&&context.marketValidDate(x.checked)&&context.marketValidDate(x.valid)&&x.checked<=x.valid);
const archive=data.historicalOffers;
const typedArchive=data.historicalProductOffers||[];
const result=context.recipePriceCoverage(recipes,offers,typed,archive,typedArchive,today);
const storeResults=Object.fromEntries(Object.keys(stores).map(store=>[store,context.recipePriceCoverage(recipes,offers.filter(x=>x[1]===store),typed.filter(x=>x.store===store),archive.filter(x=>x.store===store),typedArchive.filter(x=>x.store===store),today)]));
const rows=result.rows.map((r,i)=>({ingredient:r.name,basis:r.basis,recipes:r.count,key:context.marketIngredientKey(r.name)+'|'+r.basis,stores:Object.keys(storeResults).filter(k=>storeResults[k].rows[i].known).sort(),currentStores:Object.keys(storeResults).filter(k=>storeResults[k].rows[i].live).sort()}));
const coverage={counts:{recipes:recipes.length}};
const current=[...offers.filter(x=>x[7]<=today&&x[5]>=today),...typed.filter(x=>x.checked<=today&&x.valid>=today&&(!x.validFrom||(date(x.validFrom)&&x.validFrom<=today)))];

 // Temporal validity is not proof of territorial applicability.
 const scopeByOffer=new Map((data.geographicScope?.byOffer||[]).map(x=>[JSON.stringify(x.key),x.scope]));
 const normalizeScope=v=>String(v||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const territorial={national:0,regionalOrBranch:0,peninsula:0,unknown:0};
 for(const x of current){
   const scope=Array.isArray(x)?scopeByOffer.get(JSON.stringify(x)):normalizeScope(x.region);
   if(['national','nacional','espana'].includes(scope))territorial.national++;
   else if(scope==='peninsula')territorial.peninsula++;
   else if(Array.isArray(x)?['regional','store'].includes(scope):/^(galicia|mallorca|menorca|ibiza|eivissa|formentera|illes balears|baleares|islas baleares)$/.test(scope))territorial.regionalOrBranch++;
   else territorial.unknown++;
 }
const total=rows.length,any=rows.filter(r=>r.stores.length).length,active=rows.filter(r=>r.currentStores.length).length;
const pct=n=>total?Math.round(n/total*10000)/100:0;
const byStore=Object.fromEntries(Object.keys(stores).sort().map(s=>[s,{any:rows.filter(r=>r.stores.includes(s)).length,current:rows.filter(r=>r.currentStores.includes(s)).length}]));
const priorities=rows.filter(r=>!r.currentStores.length).sort((a,b)=>b.recipes-a.recipes).slice(0,20).map(r=>({ingredient:r.ingredient,basis:r.basis,recipes:r.recipes}));
const missing=rows.filter(r=>!r.stores.length).map(r=>({ingredient:r.ingredient,basis:r.basis,recipes:r.recipes}));
const report={today,stores,records:seen.size,currentRecords:current.length,currentTerritorialScope:territorial,currentIngredients:active,coverage:{total,any,current:active,anyPercent:pct(any),currentPercent:pct(active),localAvailabilityVerified:false,completeRecipes:result.complete,liveCompleteRecipes:result.liveComplete},byStore,priorities,missing,errors,warnings};
console.log(JSON.stringify(report,null,2));
if(process.argv.includes('--refresh-coverage')&&!errors.length){
 const updated={...coverage,date:today,scope:'Built-in recipe catalogue and browser coverage engine; includes references of unknown or regional scope, no local verification',counts:{...coverage.counts,ingredients:total,any,current:active,complete:result.complete,liveComplete:result.liveComplete},rows,marketRecords:seen.size,byStore};
 fs.writeFileSync(new URL('../data/recipe-market-coverage.json',import.meta.url),JSON.stringify(updated,null,2)+'\n');
}
if(errors.length)process.exitCode=1;
