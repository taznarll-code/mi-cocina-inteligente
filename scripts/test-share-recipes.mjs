import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mci-public-recipe-'));
try{
 execFileSync(process.execPath,['scripts/build-share-recipes.mjs',dir],{stdio:'inherit'});
 const files=fs.readdirSync(path.join(dir,'recetas-publicas'));
 assert.equal(files.length,317);
 for(const f of files){
  assert.match(f,/^[a-z0-9-]+\.html$/);
  const h=fs.readFileSync(path.join(dir,'recetas-publicas',f),'utf8'),key=f.slice(0,-5);
  assert.ok(h.includes('property="og:url" content="https://mi-cocina-inteligente.taznarll.workers.dev/recetas-publicas/'+key+'"'));
  assert.ok(h.includes('property="og:title"')&&h.includes('property="og:image"'));
  assert.ok(h.includes('?receta='+key)&&h.includes('Ingredientes para 1 persona')&&h.includes('Preparación'));
  assert.doesNotMatch(h,/supabase|localStorage|sessionStorage|data:image|<script|fb:app_id/i);
 }
 assert.ok(fs.readFileSync(path.join(dir,'recetas-publicas','tortilla-de-patatas.html'),'utf8').includes('og:title" content="Tortilla de patatas"'));
 assert.ok(fs.readFileSync('assets/share-icon.png').subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
 console.log('PASS all public recipe links, metadata and absence of private data or tracking scripts');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
