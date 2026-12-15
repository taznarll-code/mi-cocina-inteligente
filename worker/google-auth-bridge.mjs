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
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
// Diagnostic codes contain no tokens, personal data or raw exception messages.
const fail=(code,status='unavailable')=>reply(503,{status,code});
// Only the identity probe is forwarded; no coordinates, cookies or arbitrary paths.
export async function forwardGoogleAuthProbe(request,env){
 if(request.method!=='POST')return reply(405,{status:'method_not_allowed'});
 if(env.GOOGLE_AUTH_PROBE_ENABLED!=='true'||!env.GOOGLE_LAB?.fetch||!env.GOOGLE_AUTH_PROBE_LIMIT?.limit)return fail('D01','not_configured');
 if(request.headers.get('Origin')!==new URL(request.url).origin)return reply(403,{status:'forbidden'});
 if(!await emptyBody(request))return reply(400,{status:'invalid_request'});
 const token=request.headers.get('Authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(token))return reply(401,{status:'unauthorized'});
 try{
  const result=await env.GOOGLE_AUTH_PROBE_LIMIT.limit({key:'google-auth-probe'});
  if(typeof result?.success!=='boolean')return fail('D02');
  if(!result.success)return reply(429,{status:'rate_limited'});
 }catch{return fail('D02');}
 let r;
 try{
  const target='https://google-lab.internal/api/market/google-auth-probe';
  r=await env.GOOGLE_LAB.fetch(new Request(target,{method:'POST',headers:{Origin:new URL(target).origin,Authorization:token}}));
 }catch{return fail('D03');}
 if(r.status===401||r.status===403)return reply(403,{status:'forbidden'});
 try{
  const data=await r.json();
  if(r.status===200&&data.status==='authorized')return reply(200,{status:'authorized'});
  if(r.status===503&&data.status==='not_configured')return fail('D01');
  if(r.status===503&&data.status==='unavailable')return fail(/^(?:D0[5-9]|E0[1-7])$/.test(data.code||'')?data.code:'D05');
 }catch{}
 return fail('D04');
}
