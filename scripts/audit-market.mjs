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
console.log(JSON.stringify({today,stores,records:seen.size,errors,warnings},null,2));
if(errors.length)process.exitCode=1;
