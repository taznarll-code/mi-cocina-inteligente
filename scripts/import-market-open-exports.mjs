import fs from 'node:fs';
import {jsonlGzip,importExports} from './market-open-export.mjs';
const [locations,products,prices,output,ageArg='90']=process.argv.slice(2);
if(!locations||!products||!prices||!output)throw Error('Usage: locations.gz products.gz prices.gz output.json');
const maxAge=Number(ageArg);
if(!Number.isInteger(maxAge)||maxAge<1||maxAge>3650)throw Error('Invalid age window');
const report=await importExports({locations:jsonlGzip(locations),products:jsonlGzip(products),prices:jsonlGzip(prices),today:new Date().toISOString().slice(0,10),maxAge});
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
const tiers={'0-7':0,'8-30':0,'31-90':0,'91-365':0,'366+':0};
for(const o of report.observations){const age=(Date.parse(report.checkedOn)-Date.parse(o.purchasedOn))/86400000;tiers[age<=7?'0-7':age<=30?'8-30':age<=90?'31-90':age<=365?'91-365':'366+']++;}
console.log(JSON.stringify({maxAge,tiers,byStore:Object.fromEntries([...new Set(report.observations.map(o=>o.store))].map(store=>[store,report.observations.filter(o=>o.store===store).length])),balearicObservations:report.observations.filter(o=>o.region==='Illes Balears').map(({ingredient,store,purchasedOn,price,amount,basis})=>({ingredient,store,purchasedOn,price,amount,basis})),diagnostics:report.diagnostics,scanned:report.scanned,spanish:report.spanish,accepted:report.observations.length,balearic:report.observations.filter(o=>o.region==='Illes Balears').length}));
