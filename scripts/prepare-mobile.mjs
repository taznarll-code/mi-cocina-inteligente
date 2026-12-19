import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import crypto from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'mobile','www');
const version=JSON.parse(await fs.readFile(path.join(root,'version.json'),'utf8')).version;
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid web version');
const original=await fs.readFile(path.join(root,'index.html'),'utf8');
let html=original;
function replaceOnce(from,to){
 if(html.split(from).length!==2)throw Error('Native adapter anchor missing or ambiguous: '+from.slice(0,100));
 html=html.replace(from,to);
}
// Build-specific changes only: the production PWA is never rewritten.
replaceOnce(/<meta name="google-adsense-account" content="[^"]+">/.exec(html)?.[0]??'__missing__','');
replaceOnce('<small>Mi Cocina Inteligente · v'+version+'</small>','<small>Mi Cocina Inteligente · v'+version+' · Vista previa móvil</small>');
replaceOnce('<button class="primary" onclick="personalOAuth(\'google\')">Continuar con Google</button><button class="secondary" onclick="openCloud()">Acceder o registrarme por correo</button>','<button class="primary" onclick="openCloud()">Acceder con correo existente</button><p class="muted">Vista previa móvil: Google, alta y recuperación de cuenta se realizan por ahora en la web.</p>');
replaceOnce('<section aria-label="Acceso con proveedores">','<section aria-label="Acceso con proveedores" hidden>');
replaceOnce('<button onclick="personalLogin(true)">Crear cuenta</button>','<button disabled>Crear cuenta · disponible en la web</button>');
replaceOnce('<button type="button" onclick="personalRecover()">He olvidado mi contraseña</button>','<button type="button" disabled>Recuperar contraseña · disponible en la web</button>');
replaceOnce('<details><summary>Conexión familiar existente (configuración técnica)</summary>','<details hidden><summary>Conexión familiar existente (configuración técnica)</summary>');
replaceOnce("const personalEnabledProviders=['google'];","const personalEnabledProviders=[];");
replaceOnce("async function personalLogin(register=false){","async function personalLogin(register=false){if(register)return personalStatus('Crea tu cuenta en la versión web.');");
replaceOnce("async function personalRecover(){","async function personalRecover(){return personalStatus('Recupera tu contraseña desde la versión web.');");
replaceOnce("async function cloudRegister(){","async function cloudRegister(){return cloudMessage('Crea tu cuenta desde la versión web.');");
replaceOnce("function pwaHomeNotice(){","function pwaHomeNotice(){return '';");
replaceOnce("async function pwaInit(){","async function pwaInit(){pwaShowStatus('Edición móvil de prueba. Los archivos principales están incluidos.');return;");
replaceOnce("async function pwaCheckUpdate(force=false){","async function pwaCheckUpdate(force=false){return;");
replaceOnce("function pwaScreen(){","function pwaScreen(){return card('<h3>Mi Cocina · edición móvil de prueba</h3><p>Versión incluida: '+esc(diagnosticVersion)+'</p><p>Las actualizaciones se instalarán mediante un nuevo paquete. Las consultas de precios y la nube siguen necesitando conexión.</p>');");
replaceOnce("function premiumTestVisible(){","function premiumTestVisible(){return false;");
replaceOnce("function advertisingStatusPanel(){","function advertisingStatusPanel(){return card('<h3>Publicidad</h3><p>Desactivada en esta edición móvil de prueba.</p>');");
const nativeHelpers=`
let nativeReceiptPending=false;
function receiptNativeButtons(detail){if(!window.KitchenNativeReceipt?.available())return '';return '<div class="row"><button type="button" class="primary" data-native-receipt onclick="receiptNativeCapture(&quot;camera&quot;, '+detail+')" '+(receiptOCRBusy||nativeReceiptPending?'disabled':'')+'>'+(detail?'Fotografiar detalle de cerca':'Abrir cámara del móvil')+'</button><button type="button" class="secondary" data-native-receipt onclick="receiptNativeCapture(&quot;gallery&quot;, '+detail+')" '+(receiptOCRBusy||nativeReceiptPending?'disabled':'')+'>Elegir '+(detail?'foto de detalle':'foto del móvil')+'</button></div>'}
async function receiptNativeCapture(source,detail=false){
 if(nativeReceiptPending||receiptOCRBusy||receiptCommitBusy||tab!=='tickets')return;
 const owner=personal.user,field=document.getElementById('receiptText'),text=field?.value, draft=receiptDraft;
 nativeReceiptPending=true;document.querySelectorAll('[data-native-receipt]').forEach(b=>b.disabled=true);
 try{
  const file=await window.KitchenNativeReceipt.capture(source);
  if(!file||tab!=='tickets'||owner!==personal.user||!field?.isConnected||field.value!==text||draft!==receiptDraft)return;
  await receiptOCRImage(file,detail);
 }catch(e){if(tab==='tickets'&&owner===personal.user){receiptOCRStatus='No se pudo abrir la foto. Comprueba los permisos o usa el selector de imágenes.';render()}}
 finally{nativeReceiptPending=false;if(tab==='tickets')document.querySelectorAll('[data-native-receipt]').forEach(b=>b.disabled=receiptOCRBusy)}
}
function nativeOCROptions(){return {workerPath:new URL('./ocr/worker.min.js',location.href).href,corePath:new URL('./ocr/core/',location.href).href,langPath:new URL('./ocr/lang/',location.href).href,workerBlobURL:false,gzip:false,cacheMethod:'none'}}
`;
replaceOnce('</head>','<script src="./native-receipt-camera.js"></script></head>');
replaceOnce('function receiptOCRControls(){',nativeHelpers+'function receiptOCRControls(){');
replaceOnce('<label>Fotografiar ticket<input', "'+receiptNativeButtons(false)+'<label>Fotografiar ticket<input");
replaceOnce('<label>Añadir foto de detalle (sin sustituir el ticket)<input', "'+receiptNativeButtons(true)+'<label>Añadir foto de detalle (sin sustituir el ticket)<input");
replaceOnce('La primera lectura descarga el motor y el idioma español.', 'El motor y el idioma español están incluidos en esta edición móvil.');
replaceOnce("script.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';script.crossOrigin='anonymous';","script.src=new URL('./ocr/tesseract.min.js',location.href).href;");
replaceOnce("engine.createWorker('spa',1,{logger:", "engine.createWorker('spa',1,{...nativeOCROptions(),logger:");
replaceOnce("engine.createWorker('spa',1)", "engine.createWorker('spa',1,nativeOCROptions())");
if(/ad(sbygoogle|sense-account)|pagead2\.googlesyndication/i.test(html))throw Error('Advertising cannot be bundled in the mobile preview');
const tmp=out+'.tmp';
await fs.rm(tmp,{recursive:true,force:true});await fs.mkdir(tmp,{recursive:true});
await fs.writeFile(path.join(tmp,'index.html'),html);
for(const file of ['international.js','international-settings.js','market-history.html','version.json','assets','data']){
 await fs.cp(path.join(root,file),path.join(tmp,file),{recursive:true});
}
const deps=path.join(root,'mobile/node_modules');
const {build}=createRequire(path.join(root,'mobile/package.json'))('esbuild');
await build({entryPoints:[path.join(root,'mobile/native-receipt-camera.mjs')],outfile:path.join(tmp,'native-receipt-camera.js'),bundle:true,minify:true,platform:'browser',format:'iife',legalComments:'inline'});
for(const dir of ['ocr/core','ocr/lang','ocr/licenses'])await fs.mkdir(path.join(tmp,dir),{recursive:true});
for(const file of ['tesseract.min.js','worker.min.js','tesseract.min.js.LICENSE.txt','worker.min.js.LICENSE.txt'])await fs.copyFile(path.join(deps,'tesseract.js/dist',file),path.join(tmp,'ocr',file));
for(const file of ['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js','tesseract-core-lstm.wasm','tesseract-core-simd-lstm.wasm'])await fs.copyFile(path.join(deps,'tesseract.js-core',file),path.join(tmp,'ocr/core',file));
// AAPT strips .gz extensions from Android assets. Store the decoded language model explicitly.
await fs.writeFile(path.join(tmp,'ocr/lang/spa.traineddata'),gunzipSync(await fs.readFile(path.join(deps,'@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz'))));
await fs.copyFile(path.join(deps,'tesseract.js/LICENSE.md'),path.join(tmp,'ocr/licenses/tesseract.txt'));
await fs.copyFile(path.join(deps,'tesseract.js-core/LICENSE'),path.join(tmp,'ocr/licenses/tesseract-core-and-model.txt'));
await fs.copyFile(path.join(deps,'@tesseract.js-data/spa/README.md'),path.join(tmp,'ocr/licenses/spanish-model.txt'));
await fs.copyFile(path.join(deps,'@capacitor/camera/LICENSE'),path.join(tmp,'ocr/licenses/capacitor-camera.txt'));
const previewVersion=JSON.parse(await fs.readFile(path.join(root,'mobile/package.json'),'utf8')).version;
const manifest={previewVersion,webVersion:version,channel:'native-preview',sourceSha256:crypto.createHash('sha256').update(original).digest('hex'),nativeSha256:crypto.createHash('sha256').update(html).digest('hex')};
await fs.writeFile(path.join(tmp,'mobile-build.json'),JSON.stringify(manifest,null,2)+'\n');
await fs.rm(out,{recursive:true,force:true});await fs.rename(tmp,out);
console.log('Native web package generated:',manifest);
