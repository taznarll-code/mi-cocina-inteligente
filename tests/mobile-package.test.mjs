import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=new URL('../',import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root),'utf8');
const sha=str=>crypto.createHash('sha256').update(str).digest('hex');
const original=read('index.html');
execFileSync(process.execPath,[new URL('../scripts/prepare-mobile.mjs',import.meta.url).pathname]);
const mobile=read('mobile/www/index.html'),report=JSON.parse(read('mobile/www/mobile-build.json'));
assert.equal(report.sourceSha256,sha(original));
assert.equal(report.nativeSha256,sha(mobile));
assert.equal(report.webVersion,JSON.parse(read('version.json')).version);
assert.equal(report.channel,'native-preview');
assert.equal(report.previewVersion,'0.2.0');
assert.match(mobile,/native-receipt-camera\.js/);
assert.match(mobile,/workerBlobURL:false,gzip:false,cacheMethod:'none'/);
assert.doesNotMatch(mobile,/cdn\.jsdelivr\.net\/npm\/tesseract/);
for(const f of ['native-receipt-camera.js','ocr/worker.min.js','ocr/lang/spa.traineddata','ocr/core/tesseract-core-lstm.wasm.js','ocr/core/tesseract-core-simd-lstm.wasm.js'])assert.ok(fs.statSync(new URL('mobile/www/'+f,root)).size>1000);
assert.equal(read('index.html'),original);
assert.match(original,/google-adsense-account/);
assert.doesNotMatch(mobile,/google-adsense-account|adsbygoogle|pagead2\.googlesyndication/i);
assert.match(mobile,/const personalEnabledProviders=\[\];/);
assert.match(mobile,/async function personalLogin\(register=false\)\{if\(register\)return/);
assert.match(mobile,/async function personalRecover\(\)\{return/);
assert.match(mobile,/function premiumTestVisible\(\)\{return false;/);
assert.match(mobile,/async function pwaInit\(\)\{pwaShowStatus\([^;]+;return;/);
assert.match(mobile,/Publicidad<\/h3><p>Desactivada en esta edición móvil/);
assert.match(mobile,/Vista previa móvil/);
assert.doesNotMatch(mobile,/Continuar como invitado|function accessGuest\(/);
assert.match(mobile,/function accessAuthorized\(\)/);
assert.match(mobile,/grant_type=password/);
assert.equal(mobile.match(/data-tab="[a-z]+"/g).length,original.match(/data-tab="[a-z]+"/g).length);
for(const [_,source] of mobile.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(source);
const walk=(dir)=>fs.readdirSync(new URL(dir+'/',root),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):dir+'/'+e.name);
for(const f of ['international.js','international-settings.js','market-history.html','version.json',...walk('assets'),...walk('data')])assert.deepEqual(fs.readFileSync(new URL(f,root)),fs.readFileSync(new URL('mobile/www/'+f,root)),f);
for(const f of ['ads.txt','sw.js','manifest.webmanifest','backend','worker','diagnostico.html'])assert.equal(fs.existsSync(new URL('mobile/www/'+f,root)),false,f);
const config=JSON.parse(read('mobile/capacitor.config.json'));
assert.equal(config.appId,'es.micocinainteligente.app');
assert.equal(config.webDir,'www');
assert.equal(config.server.url,undefined);
assert.equal(config.server.allowNavigation,undefined);
assert.equal(config.server.cleartext,false);
assert.equal(config.android.allowMixedContent,false);
for(const [prefix,manifest] of [['mobile/android/app/src/main/assets/public','mobile/android/app/src/main/AndroidManifest.xml'],['mobile/ios/App/App/public','mobile/ios/App/App/Info.plist']]){
 if(!fs.existsSync(new URL(manifest,root)))continue;
 assert.equal(read(prefix+'/index.html'),mobile);
 const m=read(manifest);
 if(prefix.includes('/android/')){
  assert.match(m,/android:allowBackup="false"/);assert.match(m,/android.permission.CAMERA/);assert.match(m,/android.permission.ACCESS_COARSE_LOCATION/);
  assert.match(read('mobile/android/app/build.gradle'),/applicationIdSuffix ".preview"/);
 }else{
  assert.match(m,/NSCameraUsageDescription/);assert.match(m,/NSLocationWhenInUseUsageDescription/);
  assert.match(read('mobile/ios/App/App.xcodeproj/project.pbxproj'),/IPHONEOS_DEPLOYMENT_TARGET = 16.0;/);
 }
}
console.log('PASS: native package, 26 sections, shared assets, syntax, safe preview restrictions, permissions and immutable PWA');
