import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const extract=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i,a);return html.slice(i,j)};
const dialog=extract('<dialog id="pantryEditDialog"','<dialog id="missionDialog"');
const code=extract('function pantryValidatedFields(','function habitAdd(')+extract('function familyPantryFields(','function familyChange(');
const browser=await chromium.launch();
try {
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:850}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Actual dialog and edit functions; isolated synthetic storage and server adapter.
  await page.route('**/*',r=>r.request().url()==='http://127.0.0.1:8765/__pantry_fixture__'?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'+dialog+'<button onclick="pantryEdit(\'a\')">Personal</button><button onclick="familyPantryEdit(\'a\')">Familiar</button>'}):r.abort());
  await page.goto('http://127.0.0.1:8765/__pantry_fixture__');
  const setup=async()=>page.addScriptTag({content:code+`
  const $=id=>document.getElementById(id);
  const lot={id:'a',name:'Leche',qty:1,unit:'l',place:'Nevera',expiry:'2026-12-15',expiryType:'Caducidad',barcode:'1234567890128'};
  const db=JSON.parse(localStorage.getItem('fixture')||'null')||{pantry:[lot,{...lot,id:'b'}],foodEntryLog:[{id:'historic'}]};
  const save=()=>localStorage.setItem('fixture',JSON.stringify(db));
  const render=()=>{};
  const personal={user:'tester'};
  const family={rows:[{id:'home',version:7,allowed:true,pantry:[{...lot},{...lot,id:'b'}]}],selected:'home',busy:false};
  const familyCanEdit=(h,k)=>h.allowed&&k==='can_pantry';
  let calls=[],conflict=false;
  const personalRequest=async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return conflict?[]:[{id:'home'}]};
  const familyAction=async fn=>{try{await fn()}catch{}};
  window.fixture={db,family,calls,setConflict:v=>conflict=v};
  `});
  await setup();
  const d=page.locator('#pantryEditDialog'),qty=d.locator('[name=qty]'),name=d.locator('[name=name]'),submit=d.getByRole('button',{name:'Guardar cambios'});
  await page.getByRole('button',{name:'Personal'}).click();
  assert.equal(await qty.inputValue(),'1');
  const bounds=await d.boundingBox();assert.ok(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width+1);
  await qty.fill('0');await submit.click();assert.equal(await d.evaluate(x=>x.open),true);
  await qty.fill('0.5');await name.fill('   ');await submit.click();
  assert.match(await d.locator('[role=status]').innerText(),/Revisa/);
  await name.fill('Leche');await d.locator('[name=place]').selectOption('Congelador');await submit.click();
  assert.equal(await d.evaluate(x=>x.open),false);
  let state=await page.evaluate(()=>fixture.db);
  assert.equal(state.pantry[0].qty,.5);assert.equal(state.pantry[0].barcode,'1234567890128');assert.equal(state.pantry[1].qty,1);assert.equal(state.foodEntryLog.length,1);
  await page.reload();await setup();
  assert.equal(await page.evaluate(()=>fixture.db.pantry[0].qty),.5);
  await page.getByRole('button',{name:'Familiar'}).click();
  await qty.fill('2');await page.evaluate(()=>fixture.family.rows[0].version++);
  await submit.click();assert.match(await d.locator('[role=status]').innerText(),/han cambiado/);
  assert.equal(await page.evaluate(()=>fixture.calls.length),0);
  await d.getByRole('button',{name:'Cancelar'}).click();
  await page.getByRole('button',{name:'Familiar'}).click();
  await page.evaluate(()=>fixture.setConflict(true));await qty.fill('2');await submit.click();
  await d.getByText('No se ha confirmado el cambio.',{exact:false}).waitFor();
  assert.equal(await d.evaluate(x=>x.open),true);
  await d.getByRole('button',{name:'Cancelar'}).click();
  await page.evaluate(()=>fixture.setConflict(false));
  await page.getByRole('button',{name:'Familiar'}).click();await qty.fill('3');await submit.click();
  await d.waitFor({state:'hidden'});
  const calls=await page.evaluate(()=>fixture.calls);
  assert.equal(calls.length,2);assert.match(calls[1].url,/version=eq.8/);assert.equal(calls[1].body.version,9);assert.equal(calls[1].body.pantry[0].qty,3);assert.equal(calls[1].body.pantry[1].qty,1);
  assert.deepEqual(errors,[]);
  console.log('PASS: isolated pantry browser fixture '+width+'px');
  await page.close();
 }
} finally {await browser.close()}
