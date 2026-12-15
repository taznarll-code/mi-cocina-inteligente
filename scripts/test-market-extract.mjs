import {normalizeOpenPrice,spanishPostalTerritory,collectOpenPrices,openPriceZones} from './market-open-prices.mjs';
import {searchTargets,filterSearchLinks,searchMarketLinks} from './market-search.mjs';
import {extractFlyerCandidates} from './market-flyer.mjs';
import {discoverMarketLinks,discoverPromoImages,buildMarketBacklog} from './market-discovery.mjs';
import fs from 'node:fs';
import {matchMarketIngredient} from './market-match.mjs';
import assert from 'node:assert/strict';
import {extractMarketCandidates,inferMarketFormat,normalizeCandidatePrice} from './market-extract.mjs';
const html=x=>'<script type="application/ld+json">'+JSON.stringify(x)+'</script>';
const p={'@type':'Product',name:'Patatas 1 kg',offers:{'@type':'Offer',price:'1.99',priceCurrency:'EUR',priceValidUntil:'2026-12-20'}};
const extract=x=>extractMarketCandidates(html(x),'https://example.test','2026-12-12T00:00:00Z');
assert.equal(extract({'@graph':[p,p]}).length,1);
assert.equal(extract(p)[0].price,1.99);
assert.equal(extract(p)[0].amount,1);
assert.equal(extract(p)[0].status,'review_required');
assert.equal(extract({...p,offers:{...p.offers,priceCurrency:'USD'}}).length,0);
assert.equal(extract({...p,offers:{...p.offers,price:'0'}}).length,0);
assert.equal(extract({...p,offers:{...p.offers,priceValidUntil:'2026-02-31'}})[0].declaredValidUntil,null);
assert.equal(extractMarketCandidates('<script type="application/ld+json">broken</script>','x','y').length,0);
console.log('Market extraction tests passed');
for(const [name,amount,basis] of [['Leche 6 x 1 l',6,'l'],['Ajo 250 g',0.25,'kg'],['Huevos 12 unidades',12,'unidad'],['Aceite 750 ml',0.75,'l'],['Agua 1,5 litros',1.5,'l'],['Patata granel 1 kg',null,null],['Pollo 1 kg aprox',null,null],['Atún 3 x 80 g escurrido 52 g',null,null],['Pack de 6 leche 1 l',null,null],['Producto 500 g / 1 kg',null,null]]){const f=inferMarketFormat(name);assert.equal(f.amount,amount,name);assert.equal(f.basis,basis,name)}

assert.equal(extract(p)[0].ingredient,'Patata');
assert.equal(extract({...p,name:'Patatas fritas 1 kg'})[0].ingredient,null);
assert.equal(extract({...p,name:'Arroz cocido 250 g'})[0].ingredient,'Arroz cocido');

for(const [name,basis,expected] of [["Tomate pera 1 kg","kg","Tomate"],["Tomate de ramellet 1 kg","kg","Tomate de ramellet"],["Patata baby 1 kg","kg","Patata pequeña"],["Pimiento rojo 500 g","kg","Pimiento rojo"],["Fideos de arroz 500 g","kg","Fideos de arroz"],["Leche de coco 1 l","l","Leche de coco"],["Leche evaporada 1 l","l","Leche evaporada"],["Mantequilla de cacahuete 500 g","kg","Crema de cacahuete"],["Limones 4 unidades","unidad","Limón"],["Macarrones con tomate 500 g","kg",null],["Queso parmesano rallado 200 g","kg","Queso parmesano"],["Pechuga de pollo empanada 500 g","kg",null],["Salmón ahumado 200 g","kg",null],["Merluza congelada 1 kg","kg","Merluza"],["Leche entera 1 l","l","Leche"],["Lentejas cocidas 400 g","kg","Lenteja cocida"],["Aceite de girasol 1 l","l","Aceite de girasol"],["Yogur natural azucarado 500 g","kg",null]]){assert.equal(matchMarketIngredient(name,basis).ingredient,expected,name)}

const coverage=JSON.parse(fs.readFileSync(new URL('../data/recipe-market-coverage.json',import.meta.url),'utf8'));
for(const row of coverage.rows)assert.equal(matchMarketIngredient(row.ingredient,row.basis).ingredient,row.ingredient,row.ingredient+' '+row.basis);
console.log('All canonical ingredient targets passed: '+coverage.rows.length);

assert.equal(JSON.stringify(discoverMarketLinks('<a href="/producto/leche">a</a><a href="https://evil.test/producto/a">b</a><a href="/producto/patata?x=1">c</a><a href="/cart/producto/a">d</a><a href="/producto/leche#x">e</a>','https://example.test/catalogo')),JSON.stringify(['https://example.test/producto/leche']));
assert.equal(buildMarketBacklog([{ingredient:'Leche',basis:'l',recipes:5}],['Aldi','Lidl'],[{ingredient:'Leche',basis:'l',store:'Aldi',amount:1}])[0].store,'Lidl');
assert.equal(buildMarketBacklog(coverage.rows,['Mercadona','Aldi','Lidl','Carrefour','Eroski','Alcampo'],[]).length,870);

const flyer=extractFlyerCandidates('Patatas 1 kg 1,99 €\nLeche entera 1 l 1,05 €\nPatata 1 kg desde 1,00 €\nTomate 1 kg\n2,00 €\fHuevos 12 unidades 2,50 €','https://example.test/folleto.pdf','2026-12-12');
assert.equal(flyer.length,3);assert.equal(flyer[2].page,2);assert.equal(flyer[0].declaredValidUntil,null);assert.equal(flyer[0].status,'review_required');

assert.equal(JSON.stringify(discoverPromoImages('<img src="/ofertas/semanal.jpg"><img src="/logo-ofertas.png"><img src="https://other.test/oferta.png"><img src="/foto.jpg" alt="Folleto semanal">','https://example.test/catalogo')),JSON.stringify(['https://example.test/ofertas/semanal.jpg','https://example.test/foto.jpg']));
assert.equal(extractFlyerCandidates('Patatas 1 kg 1,99 €','https://example.test/oferta.jpg','2026-12-12','image_ocr')[0].method,'image_ocr');

assert.equal(searchTargets(coverage.rows,0).length,6);
assert.equal(searchTargets(coverage.rows,0)[0].ingredient,'Aceite de oliva');
assert.equal(JSON.stringify(filterSearchLinks([{url:'https://www.aldi.es/producto/a'},{url:'http://www.aldi.es/producto/b'},{url:'https://evil.test/producto/a'}],'www.aldi.es')),JSON.stringify(['https://www.aldi.es/producto/a']));
assert.equal((await searchMarketLinks(coverage.rows,{enabled:false,fetcher:()=>{throw Error('must not fetch')}})).attempts,0);

const externalPrice={id:123,currency:'EUR',duplicate_of:null,price_is_discounted:false,price_per:'UNIT',price:1.99,date:'2026-12-10',location:{type:'OSM',osm_address_country_code:'es',osm_address_postcode:'07001',osm_brand:'Mercadona'},product:{product_name:'Patatas 1 kg'}};
assert.equal(normalizeOpenPrice(externalPrice,'2026-12-12').ingredient,'Patata');
assert.equal(normalizeOpenPrice(externalPrice,'2026-12-12').status,'external_observation_review');
assert.equal(normalizeOpenPrice({...externalPrice,location:{...externalPrice.location,osm_address_postcode:'28001'}},'2026-12-12').territory.province,'Madrid');
assert.equal(normalizeOpenPrice({...externalPrice,date:'2026-01-01'},'2026-12-12'),null);
assert.equal(normalizeOpenPrice({...externalPrice,price_is_discounted:true},'2026-12-12'),null);

const micro=(currency='EUR',extra='')=>'<article itemscope itemtype="https://schema.org/Product"><meta itemprop="name" content="Patatas 1 kg"><span itemprop="offers" itemscope itemtype="https://schema.org/Offer"><meta itemprop="price" content="1.99"><meta itemprop="priceCurrency" content="'+currency+'">'+extra+'</span></article>';
const readMicro=s=>extractMarketCandidates(s,'https://example.test','2026-12-12T00:00:00Z');
assert.equal(readMicro(micro()).length,1);
assert.equal(readMicro(micro())[0].ingredient,'Patata');
assert.equal(readMicro(micro())[0].status,'review_required');
assert.equal(readMicro(micro('USD')).length,0);
assert.equal(readMicro(micro('EUR','<meta itemprop="price" content="2.99">')).length,0);
console.log('Microdata extraction tests passed');

for(const [name,price,expected] of [['Patatas 3 kg',3.90,1.3],['Aceite 750 ml',4.50,6],['Leche 6 x 1 l',5.76,.96],['Huevos 12 ud.',3,.25],['Arroz 500 g',.85,1.7],['Tomate pieza',.5,null],['Patata granel 1 kg',1.2,null],['Agua 1 unidad',1,1]])assert.equal(normalizeCandidatePrice(price,inferMarketFormat(name)),expected,name);
assert.equal(normalizeCandidatePrice(-1,{amount:1,basis:'kg'}),null);
assert.equal(normalizeCandidatePrice(1,{amount:0,basis:'kg'}),null);
assert.equal(normalizeCandidatePrice(1,{amount:1.5,basis:'unidad'}),null);
assert.equal(extract(p)[0].unitPrice,1.99);
console.log('Unit price normalization tests passed');

for(const [postal,province] of [['07001','Illes Balears'],['28001','Madrid'],['08001','Barcelona'],['35001','Las Palmas'],['38001','Santa Cruz de Tenerife'],['51001','Ceuta'],['52001','Melilla']])assert.equal(spanishPostalTerritory(postal).province,province);
for(const postal of ['00000','53001','1234','abcde'])assert.equal(spanishPostalTerritory(postal),null);
assert.equal(normalizeOpenPrice({...externalPrice,location:{...externalPrice.location,osm_address_country_code:'PT'}},'2026-12-12'),null);
console.log('PASS: Spanish territorial classification and country boundary');

assert.equal(openPriceZones.length,15);
const nationwideDays=new Set();
for(let day=0;day<5;day++){
 const result=await collectOpenPrices({now:new Date(Date.UTC(2026,11,12+day)),pause:async()=>{},fetcher:async()=>({ok:true,json:async()=>({items:[externalPrice],pages:1})})});
 assert.equal(result.requests,3);assert.equal(result.zones.length,3);assert.ok(result.observations.length<=1);
 result.zones.forEach(z=>nationwideDays.add(z.name));
}
assert.equal(nationwideDays.size,15);
const restricted=await collectOpenPrices({pause:async()=>{},fetcher:async()=>({ok:false,status:429})});
assert.equal(restricted.requests,1);assert.equal(restricted.status,'restricted');
assert.equal(normalizeOpenPrice({...externalPrice,location:{...externalPrice.location,osm_brand:'Covirán'}},'2026-12-12').store,'Covirán');
console.log('PASS: nationwide rotation, bounded requests, deduplication and rate limit stop');

const {mergeMarketMemory}=await import('./market-memory.mjs');
const historic=normalizeOpenPrice(externalPrice,'2026-12-12');
const another={...historic,id:124,price:2.1};
const base={schema:1,observations:[historic]};
const merged=mergeMarketMemory(base,{observations:[historic,another]},'2026-12-12T00:00:00Z');
assert.equal(merged.observations.length,2);
assert.equal(mergeMarketMemory(merged,{observations:[]}).observations.length,2);
assert.equal(mergeMarketMemory(merged,{observations:[another]}).observations.length,2);
assert.throws(()=>mergeMarketMemory(base,{observations:[{...historic,territory:{...historic.territory,country:'PT'}}]}));
assert.throws(()=>mergeMarketMemory(base,{observations:[{...historic,territory:{...historic.territory,currentPriceConfirmed:true}}]}));
assert.throws(()=>mergeMarketMemory({schema:2,observations:[]},{observations:[]}));
console.log('PASS: cumulative history, empty audit safety, duplicate and invalid observation rejection');

const {marketHistoricalChanges}=await import('./market-memory.mjs');
const identified=normalizeOpenPrice({...externalPrice,product_code:'8412345678905',location_id:42},'2026-12-12');
assert.equal(identified.productCode,'8412345678905');
const newer={...identified,id:125,purchasedOn:'2026-12-11',price:1.49};
const changes=marketHistoricalChanges([identified,newer]);
assert.equal(changes.length,1);assert.equal(changes[0].change,-.5);assert.equal(changes[0].direction,'down');
assert.equal(marketHistoricalChanges([identified,{...newer,amount:2}]).length,0);
assert.equal(marketHistoricalChanges([identified,{...newer,territory:{...newer.territory,locationId:43}}]).length,0);
assert.equal(marketHistoricalChanges([identified,{...newer,productCode:null}]).length,0);
assert.equal(marketHistoricalChanges([identified,newer,{...newer,id:126,price:3}]).length,0);
console.log('PASS: historical comparisons require identical product, format, branch and unambiguous date');

const {historicalSavingsLeads}=await import('./market-memory.mjs');
const leadOpts={today:'2026-12-12'};
assert.equal(historicalSavingsLeads(changes,leadOpts).length,1);
assert.equal(historicalSavingsLeads(changes,leadOpts)[0].potentialSavingPerPack,.5);
assert.equal(historicalSavingsLeads(changes,{...leadOpts,minSaving:.75}).length,0);
assert.equal(historicalSavingsLeads(changes,{...leadOpts,minPercent:50}).length,0);
assert.equal(historicalSavingsLeads(changes,{today:'2027-01-01'}).length,0);
assert.equal(historicalSavingsLeads(changes,{today:'2026-12-01'}).length,0);
assert.equal(historicalSavingsLeads([{...changes[0],direction:'up'}],leadOpts).length,0);
assert.equal(historicalSavingsLeads([{...changes[0],status:'verified'}],leadOpts).length,0);
console.log('PASS: historical savings lead thresholds, age and status');

assert.equal(extract({...p,name:'Patatas',size:'1 kg'})[0].amount,1);
assert.equal(extract({...p,name:'Patatas',size:'1 kg'})[0].formatStatus,'explicit_schema_size');
assert.equal(extract({...p,name:'Patatas',size:'500 g'})[0].unitPrice,3.98);
assert.equal(extract({...p,name:'Patatas 1 kg',size:'500 g'})[0].formatStatus,'conflicting_size');
assert.equal(extract({...p,name:'Patatas 1 kg',size:'500 g'})[0].unitPrice,null);
assert.equal(extract({...p,name:'Patatas a granel',size:'1 kg'})[0].amount,null);
assert.equal(extract({...p,name:'Patatas',size:'large'})[0].amount,null);
assert.equal(extract({...p,name:'Patatas',size:'6 x 500 g'})[0].amount,3);
console.log('PASS: explicit schema package sizes and conflicting format rejection');

const {historicalPriceBaselines}=await import('./market-memory.mjs');
const history=[['2026-12-01',2],['2026-12-02',3],['2026-12-03',10],['2026-12-04',1.5]].map(([purchasedOn,price],i)=>({...identified,id:200+i,purchasedOn,price}));
const baseline=historicalPriceBaselines(history,{today:'2026-12-12'});
assert.equal(baseline.length,1);assert.equal(baseline[0].medianPrice,3);assert.equal(baseline[0].percentVsMedian,-50);assert.equal(baseline[0].priorDays,3);
assert.equal(historicalPriceBaselines(history.slice(1),{today:'2026-12-12'}).length,0);
assert.equal(historicalPriceBaselines([...history,{...history[3],price:5}],{today:'2026-12-12'}).length,0);
assert.equal(historicalPriceBaselines(history,{today:'2027-04-01'}).length,0);
console.log('PASS: historical median, minimum evidence and conflicting latest price');

const {normalizeOpenPriceExport}=await import('./market-open-prices.mjs');
const exportRow={id:9001,type:'PRODUCT',product_code:'8412345678905',product_name:'Patatas 1 kg',product_product_name:'Patatas 1 kg',product_quantity:'1 kg',price:'1.99',price_per:null,currency:'EUR',duplicate_of:null,price_is_discounted:false,date:'2026-12-10',location_id:42,location_type:'OSM',location_osm_address_country_code:'ES',location_osm_address_postcode:'07001',location_osm_address_city:'Palma',location_osm_name:'Aldi',location_osm_brand:'Aldi',owner:'not-imported'};
const normalizedExport=normalizeOpenPriceExport(exportRow,'2026-12-13');
assert.ok(normalizedExport);assert.equal(normalizedExport.territory.province,'Illes Balears');assert.equal(normalizedExport.price,1.99);assert.equal(normalizedExport.territory.currentPriceConfirmed,false);assert.equal('owner' in normalizedExport,false);
for(const patch of [{location_osm_address_country_code:'FR'},{duplicate_of:1},{price_is_discounted:true},{date:'2026-12-14'}])assert.equal(normalizeOpenPriceExport({...exportRow,...patch},'2026-12-13'),null);
console.log('PASS: public export adapter, Spanish territory, privacy and exclusions');

const {recognizeOpenPriceStore}=await import('./market-open-prices.mjs');
for(const [name,expected] of [['Eroski City','Eroski'],['Carrefour Express','Carrefour'],['Bon Preu','Bonpreu / Esclat'],['Ahorramas','Ahorramás'],['SuperDino','HiperDino'],['Tienda cerca de Aldi',null]])assert.equal(recognizeOpenPriceStore({osm_name:name}),expected);
assert.equal(recognizeOpenPriceStore({osm_brand:'Eroski',osm_name:'Eroski Center'}),'Eroski');
assert.equal(recognizeOpenPriceStore({osm_brand:'Aldi',osm_name:'Lidl'}),null);
console.log('PASS: exact store aliases and conflicting identities');

const packageRow={...exportRow,product_name:'Patatas',product_product_name:'Patatas',product_quantity:'500 g'};
assert.equal(normalizeOpenPriceExport(packageRow,'2026-12-13').amount,.5);
assert.equal(normalizeOpenPriceExport({...packageRow,product_product_name:'Patatas 1 kg'},'2026-12-13'),null);
assert.equal(normalizeOpenPriceExport({...packageRow,product_product_name:'Patatas a granel'},'2026-12-13'),null);
console.log('PASS: explicit export package format and conflicting quantity rejection');

const regionalMatch=(await import('./market-match.mjs')).matchMarketIngredient;
for(const [name,basis,ingredient] of [['Cebes 1 kg','kg','Cebolla'],['Pastanagues 500 g','kg','Zanahoria'],['Tomàquets de ramellet 1 kg','kg','Tomate de ramellet'],['Ous 12 ud','unidad','Huevo'],['Llet sencera 1 l','l','Leche']])assert.equal(regionalMatch(name,basis).ingredient,ingredient);
assert.equal(regionalMatch('Patates fregides 500 g','kg').ingredient,null);
assert.equal(regionalMatch('Cebes amb salsa 500 g','kg').ingredient,null);
console.log('PASS: regional simple ingredient labels without prepared food substitution');

const prefixFlyer=extractFlyerCandidates('Patatas 2 kg € 3,00\nPatatas 2 kg desde € 1,00\nPatatas 2 kg € 3,00 / kg','https://example.test/folleto.pdf','2026-12-15');
assert.equal(prefixFlyer.length,1);assert.equal(prefixFlyer[0].price,3);assert.equal(prefixFlyer[0].unitPrice,1.5);assert.equal(prefixFlyer[0].status,'review_required');

const {flyerValidityHint}=await import('./market-flyer.mjs');
assert.deepEqual(flyerValidityHint('Del 14/12/2026 al 20/12/2026'),{from:'2026-12-14',until:'2026-12-20',scope:'page_hint_only'});
assert.equal(flyerValidityHint('Del 14/12 al 20/12'),null);
assert.equal(flyerValidityHint('Del 31/02/2026 al 20/12/2026'),null);
assert.equal(flyerValidityHint('Del 20/12/2026 al 14/12/2026'),null);
assert.equal(flyerValidityHint('Del 14/12/2026 al 20/12/2026\nDel 15/12/2026 al 17/12/2026'),null);
const datedFlyer=extractFlyerCandidates('Del 14/12/2026 al 20/12/2026\nPatatas 2 kg 3,00 €\fPatatas 2 kg 3,00 €','https://example.test/folleto.pdf','2026-12-15');
assert.equal(datedFlyer[0].validityHint.until,'2026-12-20');
assert.equal(datedFlyer[0].declaredValidUntil,null);
assert.equal(datedFlyer[1].validityHint,null);
assert.equal(datedFlyer[0].status,'review_required');
