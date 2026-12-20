const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const html=fs.readFileSync("index.html","utf8");
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('mi-cocina-section-tutorials-v2'));
assert.ok(source);
const routes=['inicio','inventario','escaner','novedades','soporte','recetas','compra','perfil','familia','ajustes','alarmas','auditoria','biblioteca','catalogo','clasificacion','fotosrecetas','gastos','habitos','insignias','misiones','misrecetas','preferencias','recompensas','referidos','semanal','tickets','vision','voz'];
function boot(values,lang){
 const nodes={};let change;
 class Element{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.events={};this.dataset={};this.open=false;}
 append(...items){this.children.push(...items);for(const x of items)if(x?.id)nodes[x.id]=x;}
 replaceChildren(...items){this.children=[];this.append(...items)}
 setAttribute(){}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
 get firstChild(){return this.children[0];}
 }
 const body=new Element("body");
 nodes.accessScreen={hidden:false};nodes.kitchenShell={inert:true};
 const document={body,createElement:t=>new Element(t),createTextNode:t=>t,getElementById:id=>nodes[id],querySelector:()=>Object.values(nodes).find(x=>x?.open)};
 const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 vm.runInNewContext(source,{document,window:{KitchenInternational:{readPreferences:()=>({language:lang})}},localStorage,navigator:{language:lang},MutationObserver:class{constructor(fn){change=fn}observe(){} }});
 const route=t=>{nodes.sectionTutorialEntry=new Element('div');nodes.sectionTutorialEntry.dataset.tutorialRoute=t;nodes.welcomeTutorialEntry=t==='perfil'?new Element('div'):null;change()};
 route('inicio');
 return {dialog:nodes.welcomeTutorial,route,change,unlock(){nodes.accessScreen.hidden=true;nodes.kitchenShell.inert=false;change()},lock(){nodes.accessScreen.hidden=false;nodes.kitchenShell.inert=true;change()},get host(){return nodes.sectionTutorialEntry},get profile(){return nodes.welcomeTutorialEntry}};
}
const seenKey='mi-cocina-section-tutorials-v2';
for(const [lang,title] of Object.entries({es:'Bienvenido a Mi Cocina',en:'Welcome to Mi Cocina',de:'Willkommen bei Mi Cocina',fr:'Bienvenue dans Mi Cocina'})){
 const values=new Map();let b=boot(values,lang);
 assert.equal(b.dialog.open,false);assert.equal(values.size,0);
 b.unlock();assert.equal(b.dialog.open,true);assert.equal(b.dialog.children[0].textContent,title);
 assert.equal(b.dialog.children[1].textContent,'1 / 9');
 assert.equal(b.dialog.children.at(-1).children[0].disabled,true);
 b.dialog.children.at(-1).children[1].onclick();assert.equal(b.dialog.children[1].textContent,'2 / 9');
 b.dialog.children.at(-1).children[0].onclick();assert.equal(b.dialog.children[1].textContent,'1 / 9');
 b.dialog.close();b.change();assert.equal(b.dialog.open,false);
 for(const route of routes){
  b.route(route);assert.ok(b.host.firstChild.textContent);
  assert.equal(b.dialog.open,route!=='inicio',route);
  if(!b.dialog.open)b.host.firstChild.onclick();
  assert.ok(b.dialog.open,route);assert.ok(b.dialog.children[2].textContent.length>20);
  const number=Number(b.dialog.children[1].textContent.split(' / ')[1]);assert.ok(number>=3);
  for(let i=1;i<number;i++)b.dialog.children.at(-1).children[1].onclick();
  b.dialog.children.at(-1).children[1].onclick();assert.equal(b.dialog.open,false);
  b.route(route);assert.equal(b.dialog.open,false);
 }
 assert.equal(JSON.parse(values.get(seenKey)).length,routes.length+1);
 b=boot(values,lang);b.unlock();assert.equal(b.dialog.open,false);
 b.route('perfil');b.profile.firstChild.onclick();assert.equal(b.dialog.open,true);b.lock();assert.equal(b.dialog.open,false);
}
const legacy=new Map([['mi-cocina-welcome-dismissed-v1','1']]);
const b=boot(legacy,'es');b.unlock();assert.equal(b.dialog.open,false);
b.route('perfil');b.dialog.close();
const opt=b.profile.children[1].children[0];opt.checked=true;opt.onchange();
b.route('tickets');assert.equal(b.dialog.open,false);b.host.firstChild.onclick();assert.equal(b.dialog.open,true);b.dialog.close();
const next=boot(legacy,'es');next.unlock();next.route('compra');assert.equal(next.dialog.open,false);
next.host.firstChild.onclick();assert.equal(next.dialog.open,true);
console.log("Tutorials: access gate, 28 sections, four languages, navigation, once-only persistence, replay, global opt-out and legacy preference PASS");
