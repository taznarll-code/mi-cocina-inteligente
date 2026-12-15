import {fetchRoadMatrix} from '../scripts/market-routing-provider.mjs';

// Disabled by default. Dependency injection allows testing without external calls.
export function createRoadHandler({authorize,limit,lookup=fetchRoadMatrix}={}){
 const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 return async function handle(request,env={}){
  if(request.method!=='POST')return reply(405,{status:'method_not_allowed'});
  if(!env.ROAD_ROUTING_ENABLED||env.ROAD_ROUTING_ENABLED!=='true'||!env.ROAD_ROUTING_API_KEY||typeof authorize!=='function'||typeof limit!=='function')return reply(503,{status:'not_configured'});
  if(request.headers.get('Origin')!==new URL(request.url).origin)return reply(403,{status:'forbidden'});
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return reply(415,{status:'invalid_content_type'});
  const token=request.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(token))return reply(401,{status:'unauthorized'});
  let body;
  try{
   if(!request.body)return reply(400,{status:'invalid_request'});
   const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
   let size=0,raw='';
   for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply(413,{status:'request_too_large'});}raw+=decoder.decode(value,{stream:true});}
   body=JSON.parse(raw+decoder.decode());
  }catch{return reply(400,{status:'invalid_request'});}
  if(body?.consent!==true)return reply(400,{status:'consent_required'});
  const points=body.points;
  if(!Array.isArray(points)||points.length<2||points.length>6||!points.every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Math.abs(p[0])<=180&&Number.isFinite(p[1])&&Math.abs(p[1])<=90))return reply(400,{status:'invalid_points'});
  try{
   const user=await authorize(token.slice(7),env);
   if(!user?.id)return reply(401,{status:'unauthorized'});
   if(await limit(user.id,env)!==true)return reply(429,{status:'rate_limited'});
   const result=await lookup(points,{consent:true,apiKey:env.ROAD_ROUTING_API_KEY});
   return result.status==='ok'&&result.matrix?reply(200,{status:'ok',matrix:result.matrix}):reply(result.status==='rate_limited'?429:503,{status:'unavailable'});
  }catch{return reply(503,{status:'unavailable'});}
 };
}
