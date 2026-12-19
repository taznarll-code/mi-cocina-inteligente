import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const extract=(name,end)=>{const a=html.indexOf('function '+name+'('),b=html.indexOf(end,a);assert.ok(a>=0&&b>a,name);return html.slice(a,b);};
const code=extract('marketDirectoryMatch','let marketBranchDirectory=')+extract('branchBasketCosts','let marketBranchPriceRows=')+extract('optimizeBranchBasket','function renderBranchBasketPanel(')+extract('renderBranchBasketPanel','function marketLocalScopeAllowed(');
const browser=await chromium.launch();
try{
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:850}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Isolated browser harness: actual inline comparator functions; mock matching and prices only.
  await page.route('http://127.0.0.1:8765/__comparator_fixture__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main id="root"></main>'}));
  await page.goto('http://127.0.0.1:8765/__comparator_fixture__');
  await page.addScriptTag({content:code+`
  const internationalSpanishCatalogAllowed=()=>true;
  const marketGeoChain=n=>n;
  const marketIngredientKey=n=>String(n).trim().toLowerCase();
  const marketBranchDirectory=[{id:'a',store:'Aldi',name:'Prueba A',country:'ES',osmId:'a'},{id:'b',store:'Lidl',name:'Prueba B',country:'ES',osmId:'b'}];
  const places=[{name:'Aldi',branchId:'a',distance:1},{name:'Lidl',branchId:'b',distance:1}];
  const items=[{name:'arroz',qty:750,unit:'g'},{name:'leche',qty:1,unit:'l'}];
  const obs=(branchId,store,ingredient,basis,amount,price)=>({branchId,store,ingredient,basis,amount,price,description:'fixture',scope:'branch',status:'reviewed',stockConfirmed:false,currency:'EUR',scopeEvidence:'synthetic test only',source:store==='Aldi'?'https://www.aldi.es/fixture-test-only':'https://www.lidl.es/fixture-test-only',checked:'2026-12-12',validFrom:'2026-12-12',validUntil:'2026-12-12'});
  let marketBranchPriceRows=[obs('a','Aldi','arroz','kg',.5,1),obs('a','Aldi','leche','l',1,10),obs('b','Lidl','leche','l',1,1)];
  window.renderFixture=()=>{const root=document.querySelector('#root');root.replaceChildren();renderBranchBasketPanel(root,places,items,'2026-12-12',.25)};
  window.partialFixture=()=>{marketBranchPriceRows=marketBranchPriceRows.filter(o=>o.ingredient==='arroz');renderFixture()};
  window.mixedFixture=()=>{items.splice(0,items.length,{name:'arroz',qty:1,unit:'kg'},{name:'arroz',qty:500,unit:'g'});const group={purchaseMode:'fixed_pack',formatGroup:'rice-fixture',formatEvidence:'synthetic same product review'};marketBranchPriceRows=[{...obs('a','Aldi','arroz','kg',1,2),...group,description:'fixture 1 kg'},{...obs('a','Aldi','arroz','kg',.6,1.3),...group,description:'fixture 600 g'}];renderFixture()};
  window.invalidSourceFixture=()=>{marketBranchPriceRows=marketBranchPriceRows.map(o=>({...o,source:'https://www.aldi.es.example.invalid/test'}));renderFixture()};
  renderFixture();`});
  const root=page.locator('#root');
  assert.deepEqual(errors,[],'Comparator fixture initialization');
  assert.match(await root.innerText(),/Stock no confirmado/);
  assert.match(await root.innerText(),/línea recta/);
  assert.match(await root.innerText(),/Total: 4\.00 €/);
  assert.match(await root.innerText(),/arroz \(2 × fixture/);
  assert.match(await root.innerText(),/compra 1000 g · sobran 250 g/);
  await root.getByLabel('Máximo de supermercados:').selectOption('1');
  assert.match(await root.innerText(),/Total: 12\.50 €/);
  assert.equal(await root.getByRole('heading',{name:'Máximo ahorro',exact:false}).count(),0);
  await page.evaluate(()=>window.renderFixture());
  assert.equal(await root.getByLabel('Máximo de supermercados:').inputValue(),'1');
  await root.getByLabel('Máximo de supermercados:').selectOption('2');
  await root.getByLabel('Ahorro mínimo para más paradas (€):').fill('100');
  await root.getByLabel('Ahorro mínimo para más paradas (€):').press('Tab');
  assert.match(await root.innerText(),/Equilibrio inteligente · 1 tienda/);
  assert.match(await root.innerText(),/Máximo ahorro · 2 tienda/);
  await page.evaluate(()=>window.partialFixture());
  assert.match(await root.innerText(),/Sin precios suficientes para recomendar una cesta completa/);
  assert.equal(await root.getByRole('heading',{name:'Equilibrio inteligente',exact:false}).count(),0);
  await page.evaluate(()=>window.mixedFixture());
  assert.match(await root.innerText(),/Total: 3\.80 €/);
  assert.match(await root.innerText(),/1 × fixture 600 g \+ 1 × fixture 1 kg/);
  assert.match(await root.innerText(),/compra 1600 g · sobran 100 g/);
  await page.evaluate(()=>window.invalidSourceFixture());
  assert.match(await root.innerText(),/Sin precios suficientes para recomendar una cesta completa/);
  assert.deepEqual(errors,[]);
  console.log('PASS: comparator browser fixture at '+width+'px');
  await page.close();
 }
}finally{await browser.close();}
