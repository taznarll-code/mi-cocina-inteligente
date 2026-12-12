import {inferMarketFormat} from './market-extract.mjs';
import {matchMarketIngredient} from './market-match.mjs';
export const attribution={source:'Open Prices / Open Food Facts',license:'ODbL-1.0',url:'https://prices.openfoodfacts.org/',licenseUrl:'https://opendatacommons.org/licenses/odbl/1-0/'};
const provinces=["Álava","Albacete","Alicante","Almería","Ávila","Badajoz","Illes Balears","Barcelona","Burgos","Cáceres","Cádiz","Castellón","Ciudad Real","Córdoba","A Coruña","Cuenca","Girona","Granada","Guadalajara","Gipuzkoa","Huelva","Huesca","Jaén","León","Lleida","La Rioja","Lugo","Madrid","Málaga","Murcia","Navarra","Ourense","Asturias","Palencia","Las Palmas","Pontevedra","Salamanca","Santa Cruz de Tenerife","Cantabria","Segovia","Sevilla","Soria","Tarragona","Teruel","Toledo","Valencia","Valladolid","Bizkaia","Zamora","Zaragoza","Ceuta","Melilla"];
export function spanishPostalTerritory(postal){
 if(typeof postal!=='string'||!/^\d{5}$/.test(postal))return null;
 const province=provinces[Number(postal.slice(0,2))-1];
 return province?{country:'ES',province,postal}:null;
}
const chains=['Mercadona','Aldi','Lidl','Carrefour','Eroski','Alcampo'];
export function normalizeOpenPrice(r,today){
 const loc=r.location||{},p=r.product||{};
 if(!Number.isSafeInteger(r.id)||r.id<=0||r.currency!=='EUR'||r.duplicate_of!=null||r.price_is_discounted!==false||loc.type!=='OSM'||String(loc.osm_address_country_code).toUpperCase()!=='ES')return null;
 const postal=String(loc.osm_address_postcode||'');const territory=spanishPostalTerritory(postal);if(!territory)return null;
 const store=chains.find(c=>[loc.osm_brand,loc.osm_name].some(x=>String(x||'').trim().toLowerCase()===c.toLowerCase()));if(!store)return null;
 const date=String(r.date||'');const age=(Date.parse(today)-Date.parse(date))/86400000;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(age)||new Date(date).toISOString().slice(0,10)!==date||age<0||age>90)return null;
 const price=Number(r.price);if(!Number.isFinite(price)||price<=0||price>1000)return null;
 const name=String(p.product_name||r.product_name||'').trim().slice(0,180);if(!name)return null;
 let format;if(r.price_per==='KILOGRAM'||r.price_per==='KG')format={amount:1,basis:'kg'};else if(r.price_per==='UNIT'){format=inferMarketFormat(name);if(!format.amount)format=inferMarketFormat(name+' '+String(p.quantity||''));}else return null;
 if(!format.amount)return null;
 const match=matchMarketIngredient(name,format.basis);if(!match.ingredient)return null;
 return {id:r.id,ingredient:match.ingredient,name,store,postal,basis:format.basis,amount:format.amount,price,unitPrice:Number((price/format.amount).toFixed(4)),purchasedOn:date,region:territory.province,territory:{...territory,municipality:String(loc.osm_address_city||'').trim().slice(0,120)||null,locationId:Number.isSafeInteger(r.location_id)?r.location_id:null,scope:'observed_postal',currentPriceConfirmed:false},status:'external_observation_review',source:'Open Prices',sourceUrl:'https://prices.openfoodfacts.org/api/v1/prices/'+r.id};
}
export async function collectOpenPrices({fetcher=fetch,now=new Date(),maxPages=3}={}){
 const today=now.toISOString().slice(0,10),since=new Date(now.getTime()-90*86400000).toISOString().slice(0,10);
 const entries=new Map();let status='completed',pages=0;
 for(let page=1;page<=Math.min(3,maxPages);page++){
  try{const u=new URL('https://prices.openfoodfacts.org/api/v1/prices');u.search=new URLSearchParams({lat:'39.57',lon:'2.65',radius_km:'80',currency:'EUR',date__gte:since,date__lte:today,kind:'COMMUNITY',duplicate_of__isnull:'true',price_is_discounted:'false',size:'50',page:String(page)}).toString();
  const r=await fetcher(u,{headers:{Accept:'application/json','User-Agent':'MiCocinaInteligente/1.0 (public commercial reference audit)'},redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok){status=r.status===429?'rate_limited':'http_error';break}
  const data=await r.json();if(!Array.isArray(data.items)){status='invalid_response';break}pages++;
  for(const item of data.items){const x=normalizeOpenPrice(item,today);if(x)entries.set(x.id,x)}
  if(page>=Number(data.pages)||!data.items.length)break;
  }catch{status='network_error';break}
 }
 return {attribution,checkedAt:now.toISOString(),status,pages,observations:[...entries.values()]};
}
