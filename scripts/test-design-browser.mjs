import {chromium} from 'playwright';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url).pathname;

const screenshots=process.env.DESIGN_SCREENSHOTS; if(screenshots)fs.mkdirSync(screenshots,{recursive:true});
const origin='http://127.0.0.1:8765';
for(const width of [320,375,390,430,1280]){
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--single-process','--no-zygote']}:{}),headless:true});
 const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,locale:'es-ES',serviceWorkers:'block'});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{localStorage.setItem('mi-cocina-welcome-dismissed-v1','1');localStorage.setItem('mi-cocina-tutorial-auto-v2','0');});
 await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();const p=path.join(root,u.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return r.abort();return r.fulfill({contentType:({'.html':'text/html','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml'})[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
 await page.goto(origin+'/index.html');await page.getByRole('button',{name:'Continuar como invitado'}).click();await page.locator('#homeTodayTitle').waitFor();
 const measure=()=>page.evaluate(()=>({window:innerWidth,scroll:document.documentElement.scrollWidth,nav:document.querySelector('#tabs').getBoundingClientRect().toJSON()}));
 assert.ok((await measure()).scroll<=width,'Home overflow: '+width+' '+JSON.stringify(await measure()));
 assert.ok((await page.locator('#tabs button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height))).every(n=>n>=44));
 assert.equal(await page.locator('#homeTodayTitle').innerText(),'Tu cocina, hoy');
 assert.equal(await page.locator('.home-stat').count(),3);
 assert.ok(await page.locator('#appStatus').isHidden());
 if(screenshots&&(width===390||width===1280))await page.screenshot({path:path.join(screenshots,'home-'+width+'.png')});
 await page.locator('.home-quick button').first().click();await page.locator('#receiptText').waitFor();await page.locator('#tabs [data-tab="inicio"]').click();
 await page.getByRole('button',{name:'Herramientas'}).click();assert.ok((await measure()).scroll<=width,'Menu overflow '+width);
 if(screenshots&&width===390)await page.screenshot({path:path.join(screenshots,'menu-390.png')});
 await page.locator('#kitchenMenu [data-tab="tickets"]').click();await page.locator('#receiptText').waitFor();
 if(screenshots&&width===390)await page.screenshot({path:path.join(screenshots,'ticket-390.png')});
 await page.locator('#tabs [data-tab="inventario"]').click();assert.equal(await page.locator('#tabs [aria-current="page"]').getAttribute('data-tab'),'inventario');

 assert.ok((await measure()).scroll<=width,'Empty pantry overflow '+width);
 const form=page.locator('#addFood'),state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('micocina_v1')||'null'));
 await form.locator('[name=name]').fill('Leche entera UHT');
 await form.getByRole('button',{name:/Leche entera UHT · 1 l/}).first().click();
 assert.equal(await form.locator('[name=qty]').inputValue(),'1');
 assert.equal(await form.locator('[name=unit]').inputValue(),'l');
 assert.equal(await form.locator('[name=place]').inputValue(),'Despensa');
 await form.locator('#pantryPackOptions>summary').click();
 await form.locator('#pantryUseFormat').click();
 await form.locator('[name=packCount]').fill('3');
 assert.equal(await form.locator('[name=qty]').inputValue(),'3');
 assert.match(await form.locator('#pantryPackPreview').innerText(),/Total: 3 l/);
 await form.getByRole('button',{name:'+ Añadir alimento',exact:true}).click();
 assert.match(await form.locator('#pantryAddStatus').innerText(),/Añadido: Leche entera UHT · 3 l · Guardado en este dispositivo/);
 let record=(await state()).pantry.find(x=>x.name==='Leche entera UHT');
 assert.equal(record.qty,3);assert.equal(record.expiry,'');assert.deepEqual(record.packageFormat,{count:3,amount:1,unit:'l'});
 await form.locator('[name=name]').fill('Manzana de prueba');await form.locator('[name=place]').selectOption('Nevera');await form.getByRole('button',{name:'+ Añadir alimento',exact:true}).click();
 assert.equal((await state()).pantry.length,2);
 await page.locator('[data-pantry-filter="Despensa"]').click();assert.equal(await page.locator('[data-pantry-row]:visible').count(),1);
 await page.locator('#pantrySearch').fill('manzana');assert.equal(await page.locator('[data-pantry-row]:visible').count(),0);
 await page.locator('[data-pantry-filter="all"]').click();assert.equal(await page.locator('[data-pantry-row]:visible').count(),1);
 await page.locator('#pantryClearFilter').click();assert.equal(await page.locator('[data-pantry-row]:visible').count(),2);
 const row=page.locator('[data-pantry-row]').filter({hasText:'Leche entera UHT'});
 await row.getByRole('button',{name:'Editar'}).click();await page.locator('#pantryEditDialog [name=qty]').fill('2');
 await page.locator('#pantryEditDialog').getByRole('button',{name:'Guardar cambios'}).click();
 assert.equal((await state()).pantry.find(x=>x.name==='Leche entera UHT').qty,2);
 assert.ok((await measure()).scroll<=width,'Populated pantry overflow '+width);
 if(screenshots&&(width===390||width===1280)){await page.screenshot({path:path.join(screenshots,'pantry-'+width+'.png')});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(screenshots,'pantry-top-'+width+'.png')});}

 assert.deepEqual(errors,[]);console.log('PASS viewport',width);await browser.close();
}
