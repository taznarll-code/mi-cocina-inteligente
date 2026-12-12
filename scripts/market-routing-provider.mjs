import {roadMatrix,roadTrip} from './market-road-routing.mjs';
// Server-side adapter only. No public credentials and no automatic requests.
export const HEIGIT_MATRIX='https://api.heigit.org/openrouteservice/v2/matrix/driving-car';
export async function fetchRoadMatrix(points,{apiKey,consent=false,fetcher=fetch,signal}={}){
 if(!consent)return {status:'consent_required',matrix:null};
 if(typeof apiKey!=='string'||!apiKey.trim())return {status:'not_configured',matrix:null};
 if(!Array.isArray(points)||points.length<2||points.length>6||!points.every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Math.abs(p[0])<=180&&Number.isFinite(p[1])&&Math.abs(p[1])<=90))return {status:'invalid_points',matrix:null};
 try{
  const res=await fetcher(HEIGIT_MATRIX,{method:'POST',headers:{Authorization:apiKey,'Content-Type':'application/json'},body:JSON.stringify({locations:points,metrics:['distance','duration'],units:'m'}),redirect:'error',cache:'no-store',signal:signal??AbortSignal.timeout(10000)});
  if(!res.ok)return {status:res.status===429?'rate_limited':res.status===401||res.status===403?'not_authorized':'provider_error',matrix:null};
  const matrix=roadMatrix(await res.json(),points.length);
  return {status:matrix?'ok':'invalid_response',matrix};
 }catch{return {status:'unavailable',matrix:null};}
}
export async function fetchRoadTrip(points,options){
 const result=await fetchRoadMatrix(points,options);
 if(!result.matrix)return {status:result.status,trip:null};
 const trip=roadTrip(result.matrix,points.slice(1).map((_,i)=>i+1));
 return {status:trip?'ok':'unreachable',trip,source:'OpenRouteService / HeiGIT'};
}
