// Fixed upstreams, bounded search, no precise location or credentials forwarded.
const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function marketDiscovery(request,env,{fetcher=(...args)=>globalThis.fetch(...args)}={}){
 if(request.method!=='POST')return reply(405,{status:'method_not_allowed'});
 if(request.headers.get('Origin')!==new URL(request.url).origin)return reply(403,{status:'forbidden'});
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return reply(415,{status:'invalid_content_type'});
 let p;try{const reader=request.body.getReader();const decoder=new TextDecoder();let raw='',size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512){await reader.cancel();return reply(413,{status:'too_large'});}raw+=decoder.decode(value,{stream:true});}p=JSON.parse(raw+decoder.decode());}catch{return reply(400,{status:'invalid_request'});}
 if(p?.consent!==true||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180||![5,10,20,30,50].includes(p.radius))return reply(400,{status:'invalid_request'});
 // Fail closed on missing rate limiter; no open general-purpose proxy.
 try{if(!(await env.MARKET_GEO_LIMIT.limit({key:'market-discovery'})).success)return reply(429,{status:'rate_limited'});}catch{return reply(503,{status:'not_configured'});}
 const lat=Number(p.lat.toFixed(3)),lon=Number(p.lon.toFixed(3));
 const query='[out:json][timeout:10];area["ISO3166-1"="ES"][admin_level=2]->.country;nwr["shop"~"^(supermarket|hypermarket|convenience)$"](area.country)(around:'+(p.radius*1000+100)+','+lat+','+lon+');out center 500;';
 let partial=null;
 for(const endpoint of endpoints){
  try{
   const r=await fetcher(endpoint,{method:'POST',body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(13000),redirect:'manual'});
   if(!r.ok)continue;
   const d=await r.json();if(!Array.isArray(d.elements)||d.elements.length>500)continue;
   if(!d.remark&&d.elements.length<500)return reply(200,{elements:d.elements});
   if(!partial||d.elements.length>partial.elements.length)partial={elements:d.elements,remark:'partial'};
  }catch{}
 }
 return partial?reply(200,partial):reply(503,{status:'providers_unavailable'});
}
