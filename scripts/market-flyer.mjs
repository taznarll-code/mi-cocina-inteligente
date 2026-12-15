// Conservative extraction of single-line offers from commercial flyer text.
// Do not associate a price with a product on a different line or assume validity.
import {inferMarketFormat,normalizeCandidatePrice} from './market-extract.mjs';
import {matchMarketIngredient} from './market-match.mjs';
// Only explicit complete date ranges on the same page; never infer a year.
export function flyerValidityHint(page){
 const ranges=new Map();
 const iso=(d,m,y)=>{const s=y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0');return Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:null;};
 for(const line of String(page).split(/\r?\n/)){
  const hits=line.matchAll(/\b(?:del|desde el|vigencia:?)\s+(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})\s+(?:al|hasta el|hasta)\s+(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})(?!\d)/gi);
  for(const h of hits){const from=iso(h[1],h[2],h[3]),until=iso(h[4],h[5],h[6]);if(!from||!until||from>until)return null;ranges.set(from+'|'+until,{from,until,scope:'page_hint_only'});}
 }
 return ranges.size===1?[...ranges.values()][0]:null;
}
export function extractFlyerCandidates(text,source,observedAt,method='pdf_text'){
 const out=[],seen=new Set();
 const pages=String(text).split('\f').slice(0,20);
 for(const [i,page] of pages.entries()){
  const validityHint=flyerValidityHint(page);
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
   out.push({name,price,currency:'EUR',source,observedAt,page:i+1,method,declaredValidUntil:null,validityHint,region:null,...format,...match,unitPrice:normalizeCandidatePrice(price,format),status:'review_required'});
  }
 }
 return out.slice(0,500);
}
