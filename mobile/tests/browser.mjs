import {openLocalFixture} from '../../scripts/test-local-fixture.mjs';
import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
const directory=path.resolve(fileURLToPath(new URL('../www/',import.meta.url)));
const requests=[];
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 const resolved=path.resolve(directory,name);
 if(!resolved.startsWith(directory+path.sep)||!fs.existsSync(resolved)||!fs.statSync(resolved).isFile()){res.writeHead(404);res.end();return}
 requests.push(name);
 const contentType=({'.html':'text/html','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.mjs':'application/javascript','.wasm':'application/wasm'})[path.extname(resolved)]||'application/octet-stream';
 res.writeHead(200,{'Content-Type':contentType});res.end(fs.readFileSync(resolved));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 const errors=[],remote=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('mi-cocina-tutorial-auto-v2','0'));
 await page.context().route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin){remote.push(u.href);return route.abort()}
  return route.continue();
 });
 await page.goto(origin+'/');
 await openLocalFixture(page);
 const routes=await page.locator('#kitchenShell [data-tab]').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.dataset.tab))]);
 assert.deepEqual([...routes].sort(),["ajustes","alarmas","auditoria","biblioteca","catalogo","clasificacion","compra","escaner","familia","fotosrecetas","gastos","habitos","inicio","insignias","inventario","misiones","misrecetas","novedades","perfil","preferencias","recetas","recompensas","referidos","semanal","soporte","tickets","vision","voz"]);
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
 await page.reload();await openLocalFixture(page);
 const pantry=await page.evaluate(()=>JSON.parse(localStorage.getItem('micocina_v1')).pantry);
 assert.equal(pantry.find(x=>x.name==='Tomate nativo de prueba').qty,2);
 await page.evaluate(()=>go('tickets'));
 await page.locator('#receiptText').fill('MERCADONA, S.A.\n07600 PALMA\n19/12/2026\nDescripción P. Unit Imp.(€)\n1 BAGUETTE 0,57\nTOTAL (€) 0,57');
 await page.getByRole('button',{name:'Preparar productos'}).click();
 await page.getByRole('heading',{name:'1 ingrediente reconocido'}).waitFor();
 assert.equal(await page.getByLabel('Código postal de la tienda (necesario para identificar zona)').inputValue(),'07600');
 // The actual bundled Spanish OCR processes a synthetic receipt with no access to the Internet.
 const png=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=1100;canvas.height=850;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,1100,850);ctx.fillStyle='#000';ctx.font='48px sans-serif';
  ['MERCADONA, S.A.','07600 PALMA','19/12/2026','Descripcion P. Unit Imp.','1 BAGUETTE          0,57','TOTAL               0,57','TARJETA BANCARIA    0,57'].forEach((line,i)=>ctx.fillText(line,75,90+i*90));
  return canvas.toDataURL('image/png').split(',')[1];
 });
 page.on('dialog',d=>d.accept());
 await page.getByLabel('Seleccionar imagen de la galería').setInputFiles({name:'ticket.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await page.waitForFunction(()=>!receiptOCRBusy&&receiptOCRVariants.length>0,null,{timeout:120000});
 const ocr=await page.locator('#receiptText').inputValue();
 assert.match(ocr,/BAGUETTE/i);assert.match(ocr,/0[,.]57/);assert.match(ocr,/07600/);
 assert.ok(requests.includes('ocr/worker.min.js'));assert.ok(requests.includes('ocr/lang/spa.traineddata'));
 assert.ok(requests.some(r=>r.startsWith('ocr/core/')&&r.endsWith('.wasm.js')));
 assert.equal(remote.some(u=>/tesseract|projectnaptha|traineddata|jsdelivr/i.test(u)),false);
 console.log('PASS: actual offline Spanish OCR, synthetic receipt with recognized product, postal code and price');
 await page.evaluate(()=>go('ajustes'));
 assert.match(await page.locator('#app').innerText(),/edición móvil de prueba/i);
 assert.equal(await page.evaluate(()=>premiumTestVisible()),false);
 assert.deepEqual(errors,[]);
 console.log('PASS: '+routes.length+' native routes, offline pantry persistence, ticket preparation and native settings; external requests blocked for test.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
