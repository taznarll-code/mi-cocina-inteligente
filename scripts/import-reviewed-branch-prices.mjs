// Dry run by default. Explicit --write required; reject the entire batch if any conflict exists.
import fs from 'node:fs';
import {verifyPriceEvidence} from './market-price-evidence.mjs';
import {mergeReviewedBranchPrices} from './market-reviewed-import.mjs';
const input=process.argv.slice(2).filter(x=>x!=='--write');
if(input.length!==1)throw Error('Usage: node scripts/import-reviewed-branch-prices.mjs <reviewed-json> [--write]');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const dest=new URL('../data/market-branch-prices.json',import.meta.url);
const existing=read(dest),directory=read(new URL('../data/market-branches.json',import.meta.url)),incoming=read(input[0]);
if(existing.schema!==1||existing.currency!=='EUR'||directory.schema!==1||incoming.schema!==1||incoming.currency!=='EUR')throw Error('Invalid schema');
const today=new Date().toISOString().slice(0,10);
if(!Array.isArray(incoming.evidence)||!Array.isArray(incoming.observations))throw Error('Missing evidence register');
for(const o of incoming.observations){const branch=directory.branches.find(b=>b.id===o.branchId);const matches=incoming.evidence.filter(e=>verifyPriceEvidence(o,e,branch));if(matches.length!==1)throw Error('Missing or ambiguous reviewed evidence: '+o.branchId+' / '+o.ingredient);}
const result=mergeReviewedBranchPrices(existing.observations,incoming.observations,directory.branches,today);
console.log(JSON.stringify({today,accepted:result.accepted.length,duplicates:result.duplicates.length,rejected:result.rejected,writeRequested:process.argv.includes('--write')},null,2));
if(result.rejected.length)process.exitCode=1;
else if(process.argv.includes('--write')&&result.accepted.length){const tmp=new URL('../data/market-branch-prices.json.tmp',import.meta.url);fs.writeFileSync(tmp,JSON.stringify({...existing,observations:result.observations},null,2)+'\n');fs.renameSync(tmp,dest);}
