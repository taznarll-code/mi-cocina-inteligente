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
 if(screenshots&&width===390)await page.screenshot({path:path.join(screenshots,'pantry-390.png')});
 assert.deepEqual(errors,[]);console.log('PASS viewport',width);await browser.close();
}
