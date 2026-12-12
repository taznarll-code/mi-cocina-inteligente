// Independent source contrast. Matching an excerpt is NOT semantic price validation.
import {officialUrl} from './market-branch-flyers.mjs';
import {evidenceDigest,verifyPriceEvidence} from './market-price-evidence.mjs';
const normalize=s=>s.normalize('NFKC').replace(/\s+/g,' ').trim();
export async function contrastEvidence(o,branch,{fetcher=fetch}={}){
 const e=o?.evidence;
 if(!verifyPriceEvidence(o,e,branch)||!officialUrl(e.source,branch.store))return {status:'invalid_evidence'};
 try{
  const res=await fetcher(e.source,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{'User-Agent':'MiCocinaInteligente evidence audit','Accept':'text/plain,text/html'}});
  if(!res.ok)return {status:'source_unavailable',http:res.status};
  const type=res.headers.get('content-type')||'';
  if(!/^text\/(?:plain|html)(?:;|$)/i.test(type))return {status:'unsupported_document'};
  const reader=res.body.getReader(),decoder=new TextDecoder();let raw='',size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2000000)return {status:'document_too_large'};raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
  // Only literal text matches; HTML entities and dynamic rendering may require human review.
  const body=/^text\/html/i.test(type)?raw.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<!--[\s\S]*?-->/gi,' ').replace(/<[^>]*>/g,' '):raw;
  const match=normalize(body).includes(normalize(e.excerpt));
  return {status:match?'excerpt_found_review_required':'excerpt_not_found',documentTextSha256:evidenceDigest(raw),checkedAt:new Date().toISOString()};
 }catch{return {status:'source_unavailable'};}
}
