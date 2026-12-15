// Conservative extraction of single-line offers from commercial flyer text.
// Do not associate a price with a product on a different line or assume validity.
import {inferMarketFormat,normalizeCandidatePrice} from './market-extract.mjs';
import {matchMarketIngredient} from './market-match.mjs';
export function extractFlyerCandidates(text,source,observedAt,method='pdf_text'){
 const out=[],seen=new Set();
 const pages=String(text).split('\f').slice(0,20);
 for(const [i,page] of pages.entries()){
  for(const raw of page.split(/\r?\n/)){
   const line=raw.trim().replace(/\s+/g,' ');
   if(line.length<5||line.length>220)continue;
   if(/(?:€\s*\/|\b(?:por kg|por kilo|por litro|desde|segunda unidad|ahorra|descuento|antes|precio anterior|socio|club|2x1|3x2)\b|%)/i.test(line))continue;
   const hit=line.match(/^(.+?)\s+(\d{1,4}[,.]\d{2})\s*€$/)||line.match(/^(.+?)\s+€\s*(\d{1,4}[,.]\d{2})$/);
   if(!hit)continue;
   const name=hit[1],price=Number(hit[2].replace(',','.'));
   if(!Number.isFinite(price)||price<=0||price>1000||/\d[,.]\d{2}\s*€/.test(name))continue;
   const format=inferMarketFormat(name);
   const match=matchMarketIngredient(name,format.basis);
   if(!match.ingredient||!format.amount)continue;
   const k=JSON.stringify([i,name,price]);if(seen.has(k))continue;seen.add(k);
   out.push({name,price,currency:'EUR',source,observedAt,page:i+1,method,declaredValidUntil:null,region:null,...format,...match,unitPrice:normalizeCandidatePrice(price,format),status:'review_required'});
  }
 }
 return out.slice(0,500);
}
