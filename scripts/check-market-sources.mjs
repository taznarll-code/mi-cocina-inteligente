import fs from 'node:fs';
import {extractMarketCandidates} from './market-extract.mjs';
const d=JSON.parse(fs.readFileSync(new URL('../data/supermarket-prices.json',import.meta.url),'utf8'));
const urls=[...new Set([...d.offers.map(x=>x[6]),...d.historicalOffers.map(x=>x.source),...d.productOffers.map(x=>x.source),...(d.historicalProductOffers||[]).map(x=>x.source)])];
const allowed=new Set(['www.aldi.es','www.carrefour.es','supermercado.eroski.es','www.lidl.es','www.compraonline.alcampo.es','radarsuper.com','suppy.es','cestio.es']);
const results=[],candidates=[];
async function boundedText(response){const reader=response.body?.getReader();if(!reader)return '';const decoder=new TextDecoder();let size=0,text='';try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000){await reader.cancel();return null}text+=decoder.decode(value,{stream:true})}return text+decoder.decode()}finally{reader.releaseLock()}}
for(const source of urls){
 let u;try{u=new URL(source);if(u.protocol!=='https:'||!allowed.has(u.hostname)||u.username||u.password||u.port)throw Error('source not allowed')}catch{results.push({source,status:'invalid_source'});continue}
 try{
 const response=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'MiCocinaInteligente-CatalogAudit/1.0','Accept':'text/html,application/json'}});
 let extracted=0;
 if(response.ok&&/text\/html|application\/xhtml\+xml/i.test(response.headers.get('content-type')||'')){const html=await boundedText(response);if(html!==null){const found=extractMarketCandidates(html,source,new Date().toISOString());candidates.push(...found);extracted=found.length}}
 else await response.body?.cancel();
 results.push({source,extracted,http:response.status,status:response.ok?'reachable_unverified':response.status>=300&&response.status<400?'redirect_review':response.status===429||response.status===403?'restricted':response.status===404||response.status===410?'missing':'http_error'});
 }catch{results.push({source,status:'network_error'})}
 await new Promise(resolve=>setTimeout(resolve,1500));
}
const summary={checkedAt:new Date().toISOString(),note:'HTTP accessibility only. No prices or validity verified; no catalog data changed.',counts:Object.fromEntries([...new Set(results.map(x=>x.status))].map(k=>[k,results.filter(x=>x.status===k).length])),results};
fs.mkdirSync('market-audit-output',{recursive:true});fs.writeFileSync('market-audit-output/source-health.json',JSON.stringify(summary,null,2));fs.writeFileSync('market-audit-output/price-candidates.json',JSON.stringify({note:'Unverified candidates only; not published or treated as live prices.',candidates},null,2));console.log(JSON.stringify(summary,null,2));
