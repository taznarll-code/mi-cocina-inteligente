import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export function mergeMarketMemory(previous,current,now=new Date().toISOString()){
 if(previous.schema!==1||!Array.isArray(previous.observations)||!Array.isArray(current.observations))throw Error('Invalid observation archive');
 const records=new Map();
 for(const x of [...previous.observations,...current.observations]){
  if(!Number.isSafeInteger(x.id)||x.id<=0||x.territory?.country!=='ES'||x.status!=='external_observation_review'||x.territory.currentPriceConfirmed!==false)throw Error('Invalid historical observation');
  records.set(x.id,x);
 }
 return {schema:1,attribution:current.attribution||previous.attribution,updatedAt:now,note:'Historical external observations only. Not current or verified local prices.',observations:[...records.values()].sort((a,b)=>a.id-b.id)};
}
export function marketHistoricalChanges(observations){
 const groups=new Map();
 for(const x of observations){
  if(!/^\d{8,14}$/.test(x.productCode||'')||!Number.isSafeInteger(x.territory?.locationId)||x.territory.locationId<=0||!x.store||!x.postal||!['kg','l','unidad'].includes(x.basis)||!Number.isFinite(x.amount)||x.amount<=0||!Number.isFinite(x.price)||x.price<=0||!/^\d{4}-\d{2}-\d{2}$/.test(x.purchasedOn||''))continue;
  const key=JSON.stringify([x.productCode,x.territory.locationId,x.store,x.postal,x.basis,x.amount]);
  if(!groups.has(key))groups.set(key,new Map());
  const days=groups.get(key);if(!days.has(x.purchasedOn))days.set(x.purchasedOn,[]);
  days.get(x.purchasedOn).push(x);
 }
 const changes=[];
 for(const days of groups.values()){
  const dates=[...days.keys()].sort().filter(d=>new Set(days.get(d).map(x=>x.price)).size===1);
  if(dates.length<2)continue;
  const previous=days.get(dates.at(-2))[0],latest=days.get(dates.at(-1))[0],delta=latest.price-previous.price;
  changes.push({productCode:latest.productCode,name:latest.name,store:latest.store,territory:latest.territory,basis:latest.basis,amount:latest.amount,previousDate:previous.purchasedOn,latestDate:latest.purchasedOn,previousPrice:previous.price,latestPrice:latest.price,change:Number(delta.toFixed(4)),percent:Number((delta/previous.price*100).toFixed(2)),direction:delta<0?'down':delta>0?'up':'unchanged',status:'historical_observation_not_live',sourceIds:[previous.id,latest.id]});
 }
 return changes.sort((a,b)=>Math.abs(b.percent)-Math.abs(a.percent));
}
// A decrease is an historical lead, not a confirmed offer or recommendation to buy.
export function historicalSavingsLeads(changes,{today=new Date().toISOString().slice(0,10),maxAgeDays=14,minPercent=10,minSaving=.25}={}){
 const ageLimit=Math.max(0,Math.min(90,maxAgeDays));
 return changes.filter(x=>{
  const age=(Date.parse(today)-Date.parse(x.latestDate))/86400000;
  return x.status==='historical_observation_not_live'&&x.direction==='down'&&Number.isFinite(age)&&age>=0&&age<=ageLimit&&Number.isFinite(x.percent)&&x.percent<=-minPercent&&Number.isFinite(x.change)&&x.change<=-minSaving;
 }).map(x=>({...x,potentialSavingPerPack:Number((-x.change).toFixed(4)),status:'historical_lead_requires_current_price_confirmation'})).sort((a,b)=>b.potentialSavingPerPack-a.potentialSavingPerPack);
}
// Robust historical baseline: distinct, unambiguous days, identical product and branch.
export function historicalPriceBaselines(observations,{today=new Date().toISOString().slice(0,10),windowDays=90,minDays=3}={}){
 const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!validDate(today)||!Number.isInteger(windowDays)||windowDays<1||windowDays>365||!Number.isInteger(minDays)||minDays<3)return [];
 const groups=new Map();
 for(const x of observations){
  if(x.status!=='external_observation_review'||x.territory?.country!=='ES'||x.territory.currentPriceConfirmed!==false||!/^\d{8,14}$/.test(x.productCode||'')||!Number.isSafeInteger(x.territory.locationId)||x.territory.locationId<=0||!x.store||!x.postal||!['kg','l','unidad'].includes(x.basis)||!Number.isFinite(x.amount)||x.amount<=0||!Number.isFinite(x.price)||x.price<=0||!validDate(x.purchasedOn))continue;
  const age=(Date.parse(today)-Date.parse(x.purchasedOn))/86400000;if(age<0||age>windowDays)continue;
  const key=JSON.stringify([x.productCode,x.territory.locationId,x.store,x.postal,x.basis,x.amount]);
  if(!groups.has(key))groups.set(key,new Map());const days=groups.get(key);
  if(!days.has(x.purchasedOn))days.set(x.purchasedOn,[]);days.get(x.purchasedOn).push(x);
 }
 const out=[];
 for(const days of groups.values()){
  const dates=[...days.keys()].sort();const latestDate=dates.at(-1);
  if(new Set(days.get(latestDate).map(x=>x.price)).size!==1)continue;
  const prior=dates.slice(0,-1).filter(d=>new Set(days.get(d).map(x=>x.price)).size===1);
  if(prior.length<minDays)continue;
  const latest=days.get(latestDate)[0],prices=prior.map(d=>days.get(d)[0].price).sort((a,b)=>a-b),mid=Math.floor(prices.length/2),median=prices.length%2?prices[mid]:(prices[mid-1]+prices[mid])/2;
  out.push({productCode:latest.productCode,name:latest.name,store:latest.store,territory:latest.territory,basis:latest.basis,amount:latest.amount,latestDate,latestPrice:latest.price,priorDays:prior.length,medianPrice:median,minPrice:prices[0],maxPrice:prices.at(-1),percentVsMedian:Number(((latest.price/median-1)*100).toFixed(2)),status:'historical_baseline_not_live'});
 }
 return out.sort((a,b)=>a.percentVsMedian-b.percentVsMedian);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [prior,input,out]=process.argv.slice(2);
 if(!prior||!input||!out)throw Error('Expected previous archive, audit input, output');
 const previous=fs.existsSync(prior)?JSON.parse(fs.readFileSync(prior,'utf8')):{schema:1,observations:[]};
 const current=JSON.parse(fs.readFileSync(input,'utf8'));
 const merged=mergeMarketMemory(previous,current);
 fs.writeFileSync(out+'.tmp',JSON.stringify(merged,null,2));
 fs.renameSync(out+'.tmp',out);
 const changes=marketHistoricalChanges(merged.observations);
 const report=out.replace(/\.json$/,'')+'-changes.json';
 fs.writeFileSync(report,JSON.stringify({schema:1,attribution:merged.attribution,note:'Historical comparisons only; not verified current offers.',changes,leads:historicalSavingsLeads(changes),baselines:historicalPriceBaselines(merged.observations)},null,2));
 console.log(JSON.stringify({previous:previous.observations.length,incoming:current.observations.length,total:merged.observations.length}));
}
