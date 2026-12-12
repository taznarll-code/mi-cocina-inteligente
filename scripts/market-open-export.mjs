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
export async function importExports({locations,products,prices,today}){
 const locs=new Map(),items=new Map(),observations=new Map();let scanned=0,spanish=0;
 for await(const l of locations){if(l.type==='OSM'&&String(l.osm_address_country_code).toUpperCase()==='ES'&&spanishPostalTerritory(String(l.osm_address_postcode||'')))locs.set(l.id,l);}
 for await(const p of products){if(p.id!=null)items.set(p.id,{product_name:p.product_name,quantity:p.quantity,code:p.code});}
 for await(const p of prices){scanned++;const location=locs.get(p.location_id);if(!location)continue;spanish++;const product=items.get(p.product_id)||{};const row=normalizeOpenPrice({...p,location,product},today);if(row)observations.set(row.id,row);}
 return {schema:1,attribution,checkedOn:today,scanned,spanish,locations:locs.size,observations:[...observations.values()],note:'Historical community observations; not current offers or stock. ODbL dataset kept separate.'};
}
