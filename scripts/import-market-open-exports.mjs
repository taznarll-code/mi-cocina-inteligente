import fs from 'node:fs';
import {jsonlGzip,importExports} from './market-open-export.mjs';
const [locations,products,prices,output]=process.argv.slice(2);
if(!locations||!products||!prices||!output)throw Error('Usage: locations.gz products.gz prices.gz output.json');
const report=await importExports({locations:jsonlGzip(locations),products:jsonlGzip(products),prices:jsonlGzip(prices),today:new Date().toISOString().slice(0,10)});
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({diagnostics:report.diagnostics,scanned:report.scanned,spanish:report.spanish,accepted:report.observations.length,balearic:report.observations.filter(o=>o.region==='Illes Balears').length}));
