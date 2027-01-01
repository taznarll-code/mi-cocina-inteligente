const {test}=require('node:test');
const assert=require('node:assert/strict');
const {recipes}=require('../src/catalog');
const {preparationSteps,ingredientAvailability,missingForShopping,timerRemaining,timerText}=require('../src/cooking');
test('all 317 recipes preserve full preparation after splitting',()=>{for(const r of recipes){const steps=preparationSteps(r.preparation);assert.ok(steps.length);assert.equal(steps.join(' '),r.preparation.trim().replace(/\s+/g,' '));}});
test('decimals and punctuation remain in instructions',()=>assert.deepEqual(preparationSteps('Añade 2.5 ml. Cocina. Sirve.'),['Añade 2.5 ml.','Cocina.','Sirve.']));
test('pantry match ignores accents and case without false partial matches',()=>assert.deepEqual(ingredientAvailability([{name:'Limón'},{name:'Aceite de oliva'}],[{name:' LIMON '},{name:'Aceite'}]).map(i=>i.inPantry),[true,false]));
test('missing ingredients exclude pantry and open shopping items, not already purchased items',()=>assert.deepEqual(missingForShopping([{name:'Tomate'},{name:'Sal'},{name:'Arroz'},{name:'Arroz'}],[{name:'tomate'}],[{name:'SAL',done:false},{name:'Arroz',done:true}]).map(i=>i.name),['Arroz']));
test('deadline timer rounds up, catches up after backgrounding and never goes negative',()=>{assert.equal(timerRemaining(60100,100),60);assert.equal(timerRemaining(60100,59500),1);assert.equal(timerRemaining(60100,80000),0);assert.equal(timerText(65),'01:05');});
