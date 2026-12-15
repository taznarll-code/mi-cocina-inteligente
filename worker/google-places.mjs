// Prototype adapter: no persistence, no automatic retries, no production activation.
export async function googleNearby(lat,lon,radius,{apiKey,fetcher=(...args)=>globalThis.fetch(...args)}={}){
 if(typeof apiKey!=='string'||!apiKey.trim())return {status:'not_configured'};
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||![5,10,20].includes(radius))return {status:'invalid_request'};
 try{
  const res=await fetcher('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress,places.location'},body:JSON.stringify({includedTypes:['supermarket'],maxResultCount:20,rankPreference:'DISTANCE',languageCode:'es',locationRestriction:{circle:{center:{latitude:Number(lat.toFixed(3)),longitude:Number(lon.toFixed(3))},radius:radius*1000}}}),redirect:'manual',signal:AbortSignal.timeout(10000)});
  if(!res.ok)return {status:res.status===429?'rate_limited':res.status===401||res.status===403?'not_authorized':'provider_error'};
  const data=await res.json();
  if(!data||typeof data!=='object'||Array.isArray(data)||(!Array.isArray(data.places)&&Object.keys(data).length))return {status:'invalid_response'};
  const places=data.places||[];
  if(places.length>20)return {status:'invalid_response'};
  const rows=places.filter(p=>typeof p?.id==='string'&&typeof p.displayName?.text==='string'&&Number.isFinite(p.location?.latitude)&&Number.isFinite(p.location?.longitude)&&Math.abs(p.location.latitude)<=90&&Math.abs(p.location.longitude)<=180).map(p=>({id:p.id,name:p.displayName.text,address:typeof p.formattedAddress==='string'?p.formattedAddress:'',lat:p.location.latitude,lon:p.location.longitude}));
  return {status:'ok',places:rows,source:'Google Maps',complete:false};
 }catch{return {status:'unavailable'};}
}
