import {authorizeRoadUser} from './road-access.mjs';
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function createGoogleAuthProbe({authorize=authorizeRoadUser}={}){
 return async(request,env)=>{
  if(request.method!=='POST')return reply(405,{status:'method_not_allowed'});
  if(!env.GOOGLE_TESTER_ID||!env.ROAD_AUTH_PUBLISHABLE_KEY)return reply(503,{status:'not_configured'});
  if(request.headers.get('Origin')!==new URL(request.url).origin)return reply(403,{status:'forbidden'});
  if(request.body!==null)return reply(400,{status:'invalid_request'});
  const token=request.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(token))return reply(401,{status:'unauthorized'});
  try{
   const user=await authorize(token.slice(7),env);
   if(!user?.id||user.id!==env.GOOGLE_TESTER_ID)return reply(403,{status:'forbidden'});
   return reply(200,{status:'authorized'});
  }catch{return reply(503,{status:'unavailable'});}
 };
}
