import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
const root=new URL('../',import.meta.url).pathname;
const origin='http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:process.env.CHROMIUM_PATH?['--no-sandbox','--no-zygote']:[]});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 await page.addInitScript(()=>{localStorage.setItem('mi-cocina-welcome-dismissed-v1','1');localStorage.setItem('mi-cocina-tutorial-auto-v2','0')});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let confirmed=false,loginCalls=0;
 const cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-allow-headers':'*'};
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin===origin){
   const f=path.join(root,u.pathname);
   if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({contentType:({'.html':'text/html','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
  }
  if(u.hostname.endsWith('.supabase.co')){
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
   let response=[];
   if(u.pathname==='/auth/v1/token'){loginCalls++;response={access_token:'fixture-access',refresh_token:'fixture-refresh',expires_in:3600};}
   else if(u.pathname==='/auth/v1/user')response={id:'da970000-0000-4000-8000-000000000099',email:'account-gate@example.invalid',is_anonymous:false,email_confirmed_at:confirmed?'2026-12-20T00:00:00Z':null};
   else if(u.pathname==='/auth/v1/logout')response={};
   return r.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify(response)});
  }
  return r.abort();
 });
 await page.goto(origin+'/index.html');
 await page.locator('#accessActions').waitFor({state:'visible'});
 assert.equal(await page.getByRole('button',{name:'Continuar como invitado'}).count(),0);
 assert.ok(await page.getByRole('button',{name:'Compartir Mi Cocina Inteligente'}).isVisible());
 const facebook=page.locator('#accessScreen').getByRole('link',{name:'Compartir en Facebook',exact:true}),whatsapp=page.locator('#accessScreen .recipe-whatsapp-link');
 assert.ok(await facebook.isVisible());assert.ok(await whatsapp.isVisible());
 const official=page.locator('#accessScreen').getByRole('link',{name:'Síguenos en Facebook',exact:true});
 assert.ok(await official.isVisible());assert.equal(await official.getAttribute('href'),'https://www.facebook.com/1572766102577839');assert.equal(await official.getAttribute('rel'),'noopener noreferrer');
 assert.equal(new URL(await whatsapp.getAttribute('href')).searchParams.get('text').split('\n').at(-1),new URL(await facebook.getAttribute('href')).searchParams.get('u'));
 assert.ok(await page.locator('#kitchenShell').isHidden());
 assert.equal(await page.evaluate(()=>accessEnter()),false);
 await page.evaluate(()=>go('recetas'));
 assert.ok(await page.locator('#kitchenShell').isHidden());
 await page.getByRole('button',{name:'Acceder o registrarme por correo'}).click();
 const form=page.locator('#cloudDialog');
 await form.locator('#personalEmail').fill('account-gate@example.invalid');
 await form.locator('#personalPass').fill('fixture-password');
 await form.getByRole('button',{name:'Entrar',exact:true}).click();
 await page.waitForFunction(()=>document.getElementById('accessStatus').textContent.includes('correo verificado'));
 assert.ok(await page.locator('#kitchenShell').isHidden());
 confirmed=true;
 await form.locator('#personalPass').fill('fixture-password');
 await form.getByRole('button',{name:'Entrar',exact:true}).click();
 await page.locator('#kitchenShell').waitFor({state:'visible',timeout:15000});
 await page.waitForFunction(()=>!personal.busy&&accessAuthorized());
 assert.ok(await page.locator('#accessScreen').isHidden());
 assert.equal(loginCalls,2);
 await page.evaluate(()=>personalLogout());
 await page.locator('#accessScreen').waitFor({state:'visible'});
 assert.ok(await page.locator('#kitchenShell').isHidden());
 assert.equal(await page.evaluate(()=>accessAuthorized()),false);
 assert.deepEqual(errors,[]);
 console.log('Browser gate: no guest entry, unverified login refused, verified login accepted, logout re-locks PASS');
}finally{await browser.close()}
