import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.resolve(process.argv[2]||path.join(root,'dist'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const ctx=vm.createContext({db:{}});
vm.runInContext(html.slice(html.indexOf('const recipes=['),html.indexOf("const app=document.getElementById('app')"))+'\nthis.rows=recipes;',ctx);
vm.runInContext(html.slice(html.indexOf('function recipeShareSlug('),html.indexOf('function recipePublicShareURL(')),ctx);
const slug=ctx.recipeShareSlug;
// Only static, publicly licensed catalog images; never read private or community uploads.
vm.runInContext(html.slice(html.indexOf('const dishPhotos='),html.indexOf('function dishPhoto('))+'\nthis.photoRows=dishPhotos;',ctx);
const verifiedPhotos=JSON.parse(fs.readFileSync(path.join(root,'data/recipe-social-photos.json'),'utf8')).files;
function publicPhoto(r){
 const file=ctx.photoRows[r.name]?.[0],p=file&&Object.hasOwn(verifiedPhotos,file)?verifiedPhotos[file]:null;
 if(!p||!/^https:\/\/(?:upload|thumb)\.wikimedia\.org\//.test(p.image)||!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.source)||!/^https:\/\/(?:creativecommons\.org|commons\.wikimedia\.org)\//.test(p.licenseUrl)||!/^image\/(?:jpeg|png)$/.test(p.mime)||!Number.isInteger(p.width)||!Number.isInteger(p.height)||Math.min(p.width,p.height)<200)return null;
 if(!/^(?:CC BY(?:-SA)? (?:[1-4]\.0|2\.5)|CC0(?: 1\.0)?|Public domain)$/.test(p.license)||(/^CC BY/.test(p.license)&&!p.author))return null;
 return p;
}
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const host='https://mi-cocina-inteligente.taznarll.workers.dev';
const dir=path.join(out,'recetas-publicas');
fs.mkdirSync(dir,{recursive:true});
const seen=new Set();
const cardPath='assets/social-recipes/v14.38.10';
let cards={};
if(process.argv.includes('--cards')){
 const {createRequire}=await import('node:module');
 const {renderCards}=createRequire(import.meta.url)('./social-recipe-card.cjs');
 const rows=ctx.rows.map(r=>({key:slug(r.name),title:r.name,photo:publicPhoto(r)}));
 assert.ok(rows.every(r=>/^[a-z0-9-]+$/.test(r.key))&&new Set(rows.map(r=>r.key)).size===rows.length);
 cards=await renderCards(rows,path.join(out,cardPath),fs.readFileSync(path.join(root,'assets/icon.svg')),undefined,path.join(root,cardPath));
}

for(const r of ctx.rows){
 const key=slug(r.name);
 assert.ok(key&&key.length<=150&&!seen.has(key),'Missing or duplicate public recipe slug: '+r.name);seen.add(key);
 const url=host+'/recetas-publicas/'+key;
 const photo=publicPhoto(r);
 const credit=photo?'Foto: '+(photo.author?photo.author+' · ':'')+photo.license:'';
 const desc=r.minutes+' min · 1 ración de referencia · Recetario inicial · '+(photo?'Foto orientativa: '+credit.replace('Foto: ','')+' · ':'')+'Ingredientes y preparación en Mi Cocina Inteligente.';
 const card=Object.hasOwn(cards,key);
 const image=card?host+'/'+cardPath+'/'+key+'.jpg':photo?.image||host+'/assets/share-icon.png';
 const alt=photo?'Resultado orientativo de '+r.name+' · '+credit:'Logotipo de Mi Cocina Inteligente';
 const socialAlt=card?'Mi Cocina Inteligente · '+r.name+(photo?' · Resultado orientativo · '+credit:' · Fotografía pendiente'):alt;
 const photoMeta=card?'<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">':photo?'<meta property="og:image:type" content="'+esc(photo.mime)+'"><meta property="og:image:width" content="'+photo.width+'"><meta property="og:image:height" content="'+photo.height+'">':'';
 const photoMarkup=photo?'<figure><img src="'+esc(photo.image)+'" width="'+photo.width+'" height="'+photo.height+'" alt="'+esc(alt)+'" referrerpolicy="no-referrer"><figcaption>Resultado orientativo (puede variar respecto a la receta). Foto: <a href="'+esc(photo.source)+'">'+esc(photo.author||'Wikimedia Commons')+'</a> · <a href="'+esc(photo.licenseUrl)+'">'+esc(photo.license)+'</a></figcaption></figure>':'';
 const steps=String(r.steps||'').split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean);
 const entry=host+'/?receta='+encodeURIComponent(key);
 const invitation='<section class="join" aria-label="Únete a Mi Cocina Inteligente"><h2>Tu cocina, siempre contigo</h2><p>Guarda tus recetas favoritas, organiza tu despensa y planifica tus compras. Crea tu cuenta gratuita para empezar.</p><a class="cta" href="'+entry+'">Crear cuenta gratis o iniciar sesión</a><details><summary>Instalar Mi Cocina Inteligente</summary><p>Abre la aplicación en Safari (iPhone) o Chrome (Android). Usa Compartir → Añadir a pantalla de inicio en iPhone, o Instalar aplicación en el menú de Chrome. Si estás en WhatsApp o Facebook, abre primero el enlace en tu navegador.</p><a class="install" href="'+entry+'">Abrir aplicación</a></details></section>';
 const page='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="description" content="'+esc(desc)+'"><title>'+esc(r.name)+' | Mi Cocina Inteligente</title><link rel="canonical" href="'+url+'"><meta property="og:type" content="article"><meta property="og:locale" content="es_ES"><meta property="og:site_name" content="Mi Cocina Inteligente"><meta property="og:title" content="'+esc(r.name)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="'+esc(image)+'"><meta property="og:image:alt" content="'+esc(socialAlt)+'">'+photoMeta+'<link rel="icon" href="../assets/icon.svg"><style>*,*::before,*::after{box-sizing:border-box}body{font-family:system-ui,-apple-system,sans-serif;background:#f3f5f2;color:#253126;margin:0;padding:24px 16px;line-height:1.55}main{max-width:680px;margin:auto;background:#fff;border:1px solid #dfe5df;border-radius:26px;padding:clamp(20px,5vw,36px)}header{display:flex;align-items:center;gap:12px;margin-bottom:20px}header img{width:48px;height:48px;border-radius:12px}header a{color:#245640;font-weight:750;text-decoration:none}h1{font-size:clamp(28px,6vw,42px);line-height:1.12;margin:18px 0 8px;letter-spacing:-.04em}figure{margin:18px 0}figure img{display:block;width:100%;height:auto;max-height:420px;object-fit:contain;background:#eef2ee;border-radius:16px}figcaption{font-size:13px;color:#51665a;margin-top:8px}figcaption a{color:#245640}h2{font-size:22px;margin-top:26px}p,li{overflow-wrap:anywhere}.meta{color:#51665a}.cta{display:block;text-align:center;background:#245640;color:#fff;padding:14px;border-radius:14px;font-weight:750;text-decoration:none;margin:20px 0}.beta-notice{margin:12px 0 20px;padding:12px 14px;border:1px solid #c9d9c8;border-radius:14px;background:#eef5e9;color:#294a36;font-size:14px;line-height:1.45}.beta-notice strong{display:block;margin-bottom:4px}.beta-notice p{margin:0}.join{padding:16px;border:1px solid #c9dfce;border-radius:16px;background:#eff7ef;margin:18px 0}.join h2{margin:0 0 8px;font-size:21px}.join p{margin:8px 0}.join .cta{margin:12px 0}.join summary{color:#245640;font-weight:700;cursor:pointer;min-height:44px;padding:10px 0}.join .install{display:block;color:#245640;font-weight:700;padding:10px 0}li{margin:8px 0}ul,ol{padding-left:24px}footer{color:#51665a;font-size:14px;border-top:1px solid #e1e6e1;margin-top:24px;padding-top:16px}</style></head><body><main><header><img src="../assets/icon.svg" alt=""><a href="'+host+'/">Mi Cocina Inteligente</a></header><aside class="beta-notice" aria-label="Aviso de fase de pruebas"><strong>Estamos en fase beta</strong><p>Mi Cocina Inteligente está en fase de pruebas. Estamos mejorando cada día y te pedimos disculpas de antemano por los pequeños fallos que puedas encontrar. ¡Gracias por acompañarnos!</p></aside><h1>'+esc(r.name)+'</h1><p class="meta">'+esc(r.cuisine||'')+' · '+esc(r.category)+' · '+esc(r.minutes)+' min</p><p class="meta">Recetario inicial · autor no registrado</p>'+photoMarkup+invitation+'<h2>Ingredientes para 1 persona</h2><ul>'+r.ingredients.map(([n,q,u])=>'<li>'+esc(n)+' · '+esc(q)+' '+esc(u)+'</li>').join('')+'</ul><h2>Preparación</h2><ol>'+steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol><p class="meta">Cantidades y tiempos orientativos. Ajusta las raciones en la aplicación.</p>'+invitation+'<footer>Recetario gratuito. En la aplicación puedes organizar tu despensa y consultar recetas. Puedes leer esta receta sin cuenta; para utilizar la aplicación debes registrarte o iniciar sesión.</footer></main></body></html>';
 fs.writeFileSync(path.join(dir,key+'.html'),page);
}
assert.equal(seen.size,ctx.rows.length);
console.log('Generated '+seen.size+' public catalog recipe pages with individual Open Graph metadata');
