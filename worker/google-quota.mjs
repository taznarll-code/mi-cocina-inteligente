// Conservative prototype quota: global, rolling 24 hours, no user identifiers stored.
export const GOOGLE_DAILY_LIMIT=20;
export const GOOGLE_MINUTE_LIMIT=2;
export function reserveGoogle(entries,now){
 const recent=entries.filter(t=>Number.isFinite(t)&&t>now-86400000);
 if(recent.length>=GOOGLE_DAILY_LIMIT||recent.filter(t=>t>now-60000).length>=GOOGLE_MINUTE_LIMIT)return {allowed:false,entries:recent};
 return {allowed:true,entries:[...recent,now]};
}
export class GoogleQuota {
 constructor(state){this.state=state;}
 async fetch(request){
  if(request.method!=='POST')return new Response(null,{status:405});
  const allowed=await this.state.storage.transaction(async tx=>{
   const result=reserveGoogle(await tx.get('reservations')||[],Date.now());
   await tx.put('reservations',result.entries);
   return result.allowed;
  });
  return new Response(null,{status:allowed?204:429});
 }
}
export async function reserveGoogleCall(env){
 try{
  const ns=env.GOOGLE_QUOTA;
  const r=await ns.get(ns.idFromName('global-google-prototype-v1')).fetch('https://quota.internal/',{method:'POST'});
  return r.status===204;
 }catch{return false;}
}
