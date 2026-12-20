import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mci-public-recipe-'));
try{
 execFileSync(process.execPath,['scripts/build-share-recipes.mjs',dir],{stdio:'inherit'});
 const files=fs.readdirSync(path.join(dir,'recetas-publicas'));
 assert.equal(files.length,317);
 const host='https://mi-cocina-inteligente.taznarll.workers.dev';
 const sitemap=fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8');
 const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,319);assert.equal(new Set(urls).size,319);
 assert.ok(urls.includes(host+'/')&&urls.includes(host+'/recetario'));
 const robots=fs.readFileSync(path.join(dir,'robots.txt'),'utf8');assert.ok(robots.includes('Sitemap: '+host+'/sitemap.xml'));
 const catalog=fs.readFileSync(path.join(dir,'recetario.html'),'utf8');
 assert.equal((catalog.match(/href="https:\/\/mi-cocina-inteligente\.taznarll\.workers\.dev\/recetas-publicas\//g)||[]).length,317);
 const feed=fs.readFileSync(path.join(dir,'recetario.xml'),'utf8');
 assert.equal((feed.match(/<item>/g)||[]).length,317);
 assert.equal(new Set([...feed.matchAll(/<guid isPermaLink="true">([^<]+)<\/guid>/g)].map(m=>m[1])).size,317);
 assert.ok(catalog.includes('href="'+host+'/recetario.xml"'));
 let withPhoto=0,withLogo=0;
 for(const f of files){
  assert.match(f,/^[a-z0-9-]+\.html$/);
  const h=fs.readFileSync(path.join(dir,'recetas-publicas',f),'utf8'),key=f.slice(0,-5);
  assert.ok(h.includes('property="og:url" content="https://mi-cocina-inteligente.taznarll.workers.dev/recetas-publicas/'+key+'"'));
  assert.ok(h.includes('property="og:title"')&&h.includes('property="og:image"'));
  assert.ok(h.includes('?receta='+key)&&h.includes('Ingredientes para 1 persona')&&h.includes('Preparación'));
  assert.equal((h.match(/Crear cuenta gratis o iniciar sesión/g)||[]).length,2);
  assert.equal((h.match(/Instalar Mi Cocina Inteligente/g)||[]).length,2);
  assert.equal(h.split('href="https://mi-cocina-inteligente.taznarll.workers.dev/?receta='+key+'"').length-1,4);
  const canonical=host+'/recetas-publicas/'+key;
  assert.ok(urls.includes(canonical));assert.ok(catalog.includes('href="'+canonical+'"'));
  const fb=new URL(h.match(/href="(https:\/\/www\.facebook\.com\/sharer\/[^"]+)"/)[1]);
  const wa=new URL(h.match(/href="(https:\/\/wa\.me\/[^"]+)"/)[1]);
  assert.equal(fb.searchParams.get('u'),canonical);
  assert.ok(wa.searchParams.get('text').endsWith('\n'+canonical));
  assert.ok(h.includes('href="'+host+'/recetario"'));
  assert.match(h,/Estamos en fase beta/);
  assert.match(h,/te pedimos disculpas de antemano/);
  assert.doesNotMatch(h,/supabase|localStorage|sessionStorage|data:image|<script|fb:app_id/i);
  assert.match(h,/og:description" content="\d+ min · 1 ración de referencia · Recetario inicial/);
  const image=h.match(/property="og:image" content="([^"]+)"/)?.[1];
  if(image.endsWith('/assets/share-icon.png')){withLogo++;assert.doesNotMatch(h,/Guardar en Pinterest/);assert.doesNotMatch(h,/<figure>|schema\.org\/Recipe/)}else{
   withPhoto++;const pin=new URL(h.match(/href="(https:\/\/www\.pinterest\.com\/pin\/create\/button\/\?[^\"]+)"/)[1].replaceAll('&amp;','&'));assert.equal(pin.searchParams.get('url'),canonical);assert.equal(pin.searchParams.get('media'),image);assert.ok(pin.searchParams.get('description').includes('Foto orientativa:'));assert.match(h,/itemscope itemtype="https:\/\/schema\.org\/Recipe"/);assert.match(h,/itemprop="recipeIngredient"/);assert.match(h,/itemprop="recipeInstructions"/);assert.match(h,/itemprop="image"/);assert.match(image,/^https:\/\/(?:upload|thumb)\.wikimedia\.org\//);
   assert.ok(h.includes('<img src="'+image+'"'));
   assert.match(h,/property="og:image:width" content="\d+"/);assert.match(h,/property="og:image:height" content="\d+"/);
   assert.match(h,/<figcaption>Resultado orientativo.*Foto: <a href="https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
   assert.match(h,/og:image:alt" content="Resultado orientativo de /);
   assert.match(h,/Foto orientativa:/);
  }
 }
 assert.equal(withPhoto,107);assert.equal(withLogo,210);
 const chicken=fs.readFileSync(path.join(dir,'recetas-publicas','pollo-guisado-con-patatas.html'),'utf8');
 assert.match(chicken,/og:image" content="https:\/\/thumb\.wikimedia\.org\/[^"]*Chicken_stew_/);
 assert.match(chicken,/E4024 · CC BY-SA 4\.0/);assert.match(chicken,/https:\/\/creativecommons\.org\/licenses\/by-sa\/4\.0/);
 assert.ok(fs.readFileSync(path.join(dir,'recetas-publicas','tortilla-de-patatas.html'),'utf8').includes('og:title" content="Tortilla de patatas"'));
 assert.ok(fs.readFileSync('assets/share-icon.png').subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
 console.log('PASS all public recipe links, metadata and absence of private data or tracking scripts');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
