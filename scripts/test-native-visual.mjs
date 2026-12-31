import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {openLocalFixture} from './test-local-fixture.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../',import.meta.url)).replace(/\/$/,'');
const server=createServer(async(req,res)=>{try {const name=new URL(req.url,'http://localhost').pathname;const p=resolve(root,'.'+(name==='/'?'/index.html':name));if(!p.startsWith(root+'/'))throw Error();const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};const bytes=await readFile(p);res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'}).end(bytes)}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{for(const width of [390,320,768,1280]){
const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:width<740,hasTouch:width<740,serviceWorkers:'block'});await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);await page.locator('#accessActions').waitFor({state:'visible'});if(width===390)await page.screenshot({path:root+'/visual-welcome.png'});assert.equal(await page.locator('#kitchenShell').evaluate(e=>e.inert),true);
await openLocalFixture(page);
const closeTutorial=async()=>{for(let i=0;i<4;i++){await page.waitForTimeout(100);const dialog=page.locator('#welcomeTutorial[open]');if(!await dialog.isVisible())return;await dialog.locator('button').last().click();}assert.equal(await page.locator('#welcomeTutorial[open]').count(),0)};
await closeTutorial();
for(const tab of ['inicio','inventario','novedades','recetas','compra']){await page.locator('#tabs [data-tab="'+tab+'"]').click();await closeTutorial();assert.equal(await page.locator('#tabs [aria-current="page"]').getAttribute('data-tab'),tab);const view=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,nav:document.querySelector('#tabs').getBoundingClientRect().toJSON(),text:document.querySelector('#app').innerText.length}));assert.ok(view.overflow<=1,JSON.stringify({width,tab,view}));assert.ok(view.nav.bottom<=844.5);assert.ok(view.text>20);if(width===390)await page.screenshot({path:root+'/visual-'+tab+'.png'});console.log(width,tab,'OK')}
await page.locator('#kitchenMenuToggle').click();assert.equal(await page.locator('#kitchenMenu').isVisible(),true);assert.equal(await page.locator('#kitchenMenu button[hidden]').filter({visible:true}).count(),0);await page.locator('#kitchenMenuToggle').click();assert.equal(await page.locator('#kitchenMenu').isVisible(),false);await page.locator('#kitchenShell>header .account').click();assert.ok(await page.locator('#cloudDialog').isVisible());await page.keyboard.press('Escape');await page.locator('#cloudDialog').waitFor({state:'hidden'});assert.deepEqual(errors,[]);await context.close()
}}finally{await browser.close();await new Promise(r=>server.close(r))}
