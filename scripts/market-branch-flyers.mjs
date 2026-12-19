// Discovery does not establish store applicability or price validity.
const officialHosts={Eroski:['www.eroski.es','eroski.es'],Aldi:['www.aldi.es','aldi.es'],Lidl:['www.lidl.es','lidl.es'],Agromart:['agromart.es','www.agromart.es'],'Hiper Centro':['www.hipercentro.com','hipercentro.com'],Carrefour:['www.carrefour.es','carrefour.es'],Mercadona:['info.mercadona.es','www.mercadona.es'],Alcampo:['www.alcampo.es','alcampo.es','ccalcampomallorca.es'],'Covirán':['coviran.es','www.coviran.es','tutienda.coviran.es','tienda.coviran.es']};
export function officialUrl(value,store){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&(officialHosts[store]||[]).includes(u.hostname)?u:null}catch{return null}}
export function discoverBranchFlyers(html,branch,limit=8){
 const base=officialUrl(branch.source,branch.store);if(!base)return [];
 const results=new Map();
 for(const m of String(html).matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi)){
  try{const u=officialUrl(new URL((m[1]??m[2]).replace(/&amp;/g,'&'),base).href,branch.store);if(!u||u.origin!==base.origin)continue;
   const label=m[3].replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,200);
   const phrase=(u.pathname+' '+label).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
   if(!/folleto|catalogo|promocion|oferta|flyer|leaflet/.test(phrase)||/login|carrito|checkout|registro|privacidad/.test(phrase))continue;
   u.hash='';if(u.href===base.href)continue;
   results.set(u.href,{branchId:branch.id,store:branch.store,discoveredFrom:base.href,source:u.href,label,scope:'unverified',status:'review_required',validFrom:null,validUntil:null});
   if(results.size>=limit)break;
  }catch{}
 }
 return [...results.values()];
}
export async function collectBranchFlyers(branches,{fetcher=fetch,maxPages=8,offset=0,pause=()=>new Promise(r=>setTimeout(r,1200))}={}){
 const eligible=branches.filter(b=>officialUrl(b.source,b.store)&&!b.sourceStatus?.startsWith('historical')&&!/\.pdf$/i.test(new URL(b.source).pathname));
 const sources=[...new Set(eligible.map(b=>b.source))].sort();
 const count=Math.min(sources.length,maxPages),chosen=Array.from({length:count},(_,i)=>sources[(offset+i)%sources.length]);
 const candidates=[],checks=[];
 for(const source of chosen){
  const group=eligible.filter(b=>b.source===source);
  try{const res=await fetcher(source,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{'User-Agent':'MiCocinaInteligente catalog review'}});
   if(!res.ok){checks.push({source,status:'http_'+res.status});if([403,429].includes(res.status))break;continue}
   if(!/text\/html/i.test(res.headers.get('content-type')||'')){checks.push({source,status:'unsupported_content'});continue}
   const reader=res.body.getReader(),decoder=new TextDecoder();let html='',bytes=0;try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>2000000)throw Error('response too large');html+=decoder.decode(value,{stream:true})}html+=decoder.decode()}finally{await reader.cancel().catch(()=>{})}
   for(const b of group)candidates.push(...discoverBranchFlyers(html,b));
   checks.push({source,status:'checked'});
  }catch(e){checks.push({source,status:'unavailable',reason:String(e.message).slice(0,100)})}
  finally{await pause()}
 }
 return {checks,candidates,eligibleSources:sources.length};
}
