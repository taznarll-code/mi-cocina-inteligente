import fs from 'node:fs';
import {collectBranchCandidates,matchBranch,osmCandidate} from './market-branch-match.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../data/market-branches.json',import.meta.url),'utf8'));
if(catalog.schema!==1||!Array.isArray(catalog.branches))throw Error('Invalid branch directory');
const local=process.argv[2];
let rows;
if(local){
 const data=JSON.parse(fs.readFileSync(local,'utf8'));
 if(!Array.isArray(data.elements)||!data.elements.length)throw Error('Empty regional extract');
 const items=data.elements.map(osmCandidate).filter(Boolean);
 if(!items.length)throw Error('No valid supermarket geometry');
 rows=catalog.branches.map(b=>matchBranch(b,items));
}else rows=await collectBranchCandidates(catalog.branches);
const report={schema:1,checked:new Date().toISOString(),scope:'Palma and surroundings; review only',source:local?'Geofabrik Balearic Islands OSM extract':'Overpass',attribution:'© OpenStreetMap contributors; ODbL https://www.openstreetmap.org/copyright',counts:{},rows};
for(const r of rows)report.counts[r.status]=(report.counts[r.status]||0)+1;
console.log(JSON.stringify(report,null,2));
fs.writeFileSync(new URL('../data/market-branch-review.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
