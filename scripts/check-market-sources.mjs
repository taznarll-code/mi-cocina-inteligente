import {reviewCandidate,candidateForManualQueue,rankManualCandidates,contrastManualCandidates} from './market-candidate-review.mjs';
import {collectOpenPrices} from './market-open-prices.mjs';
import {searchMarketLinks} from './market-search.mjs';
import {extractFlyerCandidates} from './market-flyer.mjs';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {discoverMarketLinks,discoverPromoImages,buildMarketBacklog} from './market-discovery.mjs';
import fs from 'node:fs';
import {extractMarketCandidates} from './market-extract.mjs';
const d=JSON.parse(fs.readFileSync(new URL('../data/supermarket-prices.json',import.meta.url),'utf8'));
const urls=[...new Set([...d.offers.map(x=>x[6]),...d.historicalOffers.map(x=>x.source),...d.productOffers.map(x=>x.source),...(d.historicalProductOffers||[]).map(x=>x.source)])];
for(const seed of ['https://radarsuper.com/mercadona','https://radarsuper.com/mercadona/c/arroz-118','https://radarsuper.com/m/islas-baleares/palma','https://www.aldi.es/folleto/semanal-50-2026.html'])if(!urls.includes(seed))urls.push(seed);
const allowed=new Set(['tienda.mercadona.es','www.aldi.es','www.carrefour.es','supermercado.eroski.es','www.lidl.es','www.compraonline.alcampo.es','radarsuper.com','suppy.es','cestio.es']);
const official=new Set(['tienda.mercadona.es','www.aldi.es','www.carrefour.es','supermercado.eroski.es','www.lidl.es','www.compraonline.alcampo.es']);
const chainByHost={'tienda.mercadona.es':'Mercadona','www.aldi.es':'Aldi','www.carrefour.es':'Carrefour','supermercado.eroski.es':'Eroski','www.lidl.es':'Lidl','www.compraonline.alcampo.es':'Alcampo'};
// Regional official sources: discovery only, never infer local price validity.
const regionalSources=[
 ['Agromart','https://agromart.es/es/ofertas-en-mallorca/'],
 ['Hiper Centro','https://www.hipercentro.com/?lang=es'],
 ['Froiz','https://froiz.es/'],
 ['Bonpreu / Esclat','https://www.compraonline.bonpreuesclat.cat/promotions'],
 ['Consum','https://tienda.consum.es/es/c/ofertas-supermercado/99999'],
 ['Gadis','https://www.gadis.es/oportunigadis'],
 ['Ahorramás','https://www.ahorramas.com/ofertas/'],
 ['HiperDino','https://www.hiperdino.es/'],
 ['BM','https://www.bmsupermercados.es/folleto-ofertas-norte.htm'],
 ["DIA","https://www.dia.es/ofertas"],
 ["Caprabo","https://www.caprabo.com/es/ofertas-y-promociones/ofertas/index.html?strid=7690&tk=0"],
 ["Covirán","https://www.coviran.es/"],
 ["SPAR","https://spar.es/supermercados-spar/"],
 ["MAS","https://www.supermercadosmas.com/ofertas/todas-ofertas/"],
 ["Lupa","https://www.lupa.com/index.php/folletos"],
 ["Plusfresc","https://www.plusfresc.cat/ofertes/"],
 ["Condis","https://www.condis.es/"],
 ["Family Cash","https://www.familycash.es/"],
 ["Alimerka","https://www.alimerka.es/area-cliente/localizador-de-supermercados/"]
];
for(const [store,source] of regionalSources){
 const host=new URL(source).hostname;
 allowed.add(host);official.add(host);chainByHost[host]=store;
 if(!urls.includes(source))urls.push(source);
}
// Verified public DIA food category entry points; prices still require territorial review.
const diaCategorySeeds=['https://www.dia.es/arroz-pastas-y-legumbres/arroz/c/L2042','https://www.dia.es/arroz-pastas-y-legumbres/c/L106','https://www.dia.es/aceites-salsas-y-especias/aceites/c/L2046','https://www.dia.es/huevos-leche-y-mantequilla/leche/c/L2051','https://www.dia.es/huevos-leche-y-mantequilla/huevos/c/L2055'];
for(const seed of diaCategorySeeds)if(!urls.includes(seed))urls.push(seed);
const mallorcaSeeds=['https://www.eroski.es/localizador-de-tiendas/supermercado/baleares/palma/eroskicenter-son-moix/','https://www.eroski.es/localizador-de-tiendas/supermercado/baleares/palma/eroskicity-indioteria/','https://agromart.es/ofertes-a-mallorca/','https://www.hipercentro.com/tiendas/?lang=es'];
allowed.add('www.eroski.es');official.add('www.eroski.es');chainByHost['www.eroski.es']='Eroski';
for(const seed of mallorcaSeeds)if(!urls.includes(seed))urls.push(seed);
// Read the maintained discovery queue; never grant new hosts automatic trust.
const configured=JSON.parse(fs.readFileSync(new URL('../data/market-refresh-sources.json',import.meta.url),'utf8'));
const configuredSeeds=[];
for(const entry of configured.sources||[]){
 try{const u=new URL(entry.url);if(u.protocol!=='https:'||u.username||u.password||u.port||!official.has(u.hostname)||chainByHost[u.hostname]!==entry.store)continue;
 if(!configuredSeeds.includes(u.href))configuredSeeds.push(u.href);
 if(!urls.includes(u.href))urls.push(u.href);
 }catch{}
}
const coverage=JSON.parse(fs.readFileSync(new URL('../data/recipe-market-coverage.json',import.meta.url),'utf8'));
const targets=coverage.rows.map(r=>({ingredient:r.ingredient,basis:r.basis,recipes:r.recipes}));
const priorityByIngredient=new Map(targets.map(t=>[String(t.ingredient).trim().toLocaleLowerCase('es'),t.recipes]));
const seedPriority=new Map((configured.sources||[]).filter(s=>configuredSeeds.includes(s.url)).map(s=>[s.url,Math.max(0,...(Array.isArray(s.targets)?s.targets:[]).map(t=>priorityByIngredient.get(String(t).trim().toLocaleLowerCase('es'))||0))]));
const search=await searchMarketLinks(targets,{enabled:process.env.MARKET_SEARCH_ENABLED==='true',key:process.env.BRAVE_SEARCH_API_KEY||''});
for(const link of search.links)if(!urls.includes(link))urls.push(link);
const results=[],candidates=[];
const blockedHosts=new Set(),queued=new Set(urls),discovered=new Set();
const discoveryBudget=60;
const perHostDiscovery=new Map();
function commercialDiscoveryLink(link){
 const u=new URL(link),p=decodeURIComponent(u.pathname).toLowerCase();
 if(/(?:privacidad|sostenibilidad|derecho-de-acceso|pdflegal|cookies|aviso-legal|juguetes|limpieza-y-hogar|chocolates-y-golosinas|ico_ofertas|picto-|folletos_(?:blanco|gris))/.test(p))return false;
 if(/\.(?:png|jpe?g|webp)$/i.test(p)&&/(?:banner|cabecera|logo|icono)/.test(p)&&!/page-\d+/.test(p))return false;
 return true;
}
const relevantRadarLink=link=>{
 const u=new URL(link);
 if(u.hostname!=='radarsuper.com')return true;
 if(!/^\/mercadona\/p\//.test(u.pathname))return false;
 return /(?:patata|tomate|cebolla|pepino|pimiento|arroz|leche|huevo|aceite|ajo|zanahoria|pollo|merluza|salmon|lenteja|garbanzo|pasta|macarron|harina|azucar|yogur|manzana|platano|naranja|calabacin|berenjena|brocoli|queso|pan|agua)/i.test(u.pathname);
};
const referenceStore=u=>chainByHost[u.hostname]||(u.hostname==='radarsuper.com'&&/^\/mercadona\/p\//.test(u.pathname)?'Mercadona':null);
let ocrPagesRemaining=12;
let imageOcrRemaining=8;
const hostOf=s=>{try{return new URL(s).hostname}catch{return ''}};
urls.sort((a,b)=>Number(mallorcaSeeds.includes(b))-Number(mallorcaSeeds.includes(a))||Number(configuredSeeds.includes(b))-Number(configuredSeeds.includes(a))||(seedPriority.get(b)||0)-(seedPriority.get(a)||0)||Number(diaCategorySeeds.includes(b))-Number(diaCategorySeeds.includes(a))||Number(official.has(hostOf(b)))-Number(official.has(hostOf(a))));

async function boundedText(response){const reader=response.body?.getReader();if(!reader)return '';const decoder=new TextDecoder();let size=0,text='';try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000){await reader.cancel();return null}text+=decoder.decode(value,{stream:true})}return text+decoder.decode()}finally{reader.releaseLock()}}
async function readFlyer(response,source){
 const reader=response.body?.getReader();if(!reader)return [];let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>12_000_000){await reader.cancel();return []}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=Buffer.concat(chunks);if(bytes.subarray(0,5).toString()!=='%PDF-')return [];
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'market-flyer-'));try{
 const file=path.join(dir,'flyer.pdf');fs.writeFileSync(file,bytes);
 const text=execFileSync('pdftotext',['-f','1','-l','10','-layout',file,'-'],{encoding:'utf8',timeout:15000,maxBuffer:2_000_000});
 const observedAt=new Date().toISOString(), found=extractFlyerCandidates(text,source,observedAt);
 // OCR only for pages without useful selectable text, never override text results.
 const pages=text.split('\f');if(pages.at(-1)==='')pages.pop();
 for(let i=0;i<Math.min(pages.length,10)&&ocrPagesRemaining>0;i++){
  if(pages[i].replace(/\s/g,'').length>=60)continue;
  ocrPagesRemaining--;
  const prefix=path.join(dir,'ocr-'+(i+1));
  try{
   execFileSync('pdftoppm',['-f',String(i+1),'-l',String(i+1),'-scale-to','1800','-gray','-png','-singlefile',file,prefix],{timeout:15000,maxBuffer:1000000,stdio:'ignore'});
   const recognized=execFileSync('tesseract',[prefix+'.png','stdout','-l','spa+eng','--psm','11'],{encoding:'utf8',timeout:20000,maxBuffer:1000000,env:{...process.env,OMP_THREAD_LIMIT:'1'}});
   found.push(...extractFlyerCandidates(recognized,source,observedAt,'pdf_ocr').map(x=>({...x,page:i+1})));
  }catch(e){console.warn('OCR page unavailable:',source,i+1,e.code||'processing_error')}
 }
 return found;
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
async function readPromoImage(response,source){
 if(imageOcrRemaining<=0){await response.body?.cancel();return []}
 imageOcrRemaining--;
 const reader=response.body?.getReader();if(!reader)return [];let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>5_000_000){await reader.cancel();return []}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=Buffer.concat(chunks);
 const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,webp=bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
 if(!png&&!jpeg&&!webp)return [];
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'market-image-'));try{
 const file=path.join(dir,png?'offer.png':jpeg?'offer.jpg':'offer.webp');fs.writeFileSync(file,bytes);
 const recognized=execFileSync('tesseract',[file,'stdout','-l','spa+eng','--psm','11'],{encoding:'utf8',timeout:20000,maxBuffer:1000000,env:{...process.env,OMP_THREAD_LIMIT:'1'}});
 return extractFlyerCandidates(recognized,source,new Date().toISOString(),'image_ocr').map(x=>({...x,page:null}));
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
for(const source of urls){
 let u;try{u=new URL(source);if(u.protocol!=='https:'||!allowed.has(u.hostname)||u.username||u.password||u.port)throw Error('source not allowed')}catch{results.push({source,status:'invalid_source'});continue}
 if(blockedHosts.has(u.hostname)){results.push({source,status:'host_paused'});continue}
 try{
 const response=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'MiCocinaInteligente-CatalogAudit/1.0','Accept':'text/html,application/json,application/pdf,image/png,image/jpeg,image/webp'}});
 if(response.status===429||response.status===403)blockedHosts.add(u.hostname);
 let extracted=0;
 if(response.ok&&/text\/html|application\/xhtml\+xml/i.test(response.headers.get('content-type')||'')){const html=await boundedText(response);if(html!==null){const found=extractMarketCandidates(html,source,new Date().toISOString());candidates.push(...found.map(x=>({...x,sourceType:official.has(u.hostname)?'official':'third_party',store:referenceStore(u)})));extracted=found.length;if(!discovered.has(source)&&(official.has(u.hostname)||u.hostname==='radarsuper.com')){for(const link of [...discoverMarketLinks(html,source),...discoverPromoImages(html,source)]){if(discovered.size>=discoveryBudget)break;if(!relevantRadarLink(link)||!commercialDiscoveryLink(link))continue;const host=new URL(link).hostname;if((perHostDiscovery.get(host)||0)>=10)continue;if(!queued.has(link)){perHostDiscovery.set(host,(perHostDiscovery.get(host)||0)+1);queued.add(link);discovered.add(link);urls.push(link)}}}}}
 else if(response.ok&&official.has(u.hostname)&&/application\/pdf/i.test(response.headers.get('content-type')||'')){const found=await readFlyer(response,source);candidates.push(...found.map(x=>({...x,sourceType:'official_flyer',store:chainByHost[u.hostname]||null})));extracted=found.length}
 else if(response.ok&&official.has(u.hostname)&&/^image\/(?:png|jpeg|webp)(?:;|$)/i.test(response.headers.get('content-type')||'')){const found=await readPromoImage(response,source);candidates.push(...found.map(x=>({...x,sourceType:'official_promo_image',store:chainByHost[u.hostname]||null})));extracted=found.length}
 else await response.body?.cancel();
 results.push({source,extracted,http:response.status,status:response.ok?'reachable_unverified':response.status>=300&&response.status<400?'redirect_review':response.status===429||response.status===403?'restricted':response.status===404||response.status===410?'missing':'http_error'});
 }catch{results.push({source,status:'network_error'})}
 await new Promise(resolve=>setTimeout(resolve,1500));
}
const openPrices=await collectOpenPrices();
// Review gate: no extracted candidate is automatically published.
const today=new Date().toISOString().slice(0,10);
const targetKeys=new Set(targets.map(t=>JSON.stringify([t.ingredient,t.basis])));
const reviewed=candidates.map(c=>reviewCandidate(c,today,targetKeys));
// Prioritize review without promoting unverified prices to the public catalog.
const frequency=new Map(targets.map(t=>[JSON.stringify([t.ingredient,t.basis]),t.recipes]));
const pendingReview=reviewed.filter(c=>candidateForManualQueue(c,targetKeys));
const grouped=new Map();
for(const c of pendingReview){
 const id=JSON.stringify([c.store,c.source,c.name,c.amount,c.basis]);
 if(!grouped.has(id))grouped.set(id,[]);
 grouped.get(id).push(c);
}
const reviewQueue=rankManualCandidates(contrastManualCandidates([...grouped.values()].map(group=>{
 const c=group[0],conflict=new Set(group.map(x=>JSON.stringify([x.price,x.declaredValidUntil,x.declaredValidFrom??null,x.region??null]))).size>1;
 return {...c,recipesAffected:frequency.get(JSON.stringify([c.ingredient,c.basis]))||0,conflict,reviewReasons:[...new Set([...group.flatMap(x=>x.reviewReasons),...(conflict?['conflicting_observations']:[])])],reviewStatus:'manual_confirmation_required'};
}),reviewed,today),coverage.rows,today);
const reviewCounts=Object.fromEntries([...new Set(reviewed.flatMap(c=>c.reviewReasons))].map(k=>[k,reviewed.filter(c=>c.reviewReasons.includes(k)).length]));
const unresolved=targets.map(t=>({...t,candidateCount:candidates.filter(c=>c.ingredient===t.ingredient&&c.basis===t.basis).length})).filter(t=>t.candidateCount===0).sort((a,b)=>b.recipes-a.recipes);
const perStore=buildMarketBacklog(targets,['Mercadona','Aldi','Lidl','Carrefour','Eroski','Alcampo',...regionalSources.map(x=>x[0])],candidates);
const summary={candidateReview:{total:reviewed.length,queued:reviewQueue.length,crossSourceAgreements:reviewQueue.filter(c=>c.crossSource.status==='agreement_review').length,crossSourceDifferences:reviewQueue.filter(c=>c.crossSource.status==='price_difference_review').length,gapCandidates:reviewQueue.filter(c=>c.coverageGap).length,datedCandidates:reviewQueue.filter(c=>c.datedCandidate).length,eligible:reviewed.filter(c=>!c.reviewReasons.length).length,reasons:reviewCounts},openPrices:{status:openPrices.status,pages:openPrices.pages,observations:openPrices.observations.length},externalSearch:{status:search.status,attempts:search.attempts,links:search.links.length},configuredOfficialSeeds:configuredSeeds.length,discoveredLinks:discovered.size,unresolvedStoreTargets:perStore.length,unresolvedTargets:unresolved.length,checkedAt:new Date().toISOString(),note:'HTTP accessibility only. No prices or validity verified; no catalog data changed.',counts:Object.fromEntries([...new Set(results.map(x=>x.status))].map(k=>[k,results.filter(x=>x.status===k).length])),results};
fs.mkdirSync('market-audit-output',{recursive:true});fs.writeFileSync('market-audit-output/open-prices-observations.json',JSON.stringify(openPrices,null,2));
fs.writeFileSync('market-audit-output/source-health.json',JSON.stringify(summary,null,2));fs.writeFileSync('market-audit-output/price-candidates.json',JSON.stringify({note:'Unverified candidates only; not published or treated as live prices.',candidates:reviewed},null,2));fs.writeFileSync('market-audit-output/priority-review.json',JSON.stringify({note:'Review queue only; no automatic publication or local price confirmation.',total:reviewQueue.length,candidates:reviewQueue},null,2));fs.writeFileSync('market-audit-output/search-backlog.json',JSON.stringify({note:'Missing candidates are reconsidered on every scheduled run. Candidate presence does not establish a verified price.',unresolved,perStore},null,2));console.log(JSON.stringify(summary,null,2));
