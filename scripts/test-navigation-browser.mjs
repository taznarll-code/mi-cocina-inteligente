import {openLocalFixture} from './test-local-fixture.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:process.env.CHROMIUM_PATH?['--no-sandbox','--no-zygote']:[]});
const origin='http://127.0.0.1:8765';
try{
for(const width of [320,390,1280]){
 const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
 await page.addInitScript(()=>{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(ok,fail)=>fail({code:1})}});localStorage.setItem('mi-cocina-welcome-dismissed-v1','1');localStorage.setItem('mi-cocina-tutorial-auto-v2','0');});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.origin===origin&&u.pathname==='/index.html')return r.fulfill({contentType:'text/html',body:html});
 if(u.origin===origin&&['/international.js','/international-settings.js'].includes(u.pathname))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(new URL('..'+u.pathname,import.meta.url))});
 if(u.origin===origin&&u.pathname.startsWith('/data/')){
 const path=u.pathname.slice(1);if(/^data\/[a-zA-Z0-9_.-]+$/.test(path)&&fs.existsSync(new URL('../'+path,import.meta.url)))return r.fulfill({contentType:'application/json',body:fs.readFileSync(new URL('../'+path,import.meta.url))});
 }
 return r.abort();
 });
 await page.goto(origin+'/index.html');
 assert.equal(await page.locator('#welcomeTutorial[open]').count(),0);
 await openLocalFixture(page);
 const destinations=await page.locator('#kitchenShell [data-tab]').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.dataset.tab))]);
 assert.equal(destinations.length,28);
 const hiddenRoutes=["biblioteca","voz","vision","auditoria","fotosrecetas","misiones","clasificacion","insignias","recompensas"]; 
 assert.deepEqual((await page.locator('#kitchenMenu [data-tab][hidden]').evaluateAll(nodes=>nodes.map(n=>n.dataset.tab))).sort(),hiddenRoutes.slice().sort());
 assert.equal(destinations.filter(t=>!hiddenRoutes.includes(t)).length,19);
 assert.ok(destinations.includes('referidos'));
 assert.equal(await page.locator('#tabs [data-tab="escaner"]').count(),0);
 assert.equal(await page.locator('#kitchenMenu [data-tab="escaner"]').count(),1);
 await page.locator('#tabs [data-tab="novedades"]').click();
 assert.equal(await page.locator('.news-post').count(),6);
 assert.ok(await page.locator('.news-editorial').count());
 assert.ok(await page.locator('.news-recipe').count());
 await page.locator('[data-news-filter="recipes"]').click();
 assert.equal(await page.locator('.news-editorial').count(),0);
 await page.locator('#newsMore').click();
 assert.equal(await page.locator('.news-recipe').count(),12);
 await page.locator('.news-recipe button').first().click();
 await page.locator('#recipeDetail[open]').waitFor();
 await page.locator('#recipeDetail .recipe-close').click();
 await page.locator('[data-news-filter="all"]').click();
 assert.ok(await page.locator('.news-editorial').count());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'News overflow');

 for(const tab of destinations){
 const menu=page.locator('#kitchenMenu');
 const nav=page.locator('#tabs [data-tab="'+tab+'"]');
 if(hiddenRoutes.includes(tab)){
 assert.equal(await menu.locator('[data-tab="'+tab+'"]').isVisible(),false);
 await page.evaluate(t=>go(t),tab);
 }else if(await nav.count())await nav.click();
 else{
 if(!(await menu.isVisible()))await page.locator('#kitchenMenuToggle').click();
 await menu.locator('[data-tab="'+tab+'"]').first().click();
 }
 assert.ok(await page.locator('#app').innerText(),'Empty screen '+tab+' at '+width);
 await page.locator('#sectionTutorialEntry button').click();
 await page.locator('#welcomeTutorial[open]').waitFor();
 assert.match(await page.locator('#welcomeTutorial').innerText(),/1 \/ [3-5]/);
 await page.locator('#welcomeTutorial button').last().click();
 assert.equal(await page.locator('#welcomeTutorial[open]').count(),0);
 assert.ok(await page.locator('#kitchenShell [data-tab="'+tab+'"].active').count(),'Inactive route '+tab);
 assert.deepEqual(errors,[],'JavaScript error in '+tab+' at '+width);
 }
 console.log('PASS: all '+destinations.length+' isolated local-storage navigation routes at '+width+'px');
 await page.locator('#tabs [data-tab="inventario"]').click();
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('micocina_v1')||'null'));
 const food=page.locator('#addFood');
 await food.locator('[name=name]').fill('Tomate de prueba');
 await food.locator('[name=qty]').fill('2');
 await food.locator('[name=unit]').selectOption('ud');
 await food.getByRole('button',{name:'+ Añadir alimento',exact:true}).click();
 assert.equal((await state()).pantry.find(x=>x.name==='Tomate de prueba').qty,2);
 await page.locator('#tabs [data-tab="compra"]').click();
 const shop=page.locator('#addShopping');
 const market=page.locator('#internationalShoppingMarket select').nth(1);
 assert.equal(await market.inputValue(),'');
 assert.equal(await page.locator('[data-shopping-destination]').count(),0);
 await market.selectOption('ES');
 assert.equal(await page.locator('[data-shopping-destination]').count(),1);
 await market.selectOption('DE');
 assert.equal(await page.locator('[data-shopping-destination]').count(),0);
 assert.ok(await page.locator('#internationalShoppingMarket').innerText());
 const add=async(name,qty)=>{await shop.locator('[name=name]').fill(name);await shop.locator('[name=qty]').fill(qty);await shop.getByRole('button',{name:'Añadir a la lista'}).click()};
 page.on('dialog',d=>d.accept());
 await add('   ','1');
 assert.equal((await state()).shopping.length,0);
 await add('Leche de prueba','2');
 await add('Leche de prueba','3');
 assert.equal((await state()).shopping.length,1);
 assert.equal((await state()).shopping[0].qty,5);
 const item=page.locator('#app .item').filter({hasText:'Leche de prueba'}).first();
 await item.locator('input[type=checkbox]').check();
 assert.equal((await state()).shopping[0].done,true);
 await item.getByRole('button',{name:'Guardar en despensa'}).click();
 assert.equal((await state()).shopping.length,0);
 assert.equal((await state()).pantry.find(x=>x.name==='Leche de prueba').qty,5);
 await page.reload();
 await openLocalFixture(page);
 await page.locator('#tabs [data-tab="inventario"]').click();
 assert.equal((await state()).pantry.length,2);
 assert.deepEqual(errors,[]);
 console.log('PASS: pantry creation, shopping validation, merging, purchase and persistence at '+width+'px');
 await page.locator('#tabs [data-tab="compra"]').click();
 await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:ok=>ok({coords:{latitude:37.436,longitude:-2.722,accuracy:25}})}}));
 await page.locator('#internationalShoppingMarket select').first().selectOption('es');
 await page.locator('#internationalShoppingMarket').getByRole('button',{name:'Detectar mercado por ubicación'}).click();
 const caniles=page.locator('[data-market-pilot-directory]');
 await caniles.getByText('Francisco y María Gracia',{exact:true}).waitFor();
 assert.equal(await caniles.getByText('Aris',{exact:true}).count(),1);
 assert.equal(await caniles.getByText('Carretera Caniles',{exact:true}).count(),1);
 assert.match(await caniles.innerText(),/Distancia, precio y stock de sucursal todavía sin confirmar/);
 assert.equal(await caniles.getByRole('link',{name:'Ficha oficial y folleto'}).count(),3);
 assert.equal(await page.locator('#internationalShoppingMarket select').nth(1).inputValue(),'');
 assert.deepEqual(errors,[]);
 console.log('PASS: Caniles auto market, official directory fallback and no fabricated prices at '+width+'px');
 const radii=[];
 await page.route("**/data/market-andalucia-inventory.json",route=>route.fulfill({contentType:"application/json",body:JSON.stringify({schema:1,license:"ODbL-1.0",records:[]})}));
 await page.route('https://overpass-api.de/api/interpreter',async route=>{
  const query=new URLSearchParams(route.request().postData()).get('data');
  const radius=Number(query.match(/around:(\d+),/)[1]);
  radii.push(radius);
  const stores=[{type:'node',id:111,lat:37.436,lon:-2.702,tags:{name:'Covirán fixture'}},{type:'node',id:222,lat:37.436,lon:-2.652,tags:{name:'Lidl fixture'}},{type:'node',id:333,lat:37.436,lon:-2.562,tags:{name:'Aldi fixture'}}];
  await route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({elements:stores.slice(0,radius<=5100?1:radius<=10100?2:3)})});
 });
 await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:ok=>{setTimeout(()=>ok({coords:{latitude:37.436,longitude:-2.722,accuracy:25}}),0);return 1},clearWatch:()=>{}}}));
 const geo=page.locator('[data-market-geo]').first();
 assert.deepEqual(await geo.locator('select').first().locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)),['5','10','20','30','50']);
 assert.equal(await geo.getByLabel('Ampliar automáticamente hasta 50 km si faltan tiendas o precios').isChecked(),true);
 await geo.getByRole('button',{name:'Activar distancias cercanas'}).click();
 await geo.getByText('3 supermercados encontrados · 20 km.',{exact:false}).waitFor();
 assert.deepEqual(radii,[5100,10100,20100]);
 assert.equal(await geo.getByText('Aldi fixture',{exact:true}).count(),1);
 await page.locator('[data-shopping-destination] .market-destination-card').first().waitFor();
 assert.equal(await page.locator('[data-shopping-destination] .market-destination-card').count(),3);
 assert.equal(await page.locator('[data-shopping-destination] .market-destination-coverage[data-complete=true]').count(),0);
 assert.match(await page.locator('[data-shopping-destination] .market-destination-card').first().innerText(),/km en línea recta/);

 assert.deepEqual(errors,[]);
 console.log('PASS: Caniles rural expansion stops at 20 km with three chains ('+width+'px)');
 await page.evaluate(()=>go('tickets'));
 const today=await page.evaluate(()=>weeklyDate(0));
 const [year,month,day]=today.split('-');
 await page.locator('#receiptText').fill('MERCADONA, S.A.\n07600 PALMA\n'+day+'/'+month+'/'+year+' 09:46\nDescripción P. Unit Imp.(€)\n1 BAGUETTE 0,57\n1 BOLSA PLASTICO 0,15\nTOTAL (€) 0,72\nTARJETA BANCARIA 0,72\nIVA BASE IMPONIBLE CUOTA\nTOTAL 0,69 0,03');
 await page.getByRole('button',{name:'Preparar productos'}).click();
 assert.equal(await page.getByLabel('Guardar precios de los ingredientes del recetario').isChecked(),true);
 assert.equal(await page.getByText('Opciones avanzadas y correcciones',{exact:true}).isVisible(),true);
 assert.equal(await page.getByLabel('Preparar importe de gasto (personal o compartido)').isVisible(),false);
 assert.equal(await page.getByLabel('Fecha de compra').isVisible(),false);
 assert.equal(await page.getByLabel('Fecha de compra').inputValue(),today);
 assert.equal(await page.getByLabel('Código postal de la tienda (necesario para identificar zona)').inputValue(),'07600');
 let saveDialogs=0;const countSaveDialog=()=>saveDialogs++;page.on('dialog',countSaveDialog);
 await page.getByRole('button',{name:'Confirmar y guardar ticket'}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('micocina_v1')||'null')?.receiptPrices?.length===1);
 page.off('dialog',countSaveDialog);assert.equal(saveDialogs,0);
 const receiptState=await state();
 assert.equal(receiptState.pantry.length,2);
 assert.equal(receiptState.receiptPrices[0].name,'Pan');
 assert.equal(receiptState.receiptPrices[0].formatUnconfirmed,true);
 assert.equal(await page.evaluate(()=>receiptRewardTotal(db)),100);
 assert.ok(receiptState.receiptPrices.every(r=>r.date===today&&r.storePostal==='07600'&&r.evidence==='user_reviewed_ticket'));
 assert.deepEqual(errors,[]);
 console.log('PASS: private reviewed receipt price-only import, actual date and zone, no pantry mutations ('+width+'px)');

 await page.evaluate(()=>go('tickets'));
 await page.locator('#receiptText').fill('MERCADONA, S.A.\n07600 PALMA\n'+day+'/'+month+'/'+year+' 09:46\nDescripción P. Unit Imp.(€)\n1 GARBANZO M.COCIDO 0,80\nTOTAL (€) 0,80');
 await page.getByRole('button',{name:'Preparar productos'}).click();
 await page.getByRole('button',{name:'Confirmar y guardar ticket'}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('micocina_v1')||'null')?.receiptPrices?.length===2);
 const chickpea=(await state()).receiptPrices.find(r=>r.name==='Garbanzo cocido');
 assert.equal(chickpea.price,.8);assert.equal(chickpea.formatUnconfirmed,true);
 await page.evaluate(()=>{marketGeoLast=null;marketGeoReady=false;marketGeoPlaces=[];go('compra')});
 await page.locator('#addShopping [name=name]').fill('garbanzos');
 const cooked=page.locator('.quick-commercial-card').filter({hasText:'Garbanzos cocidos en tarro · 570 g'});
 const paid=cooked.locator('[data-receipt-observation]');
 await paid.first().waitFor();
 assert.match(await paid.first().innerText(),/0,80 € pagados/);
 assert.match(await paid.first().innerText(),/07600/);
 assert.match(await paid.first().innerText(),/peso pendiente|formato pendiente|formato\/peso pendiente/i);
 const dry=page.locator('.quick-commercial-card').filter({hasText:'Garbanzos secos'});
 assert.equal(await dry.locator('[data-receipt-observation]').count(),0);
 assert.ok(await cooked.locator('[data-quick-comparison]').evaluate(el=>el.open));
 assert.equal(await cooked.locator('button.quick-commercial-option button,button.quick-commercial-option select').count(),0);
 assert.equal(await cooked.locator('button.quick-commercial-option').count(),1);
 assert.equal(await cooked.locator('.quick-price-badge').filter({hasText:'Tu ticket'}).count(),1);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Comparator overflow '+width);
 const input=page.locator('#addShopping [name=name]');
 const pager=cooked.locator('[data-market-pager]');
 if(await pager.count()){
  await pager.getByRole('button',{name:'Siguiente'}).click();
  assert.equal(await input.inputValue(),'garbanzos');
  assert.equal(await pager.locator('select').inputValue(),'2');
  await pager.getByRole('button',{name:'Anterior'}).click();
  assert.match(await paid.first().innerText(),/0,80 € pagados/);
 }
 const dryFirst=dry.first();
 if(await dryFirst.count()){
  const comparison=dryFirst.locator('[data-quick-comparison]');
  const initiallyOpen=await comparison.evaluate(el=>el.open);
  await comparison.locator('summary').click();
  assert.equal(await comparison.evaluate(el=>el.open),!initiallyOpen);
  assert.equal(await input.inputValue(),'garbanzos');
 }
 if(process.env.DESIGN_SCREENSHOTS&&width===390){fs.mkdirSync(process.env.DESIGN_SCREENSHOTS,{recursive:true});await cooked.screenshot({path:process.env.DESIGN_SCREENSHOTS+'/comparison-receipt-390.png'});}
 await cooked.locator('button.quick-commercial-option').click();
 assert.equal(await input.inputValue(),'Garbanzos cocidos en tarro');
 assert.equal(await page.locator('#addShopping [name=qty]').inputValue(),'570');
 assert.equal(await page.locator('#addShopping [name=unit]').inputValue(),'g');
 assert.equal(await page.locator('#addShopping [data-quick-comparison]').evaluate(el=>el.open),true);
 await page.getByRole('button',{name:'Cambiar formato'}).click();
 assert.equal(await input.inputValue(),'garbanzos');
 console.log('PASS: independent comparison and format selection, expandable cards, pager, no overflow ('+width+'px)');

 assert.match(await page.evaluate(()=>marketReceiptMarkup('Garbanzo cocido','kg','Mercadona')),/0,80 € pagados/);
 assert.ok(!(await page.evaluate(()=>marketReceiptMarkup('Garbanzo cocido','kg','Mercadona'))).includes('data-receipt-rate'));
 console.log('PASS: actual paid price from saved receipt appears in shopping without guessed weight ('+width+'px)');
 // Simulate four local OCR passes with competing results; no OCR network calls or real receipt data.
 await page.evaluate(()=>go('tickets'));
 await page.evaluate(()=>{
  let calls=0;
  const header='MERCADONA, S.A.\n07600 PALMA\nDescripción P. Unit Imp.(€)\n';
  const readings=[
   {text:header+'1 BAGUETTE 0,87\nTOTAL (€) 0,57',confidence:99},
   {text:header+'1 BAGUETTE 0,57\nTOTAL (€) 0,57',confidence:63},
   {text:header+'1 BAGUETTE | 87',confidence:98},
   {text:header+'1 BAGUETTE 0,57\nTOTAL (€) 0,57',confidence:70}];
  window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:readings[calls++]}),terminate:async()=>{}})};
 });
 await page.getByLabel('Seleccionar imagen de la galería').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGN0AAAAASUVORK5CYII=','base64')});
 await page.getByText('3 lecturas distintas analizadas.',{exact:false}).waitFor();
 assert.equal(await page.getByRole('heading',{name:'1 ingrediente reconocido'}).isVisible(),true);
 assert.match(await page.locator('#receiptText').inputValue(),/BAGUETTE 0,57/);
 assert.equal(await page.getByText('Importes diferentes entre lecturas:',{exact:false}).count(),1);
 assert.equal(await page.getByText('Ver foto original del ticket',{exact:true}).count(),1);
 await page.getByLabel('Elegir otra lectura').selectOption('1');
 assert.match(await page.locator('#receiptText').inputValue(),/BAGUETTE 0,87/);
 const mainRead=await page.locator('#receiptText').inputValue();
 await page.evaluate(()=>{window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{text:'1 BAGUETTE 0,57',confidence:86}}),terminate:async()=>{}})}});
 await page.getByLabel('Añadir foto de detalle (sin sustituir el ticket)').setInputFiles({name:'detail.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGN0AAAAASUVORK5CYII=','base64')});
 await page.getByText('Foto de detalle leída.',{exact:false}).waitFor();
 assert.equal(await page.locator('#receiptText').inputValue(),mainRead);
 await page.getByRole('button',{name:'Revisar BAGUETTE · 0,87 → 0,57 €'}).click();
 assert.match(await page.locator('#receiptText').inputValue(),/BAGUETTE 0,57/);
 await page.getByLabel('Elegir otra lectura').selectOption('0');
 assert.match(await page.locator('#receiptText').inputValue(),/BAGUETTE 0,57/);
 assert.deepEqual(errors,[]);
 console.log('PASS: multiple OCR passes, evidence selection, conflicting prices and original review ('+width+'px)');
 await page.evaluate(()=>{receiptPrepareDraft('MERCADONA, S.A.\n07600 PALMA\nDescripción P. Unit Imp.(€)\n1 BOLSA PLASTICO 0,15\nTOTAL (€) 0,15');render()});
 await page.getByRole('heading',{name:'No se han reconocido ingredientes del recetario'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Confirmar y guardar ticket'}).count(),0);
 assert.equal(await page.getByLabel('Supermercado',{exact:true}).count(),0);
 console.log('PASS: zero useful ingredients hides saving and metadata ('+width+'px)');
 // A close-up recovers a missing row; the original draft and store/date are retained.
 await page.evaluate(({year,month,day})=>{
  receiptOCRClear();receiptPrepareDraft('MERCADONA, S.A.\n07600 PALMA\n'+day+'/'+month+'/'+year+'\nDescripción P. Unit Imp.(€)\n1 BAGUETTE 0,57\nTOTAL (€) 1,47');render();
  window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{text:'1 BAGUETTE 0,57\n1 LENTEJA COCIDA 0,90',confidence:86}}),terminate:async()=>{}})};
 },{year,month,day});
 await page.getByLabel('Añadir foto de detalle (sin sustituir el ticket)').setInputFiles({name:'recovery.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGN0AAAAASUVORK5CYII=','base64')});
 await page.getByText('Foto de detalle integrada.',{exact:false}).waitFor();
 await page.getByRole('heading',{name:'2 ingredientes reconocidos'}).waitFor();
 assert.equal(await page.evaluate(()=>receiptAnalyse(receiptText).ok),true);
 assert.equal(await page.getByLabel('Fecha de compra').inputValue(),today);
 assert.equal(await page.getByLabel('Código postal de la tienda (necesario para identificar zona)').inputValue(),'07600');
 assert.equal(await page.getByRole('button',{name:'Confirmar y guardar ticket'}).isEnabled(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS: automatic close-up recovery and single-ticket summary ('+width+'px)');




 await page.close();
}
}finally{await browser.close()}
