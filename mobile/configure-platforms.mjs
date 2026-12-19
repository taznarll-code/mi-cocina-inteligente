import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('./',import.meta.url));
const version=JSON.parse(await fs.readFile(path.join(root,'../version.json'),'utf8')).version;
const icon=await fs.readFile(path.join(root,'../assets/icon.svg'));
const bg='#354b35';
const buildNumber=2;
async function exists(p){try{await fs.access(p);return true}catch{return false}}
async function transform(file,fn){const old=await fs.readFile(file,'utf8'),next=fn(old);await fs.writeFile(file,next)}
async function walk(dir){const entries=await fs.readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?walk(path.join(dir,e.name)):path.join(dir,e.name)))).flat()}
async function brand(file){
 const {width,height}=await sharp(file).metadata();if(!width||!height)throw Error('Missing image dimensions: '+file);
 const isSplash=path.basename(file).toLowerCase().startsWith('splash');
 const foreground=path.basename(file)==='ic_launcher_foreground.png';
 const side=Math.round(Math.min(width,height)*(isSplash?0.25:foreground?0.66:1));
 const overlay=await sharp(icon).resize(side,side).png().toBuffer();
 await sharp({create:{width,height,channels:4,background:bg}}).composite([{input:overlay,gravity:'centre'}]).flatten({background:bg}).png().toFile(file+'.tmp.png');
 await fs.rename(file+'.tmp.png',file);
}
const android=path.join(root,'android');
if(await exists(android)){
 const main=path.join(android,'app/src/main');
 await transform(path.join(main,'AndroidManifest.xml'),s=>{
  s=s.replace('android:allowBackup="true"','android:allowBackup="false"');
  if(!s.includes('android.permission.CAMERA'))s=s.replace('</manifest>','    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n</manifest>');
  return s;
 });
 await transform(path.join(android,'app/build.gradle'),s=>{
  s=s.replace(/versionCode \d+/,'versionCode '+buildNumber);
  s=s.replace(/versionName "[^"]+"/,'versionName "'+version+'"');
  if(!s.includes('applicationIdSuffix ".preview"'))s=s.replace('buildTypes {','buildTypes {\n        debug { applicationIdSuffix ".preview" }');
  return s;
 });
 await transform(path.join(main,'res/values/ic_launcher_background.xml'),s=>s.replace(/#[A-Fa-f0-9]{6}/,bg));
 for(const f of await walk(path.join(main,'res')))if(/(?:ic_launcher(?:_round|_foreground)?|splash)\.png$/.test(f))await brand(f);
 console.log('Android preview: brand, version and camera, microphone and foreground location permissions set');
}
const ios=path.join(root,'ios/App/App');
if(await exists(ios)){
 const entries={NSCameraUsageDescription:'Fotografiar tickets y escanear productos.',NSPhotoLibraryUsageDescription:'Elegir fotos de tickets y alimentos.',NSPhotoLibraryAddUsageDescription:'Guardar imágenes únicamente si eliges hacerlo.',NSMicrophoneUsageDescription:'Introducir alimentos mediante voz.',NSLocationWhenInUseUsageDescription:'Buscar supermercados cercanos cuando lo solicites.',NSSpeechRecognitionUsageDescription:'Transcribir las indicaciones de voz cuando lo solicites.'};
 await transform(path.join(ios,'Info.plist'),s=>{
  const missing=Object.entries(entries).filter(([k])=>!s.includes('<key>'+k+'</key>')).map(([k,v])=>'\t<key>'+k+'</key>\n\t<string>'+v+'</string>').join('\n');
  return missing?s.replace('<dict>','<dict>\n'+missing):s;
 });
 await transform(path.join(root,'ios/App/App.xcodeproj/project.pbxproj'),s=>s.replace(/MARKETING_VERSION = [^;]+;/g,'MARKETING_VERSION = '+version+';').replace(/CURRENT_PROJECT_VERSION = [^;]+;/g,'CURRENT_PROJECT_VERSION = '+buildNumber+';').replace(/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/g,'IPHONEOS_DEPLOYMENT_TARGET = 16.0;'));
 for(const f of await walk(path.join(ios,'Assets.xcassets')))if(/(?:AppIcon[^/]*|splash[^/]*)\.png$/.test(f))await brand(f);
 console.log('iOS preview: brand, version and permission descriptions set');
}
