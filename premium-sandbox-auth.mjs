// Server-side identity verification through Supabase Auth; never trust browser claims.
export async function fetchVerifiedUser({url,key,token},fetchImpl=fetch){
 if(url!=='https://evxuploifsajbobvqfry.supabase.co'||typeof key!=='string'||!key.startsWith('sb_publishable_')||typeof token!=='string'||token.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return null;
 const response=await fetchImpl(url+'/auth/v1/user',{method:'GET',headers:{apikey:key,Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!response.ok)return null;
 const u=await response.json();
 if(typeof u?.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(u.id)||u.is_anonymous===true||!Number.isFinite(Date.parse(u.email_confirmed_at)))return null;
 return {id:u.id};
}
