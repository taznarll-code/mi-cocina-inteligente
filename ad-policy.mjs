// Pure policy: no network, tracking, SDK or real adverts.
const placements=new Set(['scanner_open','tools_menu_open','tool_open']);
export function createAdPolicy({clock=()=>Date.now(),cooldownMs=120000,provider=null}={}){
 let last=-Infinity,busy=false;
 return {async request(placement,context={}){
  if(!placements.has(placement)||context.enabled!==true||context.consent!==true||context.online!==true||context.rewardKnown!==true||context.premium!==false||!provider||busy)return false;
  const now=clock();
  if(!Number.isFinite(now)||!Number.isFinite(context.adFreeUntil)||context.adFreeUntil>now||now-last<cooldownMs)return false;
  busy=true;
  try{const shown=await provider(placement);if(shown===true){last=clock();return true}return false}catch{return false}finally{busy=false}
 }};
}
