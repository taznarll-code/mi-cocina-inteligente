// Search up to five stores; bounded candidate pool, all single stores evaluated.
export function optimizeBranchBasket(rows,itemCount,kmCost,options={}){
 if(!Array.isArray(rows)||!Number.isSafeInteger(itemCount)||itemCount<1||!Number.isFinite(kmCost)||kmCost<0)return null;
 const requested=Number(options.maxStores??2);
 const maxStores=Number.isFinite(requested)?Math.min(5,Math.max(1,Math.trunc(requested))):2;
 const minSavings=Number.isFinite(options.minSavings)?Math.max(0,Math.round(options.minSavings*100)):0;
 const valid=[...new Map(rows.filter(r=>r?.branch?.id&&Number.isFinite(r.distance)&&r.distance>=0&&Array.isArray(r.lines)&&r.lines.length===itemCount&&r.lines.every(l=>l&&typeof l==='object')).map(r=>[r.branch.id,r])).values()].sort((a,b)=>String(a.branch.id).localeCompare(String(b.branch.id),'en'));
 const byCount=Array(maxStores+1).fill(null);
 const good=o=>Number.isSafeInteger(o?.cents)&&o.cents>0;
 function evaluate(stores){
  const lines=Array.from({length:itemCount},(_,i)=>stores.map(r=>({branch:r.branch,offer:r.lines[i].offer,name:r.lines[i].name})).filter(x=>good(x.offer)).sort((a,b)=>a.offer.cents-b.offer.cents||String(a.branch.id).localeCompare(String(b.branch.id),'en'))[0]||null);
  if(lines.some(x=>!x))return;
  const used=stores.filter(r=>lines.some(x=>x.branch.id===r.branch.id));
  if(used.length!==stores.length)return;
  const subtotal=lines.reduce((s,x)=>s+x.offer.cents,0);
  const route=typeof options.route==='function'?options.route(used):null;
  if(options.requireRoad&&(!route||!Number.isFinite(route.km)||route.km<0))return;
  const distance=route?.km??used.reduce((s,r)=>s+2*r.distance,0);
  if(!Number.isFinite(distance)||distance<0)return;
  const travel=Math.round(distance*kmCost*100);
  if(!Number.isSafeInteger(subtotal)||!Number.isSafeInteger(travel)||!Number.isSafeInteger(subtotal+travel))return;
  const plan={stores:used.map(r=>r.branch),lines,subtotal,distance,travel,total:subtotal+travel,route:route||null};
  const old=byCount[used.length];if(!old||plan.total<old.total||(plan.total===old.total&&plan.distance<old.distance))byCount[used.length]=plan;
 }
 valid.forEach(r=>evaluate([r]));
 // Prefer stores with more covered items, low aggregate prices and low travel.
 const score=r=>r.lines.reduce((s,l)=>s+(good(l.offer)?l.offer.cents:100000000),0)+r.distance*kmCost*200;
 const ranked=valid.slice().sort((a,b)=>score(a)-score(b));
 // Preserve sole suppliers and best per-item candidates before filling by overall score.
 const suppliers=Array.from({length:itemCount},(_,i)=>ranked.filter(r=>good(r.lines[i].offer)).sort((a,b)=>a.lines[i].offer.cents-b.lines[i].offer.cents||a.distance-b.distance||String(a.branch.id).localeCompare(String(b.branch.id),'en')));
 const pool=[],selected=new Set();
 const add=r=>{if(r&&!selected.has(r.branch.id)&&pool.length<15){selected.add(r.branch.id);pool.push(r);}};
 for(const list of suppliers)if(list.length===1)add(list[0]);
 for(const list of suppliers.slice().sort((a,b)=>a.length-b.length))add(list[0]);
 for(const r of ranked)add(r);
 function visit(start,chosen){if(chosen.length>=2)evaluate(chosen);if(chosen.length===maxStores)return;for(let i=start;i<pool.length;i++)visit(i+1,[...chosen,pool[i]]);}
 if(maxStores>1)visit(0,[]);
 const single=byCount[1],pair=byCount[2]||null;
 let best=single;
 for(const plan of byCount.slice(2)){if(plan&&(!single||single.total-plan.total>=minSavings)&&(!best||plan.total<best.total))best=plan;}
 if(best){const simplest=byCount.filter(Boolean).find(p=>p.total-best.total<minSavings&&(!single||p.stores.length===1||single.total-p.total>=minSavings));if(simplest)best=simplest;}
 const cheapest=byCount.filter(Boolean).sort((a,b)=>a.total-b.total||a.stores.length-b.stores.length)[0]||null;
 return {single,pair,best,cheapest,byCount,savings:single&&best?single.total-best.total:null,limited:valid.length>pool.length&&maxStores>1};
}
