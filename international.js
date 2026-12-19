/* International preferences: independent of GPS and commercial price evidence. */
(function(root){
"use strict";
const languages=Object.freeze(["es","de","en","fr"]);
const markets=Object.freeze({
 ES:Object.freeze({locale:"es-ES",currency:"EUR",timezone:"Europe/Madrid",pilot:"Palma",chains:Object.freeze(["Mercadona","Lidl","Aldi","Carrefour","Eroski","Alcampo"])}),
 DE:Object.freeze({locale:"de-DE",currency:"EUR",timezone:"Europe/Berlin",pilot:"Bonn",chains:Object.freeze(["ALDI SÜD","REWE","EDEKA","Lidl","PENNY","Netto","Kaufland","Norma"])})
});
const strings={
 es:{language:"Idioma",market:"País comercial",pantry:"Despensa",recipes:"Recetas",shopping:"Lista de compra",stores:"Supermercados",settings:"Ajustes",unverified:"Precio local sin confirmar"},
 de:{language:"Sprache",market:"Einkaufsland",pantry:"Vorräte",recipes:"Rezepte",shopping:"Einkaufsliste",stores:"Supermärkte",settings:"Einstellungen",unverified:"Lokaler Preis nicht bestätigt"},
 en:{language:"Language",market:"Shopping country",pantry:"Pantry",recipes:"Recipes",shopping:"Shopping list",stores:"Supermarkets",settings:"Settings",unverified:"Local price not confirmed"},
 fr:{language:"Langue",market:"Pays d’achat",pantry:"Réserves",recipes:"Recettes",shopping:"Liste de courses",stores:"Supermarchés",settings:"Paramètres",unverified:"Prix local non confirmé"}
};
const navigation=Object.freeze({
 es:Object.freeze({inicio:"Inicio",despensa:"Despensa",escaner:"Escáner",recetas:"Recetas",compra:"Compra",perfil:"Perfil",ajustes:"Ajustes"}),
 de:Object.freeze({inicio:"Start",despensa:"Vorräte",escaner:"Scanner",recetas:"Rezepte",compra:"Einkauf",perfil:"Profil",ajustes:"Einstellungen"}),
 en:Object.freeze({inicio:"Home",despensa:"Pantry",escaner:"Scanner",recetas:"Recipes",compra:"Shopping",perfil:"Profile",ajustes:"Settings"}),
 fr:Object.freeze({inicio:"Accueil",despensa:"Réserves",escaner:"Scanner",recetas:"Recettes",compra:"Courses",perfil:"Profil",ajustes:"Paramètres"})
});
function navigationLabel(lang,tab){return Object.hasOwn(navigation[language(lang)],tab)?navigation[language(lang)][tab]:null;}
function language(value){const code=String(value||"").toLowerCase().split(/[-_]/)[0];return languages.includes(code)?code:"es";}
function market(value){const code=String(value||"").toUpperCase();return Object.hasOwn(markets,code)?code:null;}
function translate(lang,key){return Object.hasOwn(strings[language(lang)],key)?strings[language(lang)][key]:String(key);}
/* Conservative pilot coverage, not national borders. Unknown locations never infer a market.
 * Caniles/Baza centre: Junta de Andalucía (SIMA municipality 18039).
 * Bounds are a commercial pilot area, not administrative municipal boundaries. */
const pilotAreas=Object.freeze([
 Object.freeze({id:"bonn",country:"DE",label:"Bonn",bounds:[50.60,6.95,50.82,7.30]}),
 Object.freeze({id:"palma",country:"ES",label:"Palma",bounds:[39.45,2.45,39.70,2.85]}),
 Object.freeze({id:"caniles-baza",country:"ES",label:"Caniles / Baza (Granada)",bounds:[37.25,-2.95,37.62,-2.48]})
]);
function pilotArea(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
 return pilotAreas.find(({bounds:[south,west,north,east]})=>lat>=south&&lat<=north&&lon>=west&&lon<=east)||null;
}
function pilotMarket(lat,lon){return pilotArea(lat,lon)?.country||null;}
function priceAllowed(offer,country){const selected=market(country);return !!selected&&offer?.country===selected&&offer?.localAvailabilityConfirmed===true;}
/* Strict German offer validation; no inferred branch coverage or deposits. */
function germanOfferAllowed(offer,branchId,today){
 const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!priceAllowed(offer,"DE")||!markets.DE.chains.includes(offer.chain)||typeof branchId!=="string"||!branchId.trim()||offer.branchId!==branchId)return false;
 if(!date(today)||!date(offer.validFrom)||!date(offer.validUntil)||today<offer.validFrom||today>offer.validUntil)return false;
 if(typeof offer.name!=="string"||!offer.name.trim()||offer.currency!=="EUR"||!["kg","l","unit"].includes(offer.unit)||!Number.isFinite(offer.quantity)||offer.quantity<=0)return false;
 if(!Number.isSafeInteger(offer.priceCents)||offer.priceCents<=0||!Number.isSafeInteger(offer.depositCents)||offer.depositCents<0||!Number.isSafeInteger(offer.priceCents+offer.depositCents))return false;
 try{const u=new URL(offer.sourceUrl);const domains={"ALDI SÜD":"aldi-sued.de",REWE:"rewe.de",EDEKA:"edeka.de",Lidl:"lidl.de",PENNY:"penny.de",Netto:"netto-online.de",Kaufland:"kaufland.de",Norma:"norma-online.de"};const domain=domains[offer.chain];return u.protocol==="https:"&&!u.username&&!u.password&&(u.hostname===domain||u.hostname.endsWith("."+domain));}catch{return false;}
}
function germanChain(tags){
 const normalize=value=>String(value||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ").trim();
 for(const value of [tags?.brand,tags?.name,tags?.operator]){
  const n=normalize(value);
  if(/^aldi sud(?: |$)/.test(n))return "ALDI SÜD";
  if(/^rewe(?: |$)/.test(n))return "REWE";
  if(/^edeka(?: |$)/.test(n))return "EDEKA";
  if(/^lidl(?: |$)/.test(n))return "Lidl";
  if(/^penny(?: |$)/.test(n))return "PENNY";
  if(/^netto(?: |$)/.test(n))return "Netto";
  if(/^kaufland(?: |$)/.test(n))return "Kaufland";
  if(/^norma(?: |$)/.test(n))return "Norma";
 }
 return null;
}
/* Bounded rural discovery shared by both markets. Never retry a failed or incomplete
 * search with a larger radius; preserve earlier results and respect cancellation. */
const searchRadii=Object.freeze([5,10,20,30,50]);
function discoveryPlan(start=5,automatic=true){
 const first=searchRadii.includes(start)?start:5;
 return automatic?searchRadii.filter(n=>n>=first):[first];
}
async function progressiveDiscovery({start=5,automatic=true,lookup,enough=()=>false,onResult=()=>{},signal}){
 let last=null;
 for(const radius of discoveryPlan(start,automatic)){
  if(signal?.aborted)throw new Error("Cancelled");
  let value;
  try{value=await lookup(radius,last);}catch(error){
   if(signal?.aborted)throw new Error("Cancelled");
   return {last,failedRadius:radius,incomplete:true};
  }
  if(signal?.aborted)throw new Error("Cancelled");
  last={...value,radius};
  onResult(last);
  if(last.complete!==true)return {last,failedRadius:null,incomplete:true};
  if(enough(last))break;
 }
 return {last,failedRadius:null,incomplete:false};
}
/* Bonn pilot: discovery only, never creates price evidence. */
function bonnDiscoveryQuery(lat,lon,radius=3000){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<50.60||lat>50.82||lon<6.95||lon>7.30)throw new RangeError("Outside Bonn pilot");
 if(!Number.isFinite(radius)||radius<100||radius>50000)throw new RangeError("Invalid radius");
 return '[out:json][timeout:25];area["ISO3166-1"="DE"][admin_level=2]->.country;nwr["shop"="supermarket"](area.country)(around:'+Math.round(radius)+','+lat.toFixed(5)+','+lon.toFixed(5)+');out center 500;';
}
function bonnDiscoveryResults(payload,lat,lon,radius=3000){
 bonnDiscoveryQuery(lat,lon,radius);
 const seen=new Set(),rows=[];
 for(const item of Array.isArray(payload?.elements)?payload.elements:[]){
  if(!item||typeof item!=="object")continue;
  const chain=germanChain(item.tags),y=item.lat??item.center?.lat,x=item.lon??item.center?.lon;
  if(!chain||!Number.isFinite(y)||!Number.isFinite(x)||Math.abs(y)>90||Math.abs(x)>180||!["node","way","relation"].includes(item.type)||(!Number.isSafeInteger(item.id)||item.id<=0))continue;
  const id=item.type+"/"+item.id;if(seen.has(id))continue;seen.add(id);
  const rad=Math.PI/180,dY=(y-lat)*rad,dX=(x-lon)*rad;
  const h=Math.sin(dY/2)**2+Math.cos(lat*rad)*Math.cos(y*rad)*Math.sin(dX/2)**2;
  const distanceKm=6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
  if(distanceKm>radius/1000)continue;
  rows.push({id,chain,name:String(item.tags?.name||chain),country:"DE",distanceKm,price:null,localAvailabilityConfirmed:false});
 }
 return rows.sort((a,b)=>a.distanceKm-b.distanceKm);
}
async function fetchBonnStores(lat,lon,radius=3000,{fetcher=globalThis.fetch,signal}={}){
 const query=bonnDiscoveryQuery(lat,lon,radius);
 const controller=new AbortController();
 const cancel=()=>controller.abort();
 if(signal?.aborted)cancel();else signal?.addEventListener("abort",cancel,{once:true});
 const timer=setTimeout(cancel,30000);
 try{
  const response=await fetcher("https://overpass-api.de/api/interpreter",{method:"POST",body:new URLSearchParams({data:query}),signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});
  if(!response.ok)throw new Error("Overpass HTTP "+response.status);
  const payload=await response.json();
  if(!Array.isArray(payload?.elements)||payload.remark)throw new Error("Incomplete Overpass response");
  return bonnDiscoveryResults(payload,lat,lon,radius);
 }finally{clearTimeout(timer);signal?.removeEventListener("abort",cancel);}
}
const preferenceKey="mi-cocina-international-v1";
function readPreferences(storage,deviceLanguage){
 let raw={};try{raw=JSON.parse(storage.getItem(preferenceKey)||"{}")||{};}catch{}
 return {language:language(raw.language||deviceLanguage),market:market(raw.market)};
}
function savePreferences(storage,prefs){
 const next={language:language(prefs.language),market:market(prefs.market)};
 try{storage.setItem(preferenceKey,JSON.stringify(next));return true;}catch{return false;}
}
/* Automatic market is session-only. Never store coordinates or infer from language. */
function createMarketSession(){
 let detected=null, area=null, generation=0, state="idle";
 function effective(prefs){return market(prefs?.market)||detected;}
 function reset(){generation++;detected=null;area=null;state="idle";}
 async function detect(geo){
  const current=++generation;detected=null;area=null;state="pending";
  let found=null;
  try{
   const pos=await new Promise((ok,fail)=>geo.getCurrentPosition(ok,fail,{enableHighAccuracy:false,timeout:15000,maximumAge:60000}));
   const c=pos?.coords;
   if(c&&(!Number.isFinite(c.accuracy)||c.accuracy<=10000))found=pilotArea(c.latitude,c.longitude);
  }catch{}
  if(current!==generation)return null;
  area=found;detected=found?.country||null;state=detected?"detected":"unknown";return detected;
 }
 return Object.freeze({effective,reset,detect,area:()=>area,state:()=>state});
}
const marketSession=createMarketSession();
const api=Object.freeze({languages,markets,language,market,translate,priceAllowed,readPreferences,savePreferences,navigationLabel,pilotArea,pilotMarket,searchRadii,discoveryPlan,progressiveDiscovery,germanOfferAllowed,germanChain,bonnDiscoveryQuery,bonnDiscoveryResults,fetchBonnStores,createMarketSession,marketSession});
if(typeof module==="object"&&module.exports)module.exports=api;else root.KitchenInternational=api;
})(globalThis);
