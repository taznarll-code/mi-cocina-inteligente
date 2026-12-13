import {inferMarketFormat} from './market-extract.mjs';
import {matchMarketIngredient} from './market-match.mjs';
export const attribution={source:'Open Prices / Open Food Facts',license:'ODbL-1.0',url:'https://prices.openfoodfacts.org/',licenseUrl:'https://opendatacommons.org/licenses/odbl/1-0/'};
const provinces=["Álava","Albacete","Alicante","Almería","Ávila","Badajoz","Illes Balears","Barcelona","Burgos","Cáceres","Cádiz","Castellón","Ciudad Real","Córdoba","A Coruña","Cuenca","Girona","Granada","Guadalajara","Gipuzkoa","Huelva","Huesca","Jaén","León","Lleida","La Rioja","Lugo","Madrid","Málaga","Murcia","Navarra","Ourense","Asturias","Palencia","Las Palmas","Pontevedra","Salamanca","Santa Cruz de Tenerife","Cantabria","Segovia","Sevilla","Soria","Tarragona","Teruel","Toledo","Valencia","Valladolid","Bizkaia","Zamora","Zaragoza","Ceuta","Melilla"];
export function spanishPostalTerritory(postal){
 if(typeof postal!=='string'||!/^\d{5}$/.test(postal))return null;
 const province=provinces[Number(postal.slice(0,2))-1];
 return province?{country:'ES',province,postal}:null;
}
const chains=['Mercadona','Aldi','Lidl','Carrefour','Eroski','Alcampo','Agromart','Hiper Centro','Froiz','Bonpreu / Esclat','Consum','Gadis','Ahorramás','HiperDino','BM','DIA','Caprabo','Covirán','SPAR','MAS','Lupa','Plusfresc','Condis','Family Cash','Alimerka'];
// Exact normalized aliases only; conflicting brand and shop identities require review.
const storeKey=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const storeAliases=new Map(chains.map(c=>[storeKey(c),c]));
for(const [alias,chain] of [['Eroski Center','Eroski'],['Eroski City','Eroski'],['Eroski/City','Eroski'],['Carrefour Market','Carrefour'],['Carrefour Express','Carrefour'],['Carrefour Contact','Carrefour'],['Alcampo Supermercado','Alcampo'],['Mi Alcampo','Alcampo'],['Dia Market','DIA'],['Dia Maxi','DIA'],['La Plaza de Dia','DIA'],['Bonpreu','Bonpreu / Esclat'],['Bon Preu','Bonpreu / Esclat'],['Esclat','Bonpreu / Esclat'],['SuperDino','HiperDino'],['Hiper Dino','HiperDino'],['SPAR Express','SPAR'],['BM Supermercados','BM']])storeAliases.set(storeKey(alias),chain);
export function recognizeOpenPriceStore(loc){
 const matches=[...new Set([loc.osm_brand,loc.osm_name].map(v=>storeAliases.get(storeKey(v))).filter(Boolean))];
 return matches.length===1?matches[0]:null;
}
export function normalizeOpenPrice(r,today,{maxAge=90,onReject=()=>{}}={}){
 const reject=reason=>{onReject(reason);return null};
 const loc=r.location||{},p=r.product||{};
 if(!Number.isSafeInteger(r.id)||r.id<=0||r.currency!=='EUR'||r.duplicate_of!=null||r.price_is_discounted!==false||loc.type!=='OSM'||String(loc.osm_address_country_code).toUpperCase()!=='ES')return reject('invalid_observation_or_location');
 const postal=String(loc.osm_address_postcode||'');const territory=spanishPostalTerritory(postal);if(!territory)return reject('invalid_spanish_postal');
 const store=recognizeOpenPriceStore(loc);if(!store)return reject('unrecognized_store');
 const date=String(r.date||'');const age=(Date.parse(today)-Date.parse(date))/86400000;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(age)||new Date(date).toISOString().slice(0,10)!==date||age<0||age>maxAge)return reject('invalid_observation_date');
 const price=Number(r.price);if(!Number.isFinite(price)||price<=0||price>1000)return reject('invalid_price');
 const name=String(p.product_name||r.product_name||'').trim().slice(0,180);if(!name)return reject('missing_product_name');
 let format;if(r.price_per==='KILOGRAM'||r.price_per==='KG')format={amount:1,basis:'kg'};else if(r.price_per==='UNIT'||(r.price_per===null&&r.type==='PRODUCT'&&/^\d{8,14}$/.test(String(r.product_code||'')))){format=inferMarketFormat(name);if(!format.amount)format=inferMarketFormat(name+' '+String(p.quantity||''));}else return reject('unsupported_price_basis');
 if(!format.amount)return reject('unknown_package_format');
 const match=matchMarketIngredient(name,format.basis);if(!match.ingredient)return reject('unmatched_recipe_ingredient');
 const codes=[r.product_code,p.code].filter(x=>x!=null).map(String);const productCode=codes.length&&codes.every(x=>x===codes[0])&&/^\d{8,14}$/.test(codes[0])?codes[0]:null;
 return {id:r.id,productCode,ingredient:match.ingredient,name,store,postal,basis:format.basis,amount:format.amount,price,unitPrice:Number((price/format.amount).toFixed(4)),purchasedOn:date,region:territory.province,territory:{...territory,municipality:String(loc.osm_address_city||'').trim().slice(0,120)||null,locationId:Number.isSafeInteger(r.location_id)?r.location_id:null,scope:'observed_postal',currentPriceConfirmed:false},status:'external_observation_review',source:'Open Prices',sourceUrl:'https://prices.openfoodfacts.org/api/v1/prices/'+r.id};
}
// Public geographic anchors, not user locations. Rotate bounded queries each UTC day.
export const openPriceZones=[['Baleares',39.57,2.65,180],['Centro',40.42,-3.70,240],['Cataluña y Aragón oriental',41.62,1.05,210],['Levante',39.47,-0.38,200],['Andalucía occidental',37.39,-5.99,220],['Andalucía oriental y Murcia',37.25,-2.25,200],['Galicia',42.88,-8.54,190],['Cantábrico',43.25,-4.10,240],['Castilla y León',41.65,-4.72,240],['Extremadura',39.47,-6.37,220],['Navarra y Rioja',42.46,-1.65,150],['Canarias occidentales',28.29,-16.63,170],['Canarias orientales',28.35,-14.05,180],['Ceuta',35.89,-5.32,25],['Melilla',35.29,-2.94,25]];
export async function collectOpenPrices({fetcher=fetch,now=new Date(),maxPages=3,maxZones=3,pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 const today=now.toISOString().slice(0,10),since=new Date(now.getTime()-90*86400000).toISOString().slice(0,10);
 const entries=new Map(),zones=[];let status='completed',pages=0,requests=0;
 const count=Math.max(1,Math.min(3,Math.trunc(maxZones)||1)),start=(Math.floor(now.getTime()/86400000)*3)%openPriceZones.length;
 outer:for(let i=0;i<count;i++){
  const [name,lat,lon,radius]=openPriceZones[(start+i)%openPriceZones.length];const zone={name,pages:0,status:'completed',observations:0};zones.push(zone);
  for(let page=1;page<=Math.max(1,Math.min(3,Math.trunc(maxPages)||1));page++){
   try{if(requests)await pause(1200);requests++;const u=new URL('https://prices.openfoodfacts.org/api/v1/prices');u.search=new URLSearchParams({lat:String(lat),lon:String(lon),radius_km:String(radius),currency:'EUR',date__gte:since,date__lte:today,kind:'COMMUNITY',duplicate_of__isnull:'true',price_is_discounted:'false',size:'50',page:String(page)}).toString();
   const r=await fetcher(u,{headers:{Accept:'application/json','User-Agent':'MiCocinaInteligente/1.0 (public commercial reference audit)'},redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!r.ok){zone.status=r.status===429?'rate_limited':'http_error';status='partial';if([403,429].includes(r.status)){status='restricted';break outer}break}
   const data=await r.json();if(!Array.isArray(data.items)){zone.status='invalid_response';status='partial';break}pages++;zone.pages++;
   for(const item of data.items){const x=normalizeOpenPrice(item,today);if(x){zone.observations++;entries.set(x.id,x)}}
   if(page>=Number(data.pages)||!data.items.length)break;
   }catch{zone.status='network_error';status='partial';break}
  }
 }
 return {attribution,checkedAt:now.toISOString(),status,pages,requests,zones,observations:[...entries.values()]};
}

// Adapt only the public fields required from the official flattened Parquet export.
export function normalizeOpenPriceExport(row,today,options={}){
 return normalizeOpenPrice({id:row.id,type:row.type,product_code:row.product_code,product_name:row.product_name,price:row.price,price_per:row.price_per,currency:row.currency,duplicate_of:row.duplicate_of,price_is_discounted:row.price_is_discounted,date:row.date,location_id:row.location_id,location:{type:row.location_type,osm_address_country_code:row.location_osm_address_country_code,osm_address_postcode:row.location_osm_address_postcode,osm_address_city:row.location_osm_address_city,osm_name:row.location_osm_name,osm_brand:row.location_osm_brand},product:{product_name:row.product_product_name||row.product_name,quantity:row.product_quantity}},today,options);
}
