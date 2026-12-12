// Conservative JSON-LD extraction. Candidates are never written to the catalog.
export function extractMarketCandidates(html,source,observedAt){
 const results=[],seen=new Set();
 function visit(x,depth=0){
  if(!x||typeof x!=='object'||depth>35)return;
  if(Array.isArray(x)){for(const y of x)visit(y,depth+1);return}
  if([x['@type']].flat().includes('Product')&&typeof x.name==='string'){
   for(const o of [x.offers].flat()){
    if(!o||![o['@type']].flat().includes('Offer')||o.priceCurrency!=='EUR')continue;
    if(!['number','string'].includes(typeof o.price)||!/^\d+(?:\.\d{1,2})?$/.test(String(o.price)))continue;
    const price=Number(o.price);if(!Number.isFinite(price)||price<=0||price>10000)continue;
    const name=x.name.trim().slice(0,200);if(!name)continue;
    const raw=String(o.priceValidUntil||'');
    const valid=/^\d{4}-\d{2}-\d{2}$/.test(raw)&&!Number.isNaN(Date.parse(raw))&&new Date(raw).toISOString().slice(0,10)===raw?raw:null;
    const k=JSON.stringify([name,price,valid]);if(seen.has(k))continue;seen.add(k);
    results.push({name,price,currency:'EUR',source,observedAt,declaredValidUntil:valid,region:null,amount:null,basis:null,status:'review_required'});
   }
  }
  for(const y of Object.values(x))visit(y,depth+1);
 }
 for(const m of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){
  try{visit(JSON.parse(m[1]))}catch{}
 }
 return results.slice(0,500);
}
