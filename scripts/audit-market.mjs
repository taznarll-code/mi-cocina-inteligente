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
const coverage=JSON.parse(fs.readFileSync(new URL('../data/recipe-market-coverage.json',import.meta.url),'utf8'));
const aliases={patatas:'patata',huevos:'huevo',cebollas:'cebolla',zanahorias:'zanahoria',tomates:'tomate',papas:'patata',ajos:'ajo',pimientos:'pimiento',calabacines:'calabacin',berenjenas:'berenjena','garbanzos cocidos':'garbanzo cocido','garbanzos secos':'garbanzo seco','lentejas secas':'lenteja seca',pasta:'pasta seca','aceite de oliva virgen extra':'aceite de oliva',aove:'aceite de oliva'};
const key=n=>{const k=String(n).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');return aliases[k]||k};
const current=[...data.offers.map(x=>({name:x[0],basis:'kg',store:x[1],valid:x[5],checked:x[7]})),...data.productOffers].filter(x=>date(x.valid)&&date(x.checked)&&x.checked<=today&&x.valid>=today&&(!x.validFrom||(date(x.validFrom)&&x.validFrom<=today)));
const all=[...data.offers.map(x=>({name:x[0],basis:'kg',store:x[1]})),...data.historicalOffers.map(x=>({name:x.ingredient,basis:'kg',store:x.store})),...data.productOffers,...(data.historicalProductOffers||[])];
const match=(r,x)=>x.basis===r.basis&&(key(x.name)===key(r.ingredient)||(key(r.ingredient)==='aceite de oliva'&&key(x.name)==='aceite de oliva suave'));
const rows=coverage.rows.map(r=>({...r,stores:[...new Set(all.filter(x=>match(r,x)).map(x=>x.store))].sort(),currentStores:[...new Set(current.filter(x=>match(r,x)).map(x=>x.store))].sort()}));
const total=rows.length,any=rows.filter(r=>r.stores.length).length,active=rows.filter(r=>r.currentStores.length).length;
const pct=n=>total?Math.round(n/total*10000)/100:0;
const byStore=Object.fromEntries(Object.keys(stores).sort().map(s=>[s,{any:rows.filter(r=>r.stores.includes(s)).length,current:rows.filter(r=>r.currentStores.includes(s)).length}]));
const priorities=rows.filter(r=>!r.currentStores.length).sort((a,b)=>b.recipes-a.recipes).slice(0,20).map(r=>({ingredient:r.ingredient,basis:r.basis,recipes:r.recipes}));
const missing=rows.filter(r=>!r.stores.length).map(r=>({ingredient:r.ingredient,basis:r.basis,recipes:r.recipes}));
const report={today,stores,records:seen.size,currentRecords:current.length,currentIngredients:active,coverage:{total,any,current:active,anyPercent:pct(any),currentPercent:pct(active),localAvailabilityVerified:false,completeRecipes:null},byStore,priorities,missing,errors,warnings};
console.log(JSON.stringify(report,null,2));
if(process.argv.includes('--refresh-coverage')&&!errors.length){
 const updated={...coverage,date:today,scope:'Static ingredient targets; conservative name and unit matching; no local verification; complete recipe count not recalculated',counts:{...coverage.counts,ingredients:total,any,current:active,complete:null},rows,marketRecords:seen.size,byStore};
 fs.writeFileSync(new URL('../data/recipe-market-coverage.json',import.meta.url),JSON.stringify(updated,null,2)+'\n');
}
if(errors.length)process.exitCode=1;
