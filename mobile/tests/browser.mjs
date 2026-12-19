import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const directory=path.resolve(fileURLToPath(new URL('../www/',import.meta.url))),origin='https://localhost';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 const errors=[],remote=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('mi-cocina-tutorial-auto-v2','0'));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin){remote.push(u.origin);return route.abort()}
  const name=u.pathname==='/'?'index.html':u.pathname.slice(1);
  const resolved=path.resolve(directory,name);
  if(!resolved.startsWith(directory+path.sep)||!fs.existsSync(resolved)||!fs.statSync(resolved).isFile())return route.abort();
  const contentType=({'.html':'text/html','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.mjs':'application/javascript'})[path.extname(resolved)]||'application/octet-stream';
  return route.fulfill({contentType,body:fs.readFileSync(resolved)});
 });
 await page.goto(origin+'/');
 await page.getByRole('button',{name:'Continuar como invitado'}).click();
 const routes=await page.locator('#kitchenShell [data-tab]').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.dataset.tab))]);
 assert.equal(routes.length,25);
 for(const route of routes){
  await page.evaluate(t=>go(t),route);
  assert.ok(await page.locator('#app').innerText());
  assert.equal(await page.locator('#sectionTutorialEntry button').count(),1);
 }
 await page.evaluate(()=>go('inventario'));
 const food=page.locator('#addFood');
 await food.locator('[name=name]').fill('Tomate nativo de prueba');
 await food.locator('[name=qty]').fill('2');
 await food.locator('[name=unit]').selectOption('ud');
 await food.getByRole('button',{name:'+ Añadir alimento',exact:true}).click();
 await page.reload();await page.getByRole('button',{name:'Continuar como invitado'}).click();
 const pantry=await page.evaluate(()=>JSON.parse(localStorage.getItem('micocina_v1')).pantry);
 assert.equal(pantry.find(x=>x.name==='Tomate nativo de prueba').qty,2);
 await page.evaluate(()=>go('tickets'));
 await page.locator('#receiptText').fill('MERCADONA, S.A.\n07600 PALMA\n19/12/2026\nDescripción P. Unit Imp.(€)\n1 BAGUETTE 0,57\nTOTAL (€) 0,57');
 await page.getByRole('button',{name:'Preparar productos'}).click();
 await page.getByRole('heading',{name:'1 ingrediente reconocido'}).waitFor();
 assert.equal(await page.getByLabel('Código postal de la tienda (necesario para identificar zona)').inputValue(),'07600');
 await page.evaluate(()=>go('ajustes'));
 assert.match(await page.locator('#app').innerText(),/edición móvil de prueba/i);
 assert.equal(await page.evaluate(()=>premiumTestVisible()),false);
 assert.deepEqual(errors,[]);
 console.log('PASS: 25 native routes, offline pantry persistence, ticket preparation and native settings; external requests blocked for test.');
}finally{await browser.close()}
