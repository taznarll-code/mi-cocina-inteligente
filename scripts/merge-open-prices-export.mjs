import fs from 'node:fs';
import {normalizeOpenPriceExport,attribution} from './market-open-prices.mjs';
const [input,archive]=process.argv.slice(2);
const rows=JSON.parse(fs.readFileSync(input,'utf8'));
const report=JSON.parse(fs.readFileSync(archive,'utf8'));
if(!Array.isArray(rows)||!Array.isArray(report.observations))throw Error('Invalid import input');
const today=new Date().toISOString().slice(0,10);
const records=new Map(report.observations.map(x=>[x.id,x]));
let accepted=0;
for(const row of rows){const x=normalizeOpenPriceExport(row,today);if(x){accepted++;if(!records.has(x.id))records.set(x.id,x)}}
const output={...report,attribution,exportImport:{status:'completed',rows:rows.length,accepted},observations:[...records.values()]};
fs.writeFileSync(archive+'.tmp',JSON.stringify(output,null,2));fs.renameSync(archive+'.tmp',archive);
console.log(JSON.stringify({exportRows:rows.length,accepted,total:records.size}));
