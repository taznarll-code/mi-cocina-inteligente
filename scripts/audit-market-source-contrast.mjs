// Bounded, read-only contrast of current reviewed branch prices. Never changes prices.
import fs from 'node:fs';
import {contrastEvidence} from './market-source-contrast.mjs';
import {currentBranchPrices} from './market-branch-prices.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const catalog=read('../data/market-branch-prices.json'),directory=read('../data/market-branches.json');
const today=new Date().toISOString().slice(0,10);
const current=currentBranchPrices(catalog.observations,directory.branches,today);
const limit=10,offset=current.length?(Math.floor(Date.now()/86400000)*limit)%current.length:0;
const selected=Array.from({length:Math.min(limit,current.length)},(_,i)=>current[(offset+i)%current.length]);
const results=[];
for(const o of selected){
 const branch=directory.branches.find(b=>b.id===o.branchId);
 const check=await contrastEvidence(o,branch);
 results.push({branchId:o.branchId,ingredient:o.ingredient,source:o.source,...check});
 if([403,429].includes(check.http))break;
 await new Promise(r=>setTimeout(r,1500));
}
fs.mkdirSync('market-audit-output',{recursive:true});
const report={schema:1,today,totalCurrent:current.length,checked:results.length,results,note:'Read-only source contrast. No price, territory or stock confirmation.'};
fs.writeFileSync('market-audit-output/source-contrast.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
