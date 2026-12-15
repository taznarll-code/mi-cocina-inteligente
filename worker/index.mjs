import {forwardGoogleAuthProbe} from './google-auth-bridge.mjs';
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
  if(path==='/api/market/google-auth-probe')return forwardGoogleAuthProbe(request,env);
  if(path==='/api/market/google-prototype')return googlePrototype(request,env);
  if(path==='/api/market/discovery')return marketDiscovery(request,env);
  if(path==='/api/market/road-matrix')return road(request,env);
  if(path.startsWith('/api/'))return Response.json({status:'not_found'},{status:404,headers:{'Cache-Control':'no-store'}});
  return env.ASSETS.fetch(request);
 }
};
