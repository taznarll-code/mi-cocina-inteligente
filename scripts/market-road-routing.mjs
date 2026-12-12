// Matrix adapter for an explicitly authorized routing provider. No credentials or location persisted.
export function roadMatrix(data,n){
 if(!Number.isInteger(n)||n<2||n>25)return null;
 const valid=m=>Array.isArray(m)&&m.length===n&&m.every(r=>Array.isArray(r)&&r.length===n&&r.every(v=>v===null||(Number.isFinite(v)&&v>=0)));
 if(!valid(data?.distances)||!valid(data?.durations))return null;
 return {km:data.distances.map(r=>r.map(v=>v===null?null:v/1000)),seconds:data.durations};
}
// Exact enumeration of at most 5! orders, with directed legs and return to origin.
export function roadTrip(matrix,indices){
 if(!Array.isArray(matrix?.km)||!Array.isArray(matrix?.seconds)||!Array.isArray(indices)||indices.length<1||indices.length>5||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<1||i>=matrix.km.length))return null;
 let best=null;
 const leg=(a,b)=>{const d=matrix.km[a]?.[b],t=matrix.seconds[a]?.[b];return Number.isFinite(d)&&d>=0&&Number.isFinite(t)&&t>=0?{d,t}:null;};
 function visit(last,remaining,order,km,seconds){
  if(!remaining.length){
   const back=leg(last,0);if(!back)return;
   km+=back.d;seconds+=back.t;
   if(!Number.isFinite(km)||!Number.isFinite(seconds))return;
   if(!best||km<best.km||(km===best.km&&seconds<best.seconds))best={km,seconds,order:[...order]};
   return;
  }
  for(const next of remaining){
   const step=leg(last,next);if(!step)continue;
   visit(next,remaining.filter(i=>i!==next),[...order,next],km+step.d,seconds+step.t);
  }
 }
 visit(0,[...indices].sort((a,b)=>a-b),[],0,0);
 return best;
}
