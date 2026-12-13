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
for(const row of rows){const x=normalizeOpenPriceExport(row,today,{maxAge:365,onReject:count});if(x){accepted++;if(!records.has(x.id))records.set(x.id,x)}}
const output={...report,attribution,exportImport:{status:'completed',rows:rows.length,accepted,rejected},observations:[...records.values()]};
fs.writeFileSync(archive+'.tmp',JSON.stringify(output,null,2));fs.renameSync(archive+'.tmp',archive);
console.log(JSON.stringify({exportRows:rows.length,accepted,rejected,total:records.size}));
