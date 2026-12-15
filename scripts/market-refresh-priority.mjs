// Generate refresh priorities from a freshly recomputed audit, never from stale coverage.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const audit=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('./audit-market.mjs',import.meta.url)),'--refresh-coverage'],{encoding:'utf8'}));
const input=JSON.parse(fs.readFileSync(new URL('../data/recipe-market-coverage.json',import.meta.url),'utf8'));
if(!Array.isArray(input.rows)||input.date!==audit.today)throw Error('Coverage not refreshed');
const queue=input.rows.filter(r=>Array.isArray(r.currentStores)&&r.currentStores.length===0)
 .map(r=>({ingredient:r.ingredient,basis:r.basis,recipes:r.recipes,knownStores:r.stores,reason:'no-current-reference'}))
 .sort((a,b)=>b.recipes-a.recipes||a.ingredient.localeCompare(b.ingredient,'es'));

// A current reference elsewhere is not evidence of availability in Mallorca.
// Keep a separate territorial review queue; never promote these records to local prices.
const territorialQueue=input.rows.filter(r=>Array.isArray(r.currentStores)&&r.currentStores.length>0)
 .map(r=>({ingredient:r.ingredient,basis:r.basis,recipes:r.recipes,currentStores:r.currentStores,reason:'local-coverage-not-established'}))
 .sort((a,b)=>b.recipes-a.recipes||a.ingredient.localeCompare(b.ingredient,'es'));
const report={schema:1,sourceAuditDate:input.date,scope:input.scope,targets:input.rows.length,pending:queue.length,queue,territorialReviewPending:territorialQueue.length,territorialQueue};
if(process.argv.includes('--write'))fs.writeFileSync(new URL('../data/market-refresh-priority.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
