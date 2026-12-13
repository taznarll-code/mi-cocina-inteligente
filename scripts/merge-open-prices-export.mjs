import fs from 'node:fs';
import {normalizeOpenPriceExport,attribution} from './market-open-prices.mjs';
const [input,archive]=process.argv.slice(2);
const rows=JSON.parse(fs.readFileSync(input,'utf8'));
const report=JSON.parse(fs.readFileSync(archive,'utf8'));
if(!Array.isArray(rows)||!Array.isArray(report.observations))throw Error('Invalid import input');
const today=new Date().toISOString().slice(0,10);
const records=new Map(report.observations.map(x=>[x.id,x]));
let accepted=0;
const rejected={};
const count=(reason)=>{rejected[reason]=(rejected[reason]||0)+1};
for(const row of rows){const x=normalizeOpenPriceExport(row,today,{maxAge:365});if(x){accepted++;if(!records.has(x.id))records.set(x.id,x)}else if(row.location_type!=='OSM')count('location_not_osm');else if(!/^\d{5}$/.test(String(row.location_osm_address_postcode||'')))count('postal_missing_or_invalid');else if(!row.product_product_name&&!row.product_name)count('product_name_missing');else if(!row.location_osm_brand&&!row.location_osm_name)count('store_missing');else count('other_normalization_gate');}
const output={...report,attribution,exportImport:{status:'completed',rows:rows.length,accepted,rejected},observations:[...records.values()]};
fs.writeFileSync(archive+'.tmp',JSON.stringify(output,null,2));fs.renameSync(archive+'.tmp',archive);
console.log(JSON.stringify({exportRows:rows.length,accepted,rejected,total:records.size}));
