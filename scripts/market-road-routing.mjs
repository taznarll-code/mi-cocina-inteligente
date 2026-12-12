// Matrix adapter for an explicitly authorized routing provider. No credentials or location persisted.
export function roadMatrix(data,n){
 if(!Number.isInteger(n)||n<2||n>25)return null;
 const valid=m=>Array.isArray(m)&&m.length===n&&m.every(r=>Array.isArray(r)&&r.length===n&&r.every(v=>v===null||(Number.isFinite(v)&&v>=0)));
 if(!valid(data?.distances)||!valid(data?.durations))return null;
 return {km:data.distances.map(r=>r.map(v=>v===null?null:v/1000)),seconds:data.durations};
}
export function roadTrip(matrix,indices){
 if(!matrix||!Array.isArray(indices)||indices.length<1||indices.length>2||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<1||i>=matrix.km.length))return null;
 const orders=indices.length===2?[indices,[indices[1],indices[0]]]:[indices];
 let best=null;
 for(const order of orders){
  const stops=[0,...order,0];let km=0,seconds=0,valid=true;
  for(let i=1;i<stops.length;i++){const a=stops[i-1],b=stops[i],d=matrix.km[a]?.[b],t=matrix.seconds[a]?.[b];if(!Number.isFinite(d)||!Number.isFinite(t)){valid=false;break;}km+=d;seconds+=t;}
  if(valid&&(!best||km<best.km||(km===best.km&&seconds<best.seconds)))best={km,seconds,order:[...order]};
 }
 return best;
}
