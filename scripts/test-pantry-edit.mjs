import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const a=html.indexOf('function pantryValidatedFields('),b=html.indexOf('function pantryEdit(id)',a);
assert.ok(a>=0&&b>a);
const lot1={id:'a',name:'Leche',qty:1,unit:'l',place:'Nevera',expiry:'2026-12-15',expiryType:'Caducidad',barcode:'1234567890128',ingredientAlias:'leche'};
const lot2={...lot1,id:'b',expiry:'2026-12-22'};
const db={pantry:[lot1,lot2],foodEntryLog:[{id:'historic'}]};
const ctx=vm.createContext({db});
vm.runInContext(html.slice(a,b),ctx);
const valid={name:' Leche ',qty:'0.5',unit:'l',place:'Nevera',expiry:'2026-12-16',expiryType:'Caducidad'};
assert.equal(ctx.pantryEditRecord('a',valid),true);
assert.equal(lot1.qty,.5);assert.equal(lot1.name,'Leche');assert.equal(lot1.expiry,'2026-12-16');assert.equal(lot1.barcode,'1234567890128');assert.equal(lot1.ingredientAlias,'leche');
assert.equal(lot2.qty,1);assert.equal(lot2.expiry,'2026-12-22');assert.equal(db.pantry.length,2);assert.equal(db.foodEntryLog.length,1);
for(const patch of [{name:' '},{name:'a'.repeat(121)},{qty:0},{qty:-1},{qty:Infinity},{qty:100001},{unit:'oz'},{place:'Otro'},{expiry:'2026-02-30'},{expiryType:'Otro'}]){
 const before=JSON.stringify(db);assert.equal(ctx.pantryEditRecord('a',{...valid,...patch}),false);assert.equal(JSON.stringify(db),before);
}
assert.equal(ctx.pantryEditRecord('missing',valid),false);
assert.ok(ctx.pantryValidatedFields({...valid,expiry:''}));
assert.ok(ctx.pantryValidatedFields({...valid,expiry:'2024-02-29'}));
assert.ok(html.includes('id="pantryEditDialog"'));assert.ok(html.includes('onclick="pantryEdit('));
console.log('PASS: pantry edit validation, lot identity, metadata preservation and unchanged purchase history');
