const CACHE='mi-cocina-shell-11.3';
const ROOT=new URL('./',self.registration.scope).href;
const SHELL=new URL('index.html',ROOT).href;
const ASSETS=[SHELL,new URL('manifest.webmanifest',ROOT).href,new URL('assets/icon.svg',ROOT).href];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mi-cocina-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(ROOT))return;if(req.mode==='navigate'&&(u.pathname===new URL(ROOT).pathname||u.pathname===new URL(SHELL).pathname)){event.respondWith(fetch(req).then(response=>{if(response.ok&&response.type==='basic'){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(SHELL,copy)))}return response}).catch(()=>caches.match(SHELL).then(r=>r||new Response('Aplicación no disponible sin conexión todavía.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}))));return}if(ASSETS.includes(u.href)){event.respondWith(fetch(req).catch(()=>caches.match(req).then(r=>r||new Response('',{status:503}))));}});
