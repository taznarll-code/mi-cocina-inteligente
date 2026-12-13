import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const browser=await chromium.launch();
const origin='http://127.0.0.1:8765';
try{
for(const width of [320,390,1280]){
 const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.origin===origin&&u.pathname==='/index.html')return r.fulfill({contentType:'text/html',body:html});
 if(u.origin===origin&&u.pathname.startsWith('/data/')){
 const path=u.pathname.slice(1);if(/^data\/[a-zA-Z0-9_.-]+$/.test(path)&&fs.existsSync(new URL('../'+path,import.meta.url)))return r.fulfill({contentType:'application/json',body:fs.readFileSync(new URL('../'+path,import.meta.url))});
 }
 return r.abort();
 });
 await page.goto(origin+'/index.html');
 await page.getByRole('button',{name:'Continuar como invitado'}).click({timeout:15000});
 const destinations=await page.locator('#kitchenShell [data-tab]').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.dataset.tab))]);
 assert.equal(destinations.length,25);
 for(const tab of destinations){
 const menu=page.locator('#kitchenMenu');
 const nav=page.locator('#tabs [data-tab="'+tab+'"]');
 if(await nav.count())await nav.click();
 else{
 if(!(await menu.isVisible()))await page.locator('#kitchenMenuToggle').click();
 await menu.locator('[data-tab="'+tab+'"]').first().click();
 }
 assert.ok(await page.locator('#app').innerText(),'Empty screen '+tab+' at '+width);
 assert.ok(await page.locator('#kitchenShell [data-tab="'+tab+'"].active').count(),'Inactive route '+tab);
 assert.deepEqual(errors,[],'JavaScript error in '+tab+' at '+width);
 }
 console.log('PASS: all '+destinations.length+' guest navigation routes at '+width+'px');
 await page.close();
}
}finally{await browser.close()}
