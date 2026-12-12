// Optimización exacta para una o dos sucursales con precios previamente validados.
// Costes en céntimos; distancia de ida en km. No supone stock confirmado.
export function optimizeBranchBasket(rows, itemCount, kmCost) {
 if(!Number.isInteger(itemCount)||itemCount<1||!Number.isFinite(kmCost)||kmCost<0)return null;
 const valid=rows.filter(r=>r.branch?.id&&Number.isFinite(r.distance)&&r.distance>=0&&Array.isArray(r.lines)&&r.lines.length===itemCount);
 let single=null, pair=null;
 function evaluate(stores){
  const lines=Array.from({length:itemCount},(_,i)=>{
   const choices=stores.map(r=>({branch:r.branch,offer:r.lines[i].offer,name:r.lines[i].name})).filter(x=>Number.isSafeInteger(x.offer?.cents)&&x.offer.cents>0);
   return choices.sort((a,b)=>a.offer.cents-b.offer.cents)[0]||null;
  });
  if(lines.some(x=>!x))return null;
  const used=stores.filter(r=>lines.some(x=>x.branch.id===r.branch.id));
  if(used.length!==stores.length)return null;
  const subtotal=lines.reduce((s,x)=>s+x.offer.cents,0);
  // Separate return trips: conservative estimate, not a road route.
  const distance=used.reduce((s,r)=>s+2*r.distance,0);
  const travel=Math.round(distance*kmCost*100);
  return {stores:used.map(r=>r.branch),lines,subtotal,distance,travel,total:subtotal+travel};
 }
 for(let i=0;i<valid.length;i++){
  const a=evaluate([valid[i]]);if(a&&(!single||a.total<single.total))single=a;
  for(let j=i+1;j<valid.length;j++){
   if(valid[i].branch.id===valid[j].branch.id)continue;
   const b=evaluate([valid[i],valid[j]]);if(b&&(!pair||b.total<pair.total))pair=b;
  }
 }
 const best=pair&&(!single||pair.total<single.total)?pair:single;
 return {single,pair,best,savings:single&&best?single.total-best.total:null};
}
