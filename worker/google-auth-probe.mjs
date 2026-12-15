// Cloudflare may expose a zero-length POST as a non-null ReadableStream.
// Never buffer the request or forward any bytes. Reject nonempty or unreadable bodies.
async function emptyBody(request){
 if(request.body===null)return true;
 const length=request.headers.get('Content-Length');
 if(length!==null&&length!=='0')return false;
 let reader;
 try{
  reader=request.body.getReader();
  for(let i=0;i<8;i++){
   const {done,value}=await reader.read();
   if(done)return true;
   if(value?.byteLength)return false;
  }
  return false;
 }catch{return false;}
 finally{if(reader){void reader.cancel().catch(()=>{});reader.releaseLock();}}
}
// Separate diagnostic authorization from the road routing implementation.
// Cloudflare fetch does not support every browser cache mode.
export async function authorizeLabUser(token,env,{fetcher=(...args)=>globalThis.fetch(...args)}={}){
 let response;
 try{
  response=await fetcher('https://evxuploifsajbobvqfry.supabase.co/auth/v1/user',{
   headers:{apikey:env.ROAD_AUTH_PUBLISHABLE_KEY,Authorization:'Bearer '+token,'Cache-Control':'no-store'},
   redirect:'manual',signal:AbortSignal.timeout(5000)
  });
 }catch(error){
  // Classify locally; never return or log raw exception text or credentials.
  const name=String(error?.name||'');
  const message=String(error?.message||'');
  const category=/illegal invocation|incompatible receiver/i.test(message)?'receiver':/header|invalid character/i.test(message)?'headers':/redirect/i.test(message)?'redirect':/timeout|abort/i.test(name+' '+message)?'timeout':/dns|resolve|connection|network|tls|certificate/i.test(message)?'network':/not a function|not defined|unsupported/i.test(message)?'runtime':'other';
  return {diagnostic:'transport',category};
 }
 // Never follow a redirect with authentication headers, even to the same origin.
 if(response.status>=300&&response.status<400)return {diagnostic:'transport',category:'redirect'};
 if(response.status===401||response.status===403)return null;
 // A malformed JWT can be rejected as HTTP 400 before auth service processing.
 if(response.status===400)return {diagnostic:'bad_request'};
 if(response.status===429)return {diagnostic:'throttled'};
 if(!response.ok)return {diagnostic:'upstream'};
 try{
  const user=await response.json();
  if(typeof user.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)||user.is_anonymous===true)return null;
  return {id:user.id};
 }catch{return {diagnostic:'upstream'};}
}
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function createGoogleAuthProbe({authorize=authorizeLabUser}={}){
 return async(request,env)=>{
  if(request.method!=='POST')return reply(405,{status:'method_not_allowed'});
  if(!env.GOOGLE_TESTER_ID||!env.ROAD_AUTH_PUBLISHABLE_KEY)return reply(503,{status:'not_configured'});
  if(request.headers.get('Origin')!==new URL(request.url).origin)return reply(403,{status:'forbidden'});
  if(!await emptyBody(request))return reply(400,{status:'invalid_request'});
  const token=request.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(token))return reply(401,{status:'unauthorized'});
  try{
   const user=await authorize(token.slice(7),env);
   if(user?.diagnostic==='transport'&&user.category)return reply(503,{status:'unavailable',code:({receiver:'E01',headers:'E02',redirect:'E03',timeout:'E04',network:'E05',runtime:'E06',other:'E07'})[user.category]||'D06'});
   if(user?.diagnostic)return reply(503,{status:'unavailable',code:({transport:'D06',bad_request:'D07',throttled:'D08',upstream:'D09'})[user.diagnostic]||'D05'});
   if(!user?.id||user.id!==env.GOOGLE_TESTER_ID)return reply(403,{status:'forbidden'});
   return reply(200,{status:'authorized'});
  }catch{return reply(503,{status:'unavailable'});}
 };
}
