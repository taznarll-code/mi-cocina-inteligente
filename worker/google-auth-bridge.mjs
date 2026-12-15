const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
// Only the identity probe is forwarded; no coordinates, cookies or arbitrary paths.
export async function forwardGoogleAuthProbe(request,env){
 if(request.method!=='POST')return reply(405,{status:'method_not_allowed'});
 if(env.GOOGLE_AUTH_PROBE_ENABLED!=='true'||!env.GOOGLE_LAB?.fetch||!env.GOOGLE_AUTH_PROBE_LIMIT?.limit)return reply(503,{status:'not_configured'});
 if(request.headers.get('Origin')!==new URL(request.url).origin)return reply(403,{status:'forbidden'});
 if(request.body!==null)return reply(400,{status:'invalid_request'});
 const token=request.headers.get('Authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(token))return reply(401,{status:'unauthorized'});
 try{
  const {success}=await env.GOOGLE_AUTH_PROBE_LIMIT.limit({key:'google-auth-probe'});
  if(!success)return reply(429,{status:'rate_limited'});
  const target='https://google-lab.internal/api/market/google-auth-probe';
  const r=await env.GOOGLE_LAB.fetch(new Request(target,{method:'POST',headers:{Origin:new URL(target).origin,Authorization:token}}));
  if(r.status===200&&(await r.json()).status==='authorized')return reply(200,{status:'authorized'});
  if(r.status===401||r.status===403)return reply(403,{status:'forbidden'});
  return reply(503,{status:'unavailable'});
 }catch{return reply(503,{status:'unavailable'});}
}
