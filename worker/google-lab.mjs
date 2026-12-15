import {createGoogleHandler} from './google-handler.mjs';
export {GoogleQuota} from './google-quota.mjs';
const handler=createGoogleHandler();
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path==='/api/market/google-prototype')return handler(request,env);
  return Response.json({status:'not_found'},{status:404,headers:{'Cache-Control':'no-store'}});
 }
};
