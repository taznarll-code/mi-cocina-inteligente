// Optional authorized search adapter. Disabled unless explicitly enabled with a secret.
export function searchTargets(rows,day,budget=6){
 const stores={'Mercadona':'tienda.mercadona.es','Aldi':'www.aldi.es','Lidl':'www.lidl.es','Carrefour':'www.carrefour.es','Eroski':'supermercado.eroski.es','Alcampo':'www.compraonline.alcampo.es'};
 const all=rows.slice().sort((a,b)=>b.recipes-a.recipes).flatMap(r=>Object.entries(stores).map(([store,host])=>({ingredient:r.ingredient,basis:r.basis,store,host,query:'site:'+host+' '+r.ingredient+' precio Mallorca'})));
 if(!all.length)return [];
 const offset=((day*budget)%all.length+all.length)%all.length;
 return Array.from({length:Math.min(budget,all.length)},(_,i)=>all[(offset+i)%all.length]);
}
export function filterSearchLinks(items,host){
 const found=new Set();
 for(const x of items||[]){try{const u=new URL(x.url);if(u.protocol!=='https:'||u.hostname!==host||u.username||u.password||u.port)continue;u.hash='';if(/\/(?:login|cart|checkout|account|carrito)(?:\/|$)/i.test(u.pathname))continue;found.add(u.href);if(found.size>=3)break}catch{}}
 return [...found];
}
export async function searchMarketLinks(rows,{enabled=false,key='',budget=6,fetcher=fetch,day=Math.floor(Date.now()/86400000)}={}){
 if(!enabled||!key)return {status:'disabled',links:[],attempts:0};
 budget=Math.min(6,Math.max(1,Math.floor(budget)||1));
 const links=new Set();let attempts=0,status='completed';
 for(const target of searchTargets(rows,day,budget)){
  attempts++;
  try{
   const url=new URL('https://api.search.brave.com/res/v1/web/search');
   url.search=new URLSearchParams({q:target.query,country:'ES',search_lang:'es',count:'5'}).toString();
   const r=await fetcher(url,{headers:{Accept:'application/json','X-Subscription-Token':key},redirect:'error',signal:AbortSignal.timeout(10000)});
   if([401,403,429].includes(r.status)){status='provider_paused';break}
   if(!r.ok){status='partial';continue}
   const data=await r.json();for(const link of filterSearchLinks(data.web?.results,target.host))links.add(link);
  }catch{status='partial'}
 }
 return {status,links:[...links],attempts};
}
