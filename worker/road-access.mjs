// Fixed authentication origin; never accept an authentication URL from the caller.
const AUTH_URL='https://evxuploifsajbobvqfry.supabase.co/auth/v1/user';
export async function authorizeRoadUser(token,env,{fetcher=fetch}={}){
 if(typeof token!=='string'||!token||!env.ROAD_AUTH_PUBLISHABLE_KEY)return null;
 try{
  const res=await fetcher(AUTH_URL,{headers:{apikey:env.ROAD_AUTH_PUBLISHABLE_KEY,Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!res.ok)return null;
  const user=await res.json();
  return typeof user.id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)&&user.is_anonymous!==true?{id:user.id}:null;
 }catch{return null;}
}
// Both limits must be configured; missing bindings or errors deny the request.
// Cloudflare rate-limit counters are local to a location, not a global spending cap.
export async function limitRoadUser(id,env){
 if(!env.ROAD_USER_LIMIT?.limit||!env.ROAD_SHARED_LIMIT?.limit)return false;
 try{
  const user=await env.ROAD_USER_LIMIT.limit({key:id});
  if(user?.success!==true)return false;
  const shared=await env.ROAD_SHARED_LIMIT.limit({key:'road-matrix'});
  return shared?.success===true;
 }catch{return false;}
}
