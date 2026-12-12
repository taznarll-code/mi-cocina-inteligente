// Generate a refresh queue from the existing static coverage audit.
// This does not claim that a price is local, currently available, or stock-confirmed.
import fs from 'node:fs';
const input=JSON.parse(fs.readFileSync(new URL('../data/recipe-market-coverage.json',import.meta.url),'utf8'));
if(!Array.isArray(input.rows))throw Error('Invalid coverage audit');
const queue=input.rows.filter(r=>Array.isArray(r.currentStores)&&r.currentStores.length===0)
 .map(r=>({ingredient:r.ingredient,basis:r.basis,recipes:r.recipes,knownStores:r.stores,reason:'no-current-reference'}))
 .sort((a,b)=>b.recipes-a.recipes||a.ingredient.localeCompare(b.ingredient,'es'));
const report={schema:1,sourceAuditDate:input.date,scope:input.scope,targets:input.rows.length,pending:queue.length,queue};
console.log(JSON.stringify(report,null,2));
