// Single global durable object; reservations are counted before any external request.
// Rolling 24-hour quota avoids assuming the provider's daily reset timezone.
export const ROAD_DAILY_LIMIT=400;
export const ROAD_MINUTE_LIMIT=30;
export const ROAD_USER_MINUTE_LIMIT=4;
const DAY=86400000,MINUTE=60000;
export function reserveRoadQuota(entries,now,user){
 const recent=entries.filter(e=>e.at>now-DAY);
 const minute=recent.filter(e=>e.at>now-MINUTE);
 if(recent.length>=ROAD_DAILY_LIMIT||minute.length>=ROAD_MINUTE_LIMIT||minute.filter(e=>e.user===user).length>=ROAD_USER_MINUTE_LIMIT)return {allowed:false,entries:recent};
 return {allowed:true,entries:[...recent,{at:now,user}]};
}
export class RoadQuota {
 constructor(state){this.state=state;}
 async fetch(request){
  if(request.method!=='POST')return new Response(null,{status:405});
  const {user}=await request.json();
  if(typeof user!=='string'||!/^[0-9a-f-]{36}$/i.test(user))return new Response(null,{status:400});
  const allowed=await this.state.storage.transaction(async tx=>{
   const entries=await tx.get('reservations')||[];
   const result=reserveRoadQuota(entries,Date.now(),user);
   await tx.put('reservations',result.entries);
   return result.allowed;
  });
  return new Response(null,{status:allowed?204:429});
 }
}
