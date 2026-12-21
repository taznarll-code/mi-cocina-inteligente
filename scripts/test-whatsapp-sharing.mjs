import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const ctx=vm.createContext({db:{},URLSearchParams,esc:t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))});
vm.runInContext(html.slice(html.indexOf('const recipes=['),html.indexOf("const app=document.getElementById('app')"))+'\nthis.rows=recipes;',ctx);
vm.runInContext(html.slice(html.indexOf('const dishPhotos='),html.indexOf('function dishPhoto('))+'\nthis.photos=dishPhotos;this.pinCatalog=pinterestPhotoCatalog;',ctx);
vm.runInContext(html.slice(html.indexOf('function recipeShareSlug('),html.indexOf('function recipeShareStatus(')),ctx);
const check=(markup,expected,title)=>{
 const links=[...markup.matchAll(/<a class="recipe-(facebook|whatsapp)-link" href="([^"]+)" target="_blank" rel="noopener noreferrer">/g)];
 assert.equal(links.length,2);
 const fb=new URL(links[0][2]),wa=new URL(links[1][2]);
 assert.equal(fb.hostname,'www.facebook.com');assert.equal(fb.searchParams.get('u'),expected);
 assert.equal(wa.origin,'https://wa.me');assert.equal(wa.pathname,'/');
 const msg=wa.searchParams.get('text');assert.ok(msg.endsWith('\n'+expected));assert.ok(msg.includes(title));
 assert.doesNotMatch(msg,/access_token|refresh_token|supabase/);
};
const access=html.match(/<section class="access-share" aria-label="Compartir Mi Cocina Inteligente"[\s\S]*?<\/section>/)[0];
check(access,'https://mi-cocina-inteligente.taznarll.workers.dev/','Mi Cocina Inteligente');
assert.equal(ctx.rows.length,317);
const verified=JSON.parse(fs.readFileSync('data/recipe-social-photos.json','utf8')).files;
const valid=p=>p&&/^https:\/\/(?:upload|thumb)\.wikimedia\.org\//.test(p.image)&&/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.source)&&/^https:\/\/(?:creativecommons\.org|commons\.wikimedia\.org)\//.test(p.licenseUrl)&&/^image\/(?:jpeg|png)$/.test(p.mime)&&Number.isInteger(p.width)&&Number.isInteger(p.height)&&Math.min(p.width,p.height)>=200&&/^(?:CC BY(?:-SA)? (?:[1-4]\.0|2\.5)|CC0(?: 1\.0)?|Public domain)$/.test(p.license)&&(!/^CC BY/.test(p.license)||p.author);
const expectedCatalog=Object.fromEntries(Object.entries(verified).filter(([file,p])=>valid(p)).map(([file,p])=>[file,[p.image,p.author||'',p.license,p.source,p.licenseUrl]]));
assert.deepEqual(JSON.parse(JSON.stringify(ctx.pinCatalog)),expectedCatalog);
let pinterestCount=0;
for(const row of ctx.rows){
 const markup=ctx.recipeSocialLinks(row),expected=ctx.recipePublicShareURL(row);
 check(markup,expected,row.name);
 const pin=markup.match(/href="([^"]+)" target="_blank" rel="noopener noreferrer">Guardar en Pinterest<\/a>/);
 const file=ctx.photos[row.name]?.[0],p=file&&Object.hasOwn(verified,file)?verified[file]:null;
 if(!valid(p)){assert.equal(pin,null,'Unverified photo must not be shared: '+row.name);continue;}
 assert.ok(p&&pin,'Verified photo should have a Pin: '+row.name);
 const url=new URL(pin[1].replace(/&amp;/g,'&'));
 assert.equal(url.origin,'https://www.pinterest.com');
 assert.equal(url.pathname,'/pin/create/button/');
 assert.equal(url.searchParams.get('url'),expected);
 const media=new URL(url.searchParams.get('media'));
 assert.equal(media.href,p.image);
 const desc=url.searchParams.get('description');
 assert.ok(desc.includes(row.name)&&desc.includes(p.author||'')&&desc.includes(p.source)&&desc.includes(p.license)&&desc.includes(p.licenseUrl));
 assert.doesNotMatch(desc,/access_token|refresh_token|supabase/);
 pinterestCount++;
}
assert.equal(pinterestCount,107);
assert.equal(ctx.recipePinterestLink({name:'No existe'}),'');
assert.equal((html.match(/\+recipeSocialLinks\(r\)\+/g)||[]).length,4);
assert.equal((html.match(/\+recipeFacebookLink\(r\)\+/g)||[]).length,1);
console.log('PASS WhatsApp and Facebook links for login and all 317 recipes, including four in-app placements');

console.log('PASS Pinterest links for 107 recipes with verified Wikimedia photos; no link for unverified recipes');
