// Stream public gzip exports without copying contributor identities or proof images.
import {createReadStream} from 'node:fs';
import {createGunzip} from 'node:zlib';
import {createInterface} from 'node:readline';
import {normalizeOpenPrice,attribution,spanishPostalTerritory} from './market-open-prices.mjs';
export async function* jsonlGzip(path,{maxBytes=512*1024*1024,maxRows=2000000}={}){
 const input=createReadStream(path),gunzip=createGunzip();let bytes=0,rows=0;
 input.on('error',e=>gunzip.destroy(e));input.pipe(gunzip);
 const lines=createInterface({input:gunzip,crlfDelay:Infinity});
 try{for await(const line of lines){bytes+=Buffer.byteLength(line)+1;if(bytes>maxBytes||++rows>maxRows)throw Error('Export limit exceeded');if(line.trim())yield JSON.parse(line);}}
 finally{lines.close();input.destroy();gunzip.destroy();}
}
export async function importExports({locations,products,prices,today,maxAge=90}){
 const locs=new Map(),items=new Map(),observations=new Map();let scanned=0,spanish=0;const diagnostics={productJoin:0,productCodeJoin:0,missingProduct:0,balearicRaw:0,balearicDiagnostics:[],fields:{},rejections:{},dates:{}};const codes=new Map();const count=(obj,k)=>obj[k]=(obj[k]||0)+1;
 for await(const l of locations){if(l.type==='OSM'&&String(l.osm_address_country_code).toUpperCase()==='ES'&&spanishPostalTerritory(String(l.osm_address_postcode||'')))locs.set(l.id,l);}
 for await(const p of products){const item={product_name:p.product_name,quantity:p.quantity,code:p.code};if(p.id!=null)items.set(p.id,item);if(p.code!=null)codes.set(String(p.code),item);}
 for await(const p of prices){scanned++;const location=locs.get(p.location_id);if(!location)continue;spanish++;if(String(location.osm_address_postcode).startsWith('07'))diagnostics.balearicRaw++;for(const k of Object.keys(p))count(diagnostics.fields,k);count(diagnostics.dates,String(p.date||'missing').slice(0,7));const byId=items.get(p.product_id),byCode=codes.get(String(p.product_code));const product=byId||byCode||{};if(byId)diagnostics.productJoin++;else if(byCode)diagnostics.productCodeJoin++;else diagnostics.missingProduct++;const row=normalizeOpenPrice({...p,location,product},today,{maxAge});if(String(location.osm_address_postcode).startsWith('07'))diagnostics.balearicDiagnostics.push({id:p.id,date:p.date,brand:location.osm_brand||null,name:location.osm_name||null,postal:String(location.osm_address_postcode),productName:product.product_name||p.product_name||null,quantity:product.quantity||null,type:p.type,pricePer:p.price_per,discountFlag:p.price_is_discounted,hasBarcode:/^\d{8,14}$/.test(String(p.product_code||'')),accepted:!!row});if(row)observations.set(row.id,row);else {const age=(Date.parse(today)-Date.parse(p.date))/86400000;if(!Number.isFinite(age)||age<0||age>maxAge)count(diagnostics.rejections,'date_outside_window');if(!product.product_name&&!p.product_name)count(diagnostics.rejections,'missing_name');if(p.price_is_discounted!==false)count(diagnostics.rejections,'discount_flag');if(!['KG','KILOGRAM','UNIT'].includes(p.price_per))count(diagnostics.rejections,'price_per_'+String(p.price_per).slice(0,30));count(diagnostics.rejections,'normalization_rejected');}}
 return {schema:1,attribution,checkedOn:today,maxAge,scanned,spanish,locations:locs.size,diagnostics,observations:[...observations.values()],note:'Historical community observations; not current offers or stock. ODbL dataset kept separate.'};
}
