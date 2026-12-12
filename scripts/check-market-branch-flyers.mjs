import fs from 'node:fs';
import {collectBranchFlyers} from './market-branch-flyers.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../data/market-branches.json',import.meta.url),'utf8'));
if(catalog.schema!==1||!Array.isArray(catalog.branches))throw Error('Invalid branch directory');
const offset=Math.floor(Date.now()/86400000)*8;
const result=await collectBranchFlyers(catalog.branches,{offset});
const report={schema:1,checked:new Date().toISOString(),note:'Discovered links only; branch scope and dates require independent evidence.',...result};
fs.writeFileSync(new URL('../data/market-branch-flyer-review.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({checks:result.checks,candidates:result.candidates.length,eligibleSources:result.eligibleSources}));
