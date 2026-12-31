import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';
import { openLocalFixture } from './test-local-fixture.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const prefix='/mi-cocina-inteligente/';
const market=['data/supermarket-prices.json','data/market-branches.json','data/market-branch-prices.json'];
const paths=[];
let shellUnavailable=false;
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.css':'text/css'};
const server=createServer(async(req,res)=>{
  try {
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(!pathname.startsWith(prefix))return res.writeHead(404).end();
    const name=pathname.slice(prefix.length)||'index.html';
    if(!/^(?:index\.html|bonn-beta\.html|sw\.js|manifest\.webmanifest|version\.json|international(?:-settings)?\.js|data\/[\w.-]+\.json|assets\/[\w.-]+)$/.test(name))return res.writeHead(404).end();
    if(shellUnavailable&&name==='index.html'){paths.push('shell-503');return res.writeHead(503).end('Simulated outage');}
    const bytes=await readFile(resolve(root,name));
    paths.push(name);
    res.writeHead(200,{'Content-Type':mime[extname(name)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
  } catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const engine=process.argv[2]||'chromium';
const baseline=process.argv.includes('--baseline');
assert.ok(['chromium','webkit'].includes(engine));
let browser;
let originStopped=false;
try{
  browser=await ({chromium,webkit}[engine]).launch();
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'allow'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+prefix,{waitUntil:'load'});
  await page.locator('#accessActions').waitFor({state:'visible'});
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,{},{timeout:30000});
  const cached=await page.evaluate(async()=>{
    const names=(await caches.keys()).filter(n=>n.startsWith('mi-cocina-shell-'));
    const cache=await caches.open(names[0]);
    return (await cache.keys()).map(x=>new URL(x.url).pathname);
  });
  assert.ok(cached.includes(prefix+'index.html'),'Shell was not cached');
  assert.ok(cached.includes(prefix+'international.js'),'International module was not cached');
  if(baseline){
    await page.waitForFunction(()=>publishedMarketPrices.length>0&&marketBranchDirectory.length>0);
    assert.equal(paths.filter(p=>market.includes(p)).length,3,'Expected baseline market preloads');
  }else assert.equal(paths.filter(p=>market.includes(p)).length,0,'Market loaded before authorization');
  await openLocalFixture(page);
  const loaded=await page.evaluate(async()=>{if(typeof marketStartAfterAccess==='function')await marketStartAfterAccess();return {offers:publishedMarketPrices.length,branches:marketBranchDirectory.length}});
  assert.ok(loaded.offers>0 && loaded.branches>0);
  for(const path of market)assert.equal(paths.filter(p=>p===path).length,1,'Duplicate '+path);
  for(const tab of ['inicio','inventario','novedades','recetas','compra']){
    const length=await page.evaluate(tab=>{go(tab);return document.querySelector('#app').innerText.trim().length},tab);
    assert.ok(length>20,'Empty tab '+tab);
  }
  console.log('PWA_ONLINE_OK '+JSON.stringify({engine,baseline,loaded,cached}));
  shellUnavailable=true;
  const outageResponse=await page.goto(origin+prefix,{waitUntil:'domcontentloaded',timeout:30000});
  assert.equal(outageResponse.status(),200,'Shell did not recover from HTTP 503');
  await page.locator('#accessActions').waitFor({state:'visible',timeout:15000});
  assert.ok(paths.includes('shell-503'),'Server failure was not exercised');
  console.log('PWA_503_CACHE_OK '+engine);
  shellUnavailable=false;
  async function checkCachedGate(label){
    const response=await page.reload({waitUntil:'domcontentloaded',timeout:30000});
    assert.equal(response.status(),200,label+' did not recover shell');
    assert.equal(response.fromServiceWorker(),true,label+' did not use service worker');
    await page.locator('#accessActions').waitFor({state:'visible',timeout:15000});
    assert.equal(await page.locator('#kitchenShell').evaluate(el=>el.inert),true,label+' bypassed access gate');
  }
  // WebKit's setOffline can reject navigation even for a literal SW response:
  // https://github.com/microsoft/playwright/issues/42775
  // Preserve Chromium emulation and independently stop the origin in both engines.
  if(engine==='chromium'){
    await context.setOffline(true);
    await checkCachedGate('emulated offline');
    assert.equal(await page.evaluate(()=>navigator.onLine),false,'Offline mode not set');
    await context.setOffline(false);
  }else console.log('PWA_WEBKIT_EMULATION_LIMITATION issue #42775; origin-stop tested below');
  await new Promise((resolve,reject)=>{
    server.close(err=>err?reject(err):resolve());
    server.closeAllConnections();
  });
  originStopped=true;
  assert.equal(server.listening,false);
  await assert.rejects(fetch(origin+prefix,{signal:AbortSignal.timeout(5000)}),'Origin should be unreachable');
  const negative=await browser.newContext({serviceWorkers:'block'});
  try{
    const fresh=await negative.newPage();
    await assert.rejects(fresh.goto(origin+prefix,{waitUntil:'domcontentloaded',timeout:10000}),'Fresh browser must not load from stopped origin');
  }finally{await negative.close();}
  await checkCachedGate('origin stopped');
  assert.deepEqual(errors,[],'Uncaught JS errors');
  console.log('PWA_RELEASE_SMOKE '+JSON.stringify({engine,baseline,loaded,cached,offlineGate:true,originStopped,negativeControl:true,offlineEmulated:engine==='chromium',errors}));
  await context.close();
}finally{
  await browser?.close();
  if(!originStopped)await new Promise(r=>{server.close(r);server.closeAllConnections();});
}
