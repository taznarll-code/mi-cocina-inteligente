// Discover bounded, same-origin product links only. No login, checkout or search crawling.
export function discoverMarketLinks(html,source,limit=8){
 const base=new URL(source),found=new Set();
 if(base.protocol!=='https:')return [];
 for(const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi)){
  try{
   const u=new URL((m[1]??m[2]).replace(/&amp;/g,'&'),base);
   if(u.origin!==base.origin||u.username||u.password||u.search||u.pathname===base.pathname)continue;
   if(base.hostname==='www.dia.es'&&/\/(?:limpieza-y-hogar|perfumeria|higiene|mascotas|chocolates-y-golosinas)(?:\/|$)/i.test(u.pathname))continue;
   if(!/\.pdf$/i.test(u.pathname)&&!/(?:\/(?:producto|productos|product|products|p|producto-detalle)\/[^/]+|\/[^/]+\/p|\/[^/]+\/R-\d+)\/?$/i.test(u.pathname))continue;
   if(/\/(?:login|account|checkout|cart|basket|registro|carrito|pedido|contacto)(?:\/|$)/i.test(u.pathname))continue;
   u.hash='';found.add(u.href);if(found.size>=Math.max(limit,base.hostname==='www.dia.es'?150:limit))break;
  }catch{}
 }
 const links=[...found];
 if(base.hostname==='www.dia.es'){
  const score=s=>/(?:arroz|pasta|legumbre|leche|huevo|aceite|frutas|verduras|carne|pollo|pescado|patata|tomate|harina|panaderia)/i.test(new URL(s).pathname)?1:0;
  links.sort((a,b)=>score(b)-score(a));
 }
 return links.slice(0,limit);
}
export function buildMarketBacklog(targets,stores,candidates){
 const index=new Map();
 for(const c of candidates){if(!c.store||!c.ingredient||!c.basis||!Number.isFinite(c.amount)||c.amount<=0)continue;const k=JSON.stringify([c.ingredient,c.basis,c.store]);index.set(k,(index.get(k)||0)+1)}
 return targets.flatMap(t=>stores.map(store=>({...t,store,candidateCount:index.get(JSON.stringify([t.ingredient,t.basis,store]))||0}))).filter(t=>t.candidateCount===0).sort((a,b)=>b.recipes-a.recipes||a.store.localeCompare(b.store));
}

export function discoverPromoImages(html,source,limit=4){
 const base=new URL(source),out=new Set();
 if(base.protocol!=='https:')return [];
 for(const m of html.matchAll(/<img\b[^>]*>/gi)){
  const tag=m[0];
  const src=tag.match(/\s(?:src|data-src)\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  if(!src)continue;
  const alt=tag.match(/\salt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  try{
   const u=new URL((src[1]??src[2]).replace(/&amp;/g,'&'),base);
   if(u.origin!==base.origin||u.username||u.password||u.search||!/\.(?:png|jpe?g|webp)$/i.test(u.pathname))continue;
   if(!/(?:folleto|ofertas?|promocion|catalogo|flyer|leaflet)/i.test((u.pathname+' '+(alt?.[1]??alt?.[2]??'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'')))continue;
   if(/(?:logo|icon|sprite|avatar|tracking)/i.test(u.pathname))continue;
   u.hash='';out.add(u.href);if(out.size>=limit)break;
  }catch{}
 }
 return [...out];
}
