import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import crypto from 'node:crypto';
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
if(/ad(sbygoogle|sense-account)|pagead2\.googlesyndication/i.test(html))throw Error('Advertising cannot be bundled in the mobile preview');
const tmp=out+'.tmp';
await fs.rm(tmp,{recursive:true,force:true});await fs.mkdir(tmp,{recursive:true});
await fs.writeFile(path.join(tmp,'index.html'),html);
for(const file of ['international.js','international-settings.js','market-history.html','version.json','assets','data']){
 await fs.cp(path.join(root,file),path.join(tmp,file),{recursive:true});
}
const manifest={webVersion:version,channel:'native-preview',sourceSha256:crypto.createHash('sha256').update(original).digest('hex'),nativeSha256:crypto.createHash('sha256').update(html).digest('hex')};
await fs.writeFile(path.join(tmp,'mobile-build.json'),JSON.stringify(manifest,null,2)+'\n');
await fs.rm(out,{recursive:true,force:true});await fs.rename(tmp,out);
console.log('Native web package generated:',manifest);
