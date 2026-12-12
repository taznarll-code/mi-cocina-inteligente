import {matchMarketIngredient} from './market-match.mjs';
// Conservative JSON-LD extraction. Candidates are never written to the catalog.
export function inferMarketFormat(name){
 const s=String(name).normalize('NFKC').toLowerCase().trim();
 const unknown={amount:null,basis:null,formatStatus:'unknown'};
 if(/\b(?:aprox(?:imadamente)?|variable|granel|desde|escurrido|por\s+(?:kg|kilo|litro))\b|€\s*\//i.test(s))return unknown;
 const unit='(?:kg|g|ml|cl|l|litros?|unidades|uds?\\.?|ud\\.?)';
 const n='(?:\\d+(?:[.,]\\d+)?)';
 const multipack=new RegExp('\\b(\\d+)\\s*[x×]\\s*('+n+')\\s*('+unit+')(?=$|[^a-z])','gi');
 const simple=new RegExp('\\b('+n+')\\s*('+unit+')(?=$|[^a-z])','gi');
 function convert(q,u,count){q=Number(q.replace(',','.'));u=u.replace(/\.$/,'');const map={kg:[1,'kg'],g:[.001,'kg'],ml:[.001,'l'],cl:[.01,'l'],l:[1,'l'],litro:[1,'l'],litros:[1,'l'],unidad:[1,'unidad'],unidades:[1,'unidad'],ud:[1,'unidad'],uds:[1,'unidad']};const m=map[u];if(!m||!Number.isFinite(q)||q<=0||!Number.isInteger(count)||count<=0||count>100)return unknown;const amount=Number((q*m[0]*count).toFixed(6));if(amount<=0||amount>100||(m[1]==='unidad'&&!Number.isInteger(amount)))return unknown;return {amount,basis:m[1],packCount:count,formatStatus:'inferred_from_name'}}
 const packs=[...s.matchAll(multipack)];if(packs.length){if(packs.length!==1)return unknown;const p=packs[0],rest=s.slice(0,p.index)+s.slice(p.index+p[0].length);if([...rest.matchAll(simple)].length)return unknown;return convert(p[2],p[3],Number(p[1]))}
 const hits=[...s.matchAll(simple)];if(hits.length!==1)return unknown;
 if(/\b\d+\s*[x×]/.test(s)||/\b(?:pack|lote)\s+de\s+\d+\b/.test(s)||/\d\s*[-–/]\s*\d/.test(s))return unknown;
 return convert(hits[0][1],hits[0][2],1);
}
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
    const format=inferMarketFormat(name);
    const k=JSON.stringify([name,price,valid]);if(seen.has(k))continue;seen.add(k);
    results.push({name,price,currency:'EUR',source,observedAt,declaredValidUntil:valid,region:null,...format,...matchMarketIngredient(name,format.basis),status:'review_required'});
   }
  }
  for(const y of Object.values(x))visit(y,depth+1);
 }
 for(const m of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){
  try{visit(JSON.parse(m[1]))}catch{}
 }
 return results.slice(0,500);
}
