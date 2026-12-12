import fs from 'node:fs';
import {collectBranchCandidates} from './market-branch-match.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../data/market-branches.json',import.meta.url),'utf8'));
if(catalog.schema!==1||!Array.isArray(catalog.branches))throw Error('Invalid branch directory');
const rows=await collectBranchCandidates(catalog.branches);
const report={schema:1,checked:new Date().toISOString(),scope:'Palma and surroundings; review only',counts:{},rows};
for(const r of rows)report.counts[r.status]=(report.counts[r.status]||0)+1;
console.log(JSON.stringify(report,null,2));
fs.writeFileSync(new URL('../data/market-branch-review.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
