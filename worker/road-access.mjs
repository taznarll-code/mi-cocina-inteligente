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
// Global quota is reserved atomically before contacting the provider.
export async function limitRoadUser(id,env){
 if(!env.ROAD_QUOTA?.idFromName||!env.ROAD_QUOTA?.get)return false;
 try{
  const stub=env.ROAD_QUOTA.get(env.ROAD_QUOTA.idFromName('global-road-quota-v1'));
  const r=await stub.fetch('https://quota.internal/',{method:'POST',body:JSON.stringify({user:id})});
  return r.status===204;
 }catch{return false;}
}
