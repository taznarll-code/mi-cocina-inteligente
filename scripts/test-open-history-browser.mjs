import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:850}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
  await page.goto('http://127.0.0.1:8765/market-history.html');
  const root=page.locator('#openHistory'),field=n=>root.locator('[data-open="'+n+'"]');
  await field('status').filter({hasText:'78 observaciones'}).waitFor();
  assert.equal(await field('results').locator('article').count(),10);
  assert.equal(await field('prev').isDisabled(),true);
  await field('next').click();
  assert.match(await field('page').innerText(),/2 de 8/);
  await field('prev').click();
  await field('query').fill('aceite');
  assert.match(await field('status').innerText(),/5 observaciones/);
  assert.equal(await field('results').locator('article').count(),5);
  await field('query').fill('zzzz_no_match');
  assert.match(await field('status').innerText(),/No hay observaciones/);
  await field('query').fill('');
  await field('region').selectOption({label:'Madrid'});
  assert.ok(await field('results').locator('article').count()>0);
  assert.ok((await field('results').locator('article').allTextContents()).every(t=>t.includes('Madrid')));
  await field('region').selectOption('');
  await field('store').selectOption({label:'Lidl'});
  assert.match(await field('status').innerText(),/21 observaciones/);
  await field('store').selectOption('');
  await field('age').selectOption('7');
  assert.ok(await field('results').locator('article').count()<=1);
  await field('age').selectOption('');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width);
  assert.deepEqual(errors,[]);
  console.log('PASS: historical browser interactions at '+width+'px');
  await page.close();
 }
 const page=await browser.newPage();
 await page.route('**/data/open-prices/observations.json',r=>r.fulfill({status:503,body:'unavailable'}));
 await page.route('https://raw.githubusercontent.com/**',r=>r.abort());
 await page.goto('http://127.0.0.1:8765/market-history.html');
 await page.locator('[data-open="status"]').filter({hasText:'No se ha podido cargar'}).waitFor();
 assert.equal(await page.locator('[data-open="next"]').isDisabled(),true);
 assert.equal(await page.locator('[data-open="results"] article').count(),0);
 console.log('PASS: historical browser load failure');
}finally{await browser.close();}
