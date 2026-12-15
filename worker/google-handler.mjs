import {googleNearby} from './google-places.mjs';
import {reserveGoogleCall} from './google-quota.mjs';
import {authorizeLabUser} from './google-auth-probe.mjs';
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
// Prototype only: explicit opt-in, authenticated testers, no persistence.
export function createGoogleHandler({authorize=authorizeLabUser,reserve=reserveGoogleCall,lookup=googleNearby}={}){
 return async(request,env)=>{
  if(request.method!=='POST')return reply(405,{status:'method_not_allowed'});
  // Pilot must use a separate demo credential; never fall back to a billable key.
  const apiKey=env.GOOGLE_PLACES_DEMO_KEY;
  if(env.GOOGLE_PLACES_ENABLED!=='true'||env.GOOGLE_PLACES_MODE!=='demo'||typeof apiKey!=='string'||!apiKey.trim()||apiKey===env.GOOGLE_MAPS_API_KEY||!env.GOOGLE_TESTER_ID)return reply(503,{status:'not_configured'});
  if(request.headers.get('Origin')!==new URL(request.url).origin)return reply(403,{status:'forbidden'});
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return reply(415,{status:'invalid_content_type'});
  const token=request.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(token))return reply(401,{status:'unauthorized'});
  let p;try{const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let raw='',size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512){await reader.cancel();return reply(413,{status:'too_large'});}raw+=decoder.decode(value,{stream:true});}p=JSON.parse(raw+decoder.decode());}catch{return reply(400,{status:'invalid_request'});}
  if(p?.consent!==true||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180||![5,10,20].includes(p.radius))return reply(400,{status:'invalid_request'});
  try{
   const user=await authorize(token.slice(7),env);
   if(user?.diagnostic)return reply(503,{status:'unavailable'});
   if(!user?.id||user.id!==env.GOOGLE_TESTER_ID)return reply(403,{status:'forbidden'});
   if(await reserve(env)!==true)return reply(429,{status:'rate_limited'});
   const result=await lookup(p.lat,p.lon,p.radius,{apiKey});
   return reply(result.status==='ok'?200:result.status==='rate_limited'?429:503,result);
  }catch{return reply(503,{status:'unavailable'});}
 };
}
