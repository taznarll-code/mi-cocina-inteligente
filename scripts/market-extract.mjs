import {matchMarketIngredient} from './market-match.mjs';
// Conservative JSON-LD extraction. Candidates are never written to the catalog.
export function inferMarketFormat(name){
 const s=String(name).normalize('NFKC').toLowerCase().trim();
 const unknown={amount:null,basis:null,formatStatus:'unknown'};
 if(/\b(?:aprox(?:imadamente)?|variable|granel|desde|escurrido|por\s+(?:kg|kilo|litro))\b|€\s*\//i.test(s))return unknown;
 const unit='(?:kg|g|ml|cl|l|litros?|unidad(?:es)?|uds?\\.?|ud\\.?)';
 const n='(?:\\d+(?:[.,]\\d+)?)';
 const multipack=new RegExp('\\b(\\d+)\\s*[x×]\\s*('+n+')\\s*('+unit+')(?=$|[^a-z])','gi');
 const simple=new RegExp('\\b('+n+')\\s*('+unit+')(?=$|[^a-z])','gi');
 function convert(q,u,count){q=Number(q.replace(',','.'));u=u.replace(/\.$/,'');const map={kg:[1,'kg'],g:[.001,'kg'],ml:[.001,'l'],cl:[.01,'l'],l:[1,'l'],litro:[1,'l'],litros:[1,'l'],unidad:[1,'unidad'],unidades:[1,'unidad'],ud:[1,'unidad'],uds:[1,'unidad']};const m=map[u];if(!m||!Number.isFinite(q)||q<=0||!Number.isInteger(count)||count<=0||count>100)return unknown;const amount=Number((q*m[0]*count).toFixed(6));if(amount<=0||amount>100||(m[1]==='unidad'&&!Number.isInteger(amount)))return unknown;return {amount,basis:m[1],packCount:count,formatStatus:'inferred_from_name'}}
 const packs=[...s.matchAll(multipack)];if(packs.length){if(packs.length!==1)return unknown;const p=packs[0],rest=s.slice(0,p.index)+s.slice(p.index+p[0].length);if([...rest.matchAll(simple)].length)return unknown;return convert(p[2],p[3],Number(p[1]))}
 const hits=[...s.matchAll(simple)];if(hits.length!==1)return unknown;
 if(/\b\d+\s*[x×]/.test(s)||/\b(?:pack|lote)\s+de\s+\d+\b/.test(s)||/\d\s*[-–/]\s*\d/.test(s))return unknown;
 return convert(hits[0][1],hits[0][2],1);
}
// Explicit Schema.org size can establish a package format, but must never override a conflicting name.
export function resolveMarketFormat(name,size){
 const named=inferMarketFormat(name);
 if(typeof size!=='string'||!size.trim())return named;
 const label=size.trim();
 if(!/^(?:\d+\s*[x×]\s*)?\d+(?:[.,]\d+)?\s*(?:kg|g|ml|cl|l|litros?|unidad(?:es)?|uds?\.?)$/i.test(label))return named;
 const sized=inferMarketFormat(label);
 if(!sized.amount)return named;
 if(named.amount!==null)return named.amount===sized.amount&&named.basis===sized.basis?named:{amount:null,basis:null,formatStatus:'conflicting_size'};
 if(/\d|(?:aprox|variable|granel|escurrido|desde|pack|lote|por\s+(?:kg|kilo|litro))/i.test(name))return named;
 return {...sized,formatStatus:'explicit_schema_size'};
}
export function normalizeCandidatePrice(price,format){
 if(!Number.isFinite(price)||price<=0||!format||!['kg','l','unidad'].includes(format.basis)||!Number.isFinite(format.amount)||format.amount<=0||(format.basis==='unidad'&&!Number.isInteger(format.amount)))return null;
 const value=price/format.amount;
 return Number.isFinite(value)?Number(value.toFixed(6)):null;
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
    const format=resolveMarketFormat(name,x.size);
    const k=JSON.stringify([name,price,valid,format.amount,format.basis]);if(seen.has(k))continue;seen.add(k);
    results.push({name,price,currency:'EUR',source,observedAt,declaredValidUntil:valid,region:null,...format,unitPrice:normalizeCandidatePrice(price,format),...matchMarketIngredient(name,format.basis),status:'review_required'});
   }
  }
  for(const y of Object.values(x))visit(y,depth+1);
 }
 for(const m of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){
  try{visit(JSON.parse(m[1]))}catch{}
 }
 // Schema.org microdata: only a single explicitly scoped product and offer.
 // Reject nested product/offer scopes, ambiguous prices and non-EUR currency.
 for(const m of html.matchAll(/<(div|article|section)\b[^>]*\bitemscope\b[^>]*>/gi)){
  const tag=m[0];if(!/\bitemtype\s*=\s*["']https?:\/\/schema\.org\/Product["']/i.test(tag))continue;
  const tail=html.slice(m.index+tag.length);
  const end=tail.search(new RegExp('</'+m[1]+'\\s*>','i'));
  if(end<0||end>30000)continue;
  const block=tail.slice(0,end);
  if(/<(?:div|article|section)\b/i.test(block))continue;
  const scopes=[...block.matchAll(/<[^>]*\bitemscope\b[^>]*>/gi)];
  if(scopes.length!==1||!/\bitemtype\s*=\s*["']https?:\/\/schema\.org\/Offer["']/i.test(scopes[0][0]))continue;
  const offerTag=scopes[0][0], offerStart=scopes[0].index;
  const offerName=offerTag.match(/^<([a-z][\w-]*)/i)?.[1];if(!offerName)continue;
  const offerTail=block.slice(offerStart+offerTag.length);
  const offerEnd=offerTail.search(new RegExp('</'+offerName+'\\s*>','i'));if(offerEnd<0)continue;
  const offer=offerTail.slice(0,offerEnd);
  function prop(fragment,key){
   const tags=[...fragment.matchAll(/<meta\b[^>]*>/gi)].map(x=>x[0]).filter(t=>new RegExp('\\bitemprop\\s*=\\s*["\\x27]'+key+'["\\x27]','i').test(t));
   if(tags.length!==1)return null;
   return tags[0].match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i)?.slice(1).find(x=>x!==undefined)??null;
  }
  const name=prop(block.slice(0,offerStart),'name'), price=prop(offer,'price'), currency=prop(offer,'priceCurrency');
  if(!name||/[<&]/.test(name)||!price||currency!=='EUR')continue;
  visit({'@type':'Product',name,offers:{'@type':'Offer',price,priceCurrency:currency,priceValidUntil:prop(offer,'priceValidUntil')}});
 }
 return results.slice(0,500);
}
