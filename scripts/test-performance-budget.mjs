import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { openLocalFixture } from './test-local-fixture.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = ['index.html','international.js','international-settings.js'];
const budgets = { 'index.html': 1550000, 'international.js': 80000, 'international-settings.js': 13000 };
const sizes = {};
for (const name of files) {
  const bytes = await readFile(resolve(root,name));
  sizes[name] = { raw: bytes.length, gzip: gzipSync(bytes).length, brotli: brotliCompressSync(bytes).length };
  assert.ok(bytes.length <= budgets[name], `${name} exceeds raw size budget ${budgets[name]}`);
}
const mime = { '.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.css':'text/css' };
const requests = [];
const server = createServer(async (req,res)=>{
  try {
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if (!/^\/(?:index\.html|international(?:-settings)?\.js|manifest\.webmanifest|version\.json|sw\.js|data\/[^/]+\.json|assets\/[\w.-]+)$/.test(path) && path !== '/') { res.writeHead(404).end(); return; }
    const filename = resolve(root, '.' + (path==='/'?'/index.html':path));
    if (!filename.startsWith(resolve(root)+sep) || !(await stat(filename)).isFile()) { res.writeHead(404).end(); return; }
    const bytes=await readFile(filename), type=mime[extname(filename)]||'application/octet-stream';
    const gzip=/gzip/.test(req.headers['accept-encoding']||'') && !!mime[extname(filename)];
    const body=gzip?gzipSync(bytes):bytes;
    requests.push({path, status:200, bodyBytes:body.length});
    res.writeHead(200,{'Content-Type':type, 'Content-Length':body.length,'Cache-Control':'no-store', ...(gzip?{'Content-Encoding':'gzip'}:{})}).end(body);
  } catch {requests.push({path:req.url?.split('?')[0],status:404});res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const scenarios=[];
try {
  for(const cpu of [1,4]){
    requests.length=0;
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const blocked=new Set(), errors=[];
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin===origin)return route.continue();
      blocked.add(url.hostname);
      return route.abort();
    });
    const page=await context.newPage();
    page.on('pageerror',err=>errors.push(String(err.message)));
    const cdp=await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
    await page.addInitScript(()=>{
      window.__perfLongTasks=[];
      if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
        new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__perfLongTasks.push(entry.duration)}).observe({type:'longtask',buffered:true});
      }
    });
    const response=await page.goto(origin+'/',{waitUntil:'load',timeout:45000});
    assert.equal(response.status(),200);
    await page.locator('#accessActions').waitFor({state:'visible',timeout:30000});
    const initial=await page.evaluate(()=>{
      const n=performance.getEntriesByType('navigation')[0];
      return {domContentLoadedMs:Math.round(n.domContentLoadedEventEnd),loadMs:Math.round(n.loadEventEnd),domElements:document.querySelectorAll('*').length,transferBytes:n.transferSize};
    });
    // The public screen must not initiate the three market requests, including during idle time.
    await page.waitForTimeout(300);
    const initialRequests=requests.slice();
    const marketPaths=['/data/supermarket-prices.json','/data/market-branches.json','/data/market-branch-prices.json'];
    assert.equal(initialRequests.filter(r=>marketPaths.includes(r.path)).length,0,'Market requests before access');
    await openLocalFixture(page);
    const marketReady=await page.evaluate(async()=>{
      await marketStartAfterAccess();
      accessEnter();
      await marketStartAfterAccess();
      return {catalog:publishedMarketPrices.length,directory:marketBranchDirectory.length,status:marketCatalogStatus};
    });
    assert.ok(marketReady.catalog>0 && marketReady.directory>0,'Market catalog/directory loaded after access');
    assert.ok(marketReady.status.startsWith('Catálogo externo cargado.'),'Market catalog finished successfully');
    for(const path of marketPaths){
      assert.equal(requests.filter(r=>r.path===path && r.status===200).length,1,'Expected one successful request '+path);
    }
    const screens=[];
    for(const tab of ['inicio','inventario','novedades','recetas','compra']){
      const result=await page.evaluate(async tab=>{
        const start=performance.now();
        go(tab);
        const sync=performance.now()-start;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const app=document.getElementById('app');
        return {tab,syncMs:Math.round(sync),twoFramesMs:Math.round(performance.now()-start),elements:app.querySelectorAll('*').length,textLength:app.innerText.trim().length};
      },tab);
      assert.ok(result.textLength>20,`Empty screen ${tab}`);
      screens.push(result);
    }
    await page.waitForTimeout(500);
    const tasks=await page.evaluate(()=>window.__perfLongTasks.map(Math.round));
    scenarios.push({cpu,initial,initialRequests,marketReady,screens,longTasks:tasks,requests:requests.slice(),blockedHosts:[...blocked],errors});
    await context.close();
    assert.deepEqual(errors,[], 'Uncaught JavaScript errors');
  }
  console.log('PERFORMANCE_REPORT '+JSON.stringify({sizes,budgets,scenarios}));
} finally {
  await browser.close();
  await new Promise(r=>server.close(r));
}
