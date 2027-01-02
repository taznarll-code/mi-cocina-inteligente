const {test}=require('node:test');
const assert=require('node:assert/strict');
const {recipes}=require('../src/catalog');
const {preparationSteps,ingredientAvailability,missingForShopping,timerRemaining,timerText}=require('../src/cooking');
test('all imported recipes preserve full preparation after splitting',()=>{for(const r of recipes){const steps=preparationSteps(r.preparation);assert.ok(steps.length);assert.equal(steps.join(' '),r.preparation.trim().replace(/\s+/g,' '));}});
test('decimals and punctuation remain in instructions',()=>assert.deepEqual(preparationSteps('Añade 2.5 ml. Cocina. Sirve.'),['Añade 2.5 ml.','Cocina.','Sirve.']));
test('pantry match ignores accents and case without false partial matches',()=>assert.deepEqual(ingredientAvailability([{name:'Limón'},{name:'Aceite de oliva'}],[{name:' LIMON '},{name:'Aceite'}]).map(i=>i.inPantry),[true,false]));
test('missing ingredients exclude pantry and open shopping items, not already purchased items',()=>assert.deepEqual(missingForShopping([{name:'Tomate'},{name:'Sal'},{name:'Arroz'},{name:'Arroz'}],[{name:'tomate'}],[{name:'SAL',done:false},{name:'Arroz',done:true}]).map(i=>i.name),['Arroz']));
test('deadline timer rounds up, catches up after backgrounding and never goes negative',()=>{assert.equal(timerRemaining(60100,100),60);assert.equal(timerRemaining(60100,59500),1);assert.equal(timerRemaining(60100,80000),0);assert.equal(timerText(65),'01:05');});

const {cookingTimer,togglePrepared}=require('../src/cooking');
test('pause/resume preserves remaining time across elapsed wall clock',()=>{
 let t=cookingTimer({left:300,deadline:null},{type:'start'},1000);
 t=cookingTimer(t,{type:'pause'},62000);assert.deepEqual(t,{left:239,deadline:null});
 t=cookingTimer(t,{type:'start'},200000);assert.equal(timerRemaining(t.deadline,201000),238);
});
test('timer adjustments respect active deadline, 1 second minimum and 180 minute maximum',()=>{
 let t=cookingTimer({left:300,deadline:300000},{type:'adjust',seconds:60},1000);assert.equal(t.deadline,360000);
 t=cookingTimer(t,{type:'adjust',seconds:-300},359000);assert.equal(timerRemaining(t.deadline,359000),1);
 assert.equal(cookingTimer({left:10799,deadline:null},{type:'adjust',seconds:300},0).left,10800);
 assert.deepEqual(cookingTimer({left:1,deadline:1},{type:'adjust',seconds:60},2),{left:1,deadline:1});
});
test('ingredient checklist uses stable row indices, never alters pantry',()=>{
 let a=togglePrepared([],0,2);assert.deepEqual(a,[0]);assert.deepEqual(togglePrepared(a,1,2),[0,1]);assert.deepEqual(togglePrepared(a,0,2),[]);assert.equal(togglePrepared(a,2,2),a);
});
