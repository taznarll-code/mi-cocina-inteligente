import {createGoogleAuthProbe} from './google-auth-probe.mjs';
const directProbe=createGoogleAuthProbe();
const probeReply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function directPrivateProbe(request,env){
 if(request.method!=='POST')return probeReply(405,{status:'method_not_allowed'});
 if(env.GOOGLE_AUTH_PROBE_ENABLED!=='true'||!env.GOOGLE_AUTH_PROBE_LIMIT?.limit||!env.GOOGLE_TESTER_ID||!env.ROAD_AUTH_PUBLISHABLE_KEY)return probeReply(503,{status:'not_configured',code:'D01'});
 if(request.headers.get('Origin')!==new URL(request.url).origin)return probeReply(403,{status:'forbidden'});
 try{const r=await env.GOOGLE_AUTH_PROBE_LIMIT.limit({key:'google-auth-probe'});if(typeof r?.success!=='boolean')return probeReply(503,{status:'unavailable',code:'D02'});if(!r.success)return probeReply(429,{status:'rate_limited'});}catch{return probeReply(503,{status:'unavailable',code:'D02'});}
 return directProbe(request,env);
}
import {createGoogleHandler} from './google-handler.mjs';
const googlePrototype=createGoogleHandler();
export {GoogleQuota} from './google-quota.mjs';
import {marketDiscovery} from './market-discovery.mjs';
export {RoadQuota} from './road-quota.mjs';
import {createRoadHandler} from './road-handler.mjs';
import {authorizeRoadUser,limitRoadUser} from './road-access.mjs';
const road=createRoadHandler({authorize:authorizeRoadUser,limit:limitRoadUser});
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path==='/api/advertising/status'){
   const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
   if(request.method!=='GET')return Response.json({status:'method_not_allowed'},{status:405,headers:{...headers,Allow:'GET'}});
   return Response.json({enabled:false,requested:env.ADVERTISING_ENABLED==='true',status:'disabled_pending_approval'},{headers});
  }
  if(path==='/api/market/google-auth-probe')return directPrivateProbe(request,env);
  if(path==='/api/market/google-prototype')return googlePrototype(request,env);
  if(path==='/api/market/discovery')return marketDiscovery(request,env);
  if(path==='/api/market/road-matrix')return road(request,env);
  if(path.startsWith('/api/'))return Response.json({status:'not_found'},{status:404,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  return env.ASSETS.fetch(request);
 }
};
