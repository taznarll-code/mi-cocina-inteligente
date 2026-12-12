// Discover bounded, same-origin product links only. No login, checkout or search crawling.
export function discoverMarketLinks(html,source,limit=8){
 const base=new URL(source),found=new Set();
 if(base.protocol!=='https:')return [];
 for(const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi)){
  try{
   const u=new URL((m[1]??m[2]).replace(/&amp;/g,'&'),base);
   if(u.origin!==base.origin||u.username||u.password||u.search||u.pathname===base.pathname)continue;
   if(!/\.pdf$/i.test(u.pathname)&&!/(?:\/(?:producto|productos|product|products|p|producto-detalle)\/[^/]+|\/[^/]+\/p|\/[^/]+\/R-\d+)\/?$/i.test(u.pathname))continue;
   if(/\/(?:login|account|checkout|cart|basket|registro|carrito|pedido|contacto)(?:\/|$)/i.test(u.pathname))continue;
   u.hash='';found.add(u.href);if(found.size>=limit)break;
  }catch{}
 }
 return [...found];
}
export function buildMarketBacklog(targets,stores,candidates){
 const index=new Map();
 for(const c of candidates){if(!c.store||!c.ingredient||!c.basis||!Number.isFinite(c.amount)||c.amount<=0)continue;const k=JSON.stringify([c.ingredient,c.basis,c.store]);index.set(k,(index.get(k)||0)+1)}
 return targets.flatMap(t=>stores.map(store=>({...t,store,candidateCount:index.get(JSON.stringify([t.ingredient,t.basis,store]))||0}))).filter(t=>t.candidateCount===0).sort((a,b)=>b.recipes-a.recipes||a.store.localeCompare(b.store));
}
