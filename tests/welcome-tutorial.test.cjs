const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const html=fs.readFileSync("index.html","utf8");
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('mi-cocina-welcome-dismissed-v1'));
assert.ok(source,"tutorial script present");
function boot(storage,lang){
 const nodes={};
 class Element{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.events={};this.open=false;}
 append(...items){this.children.push(...items);for(const x of items)if(x?.id)nodes[x.id]=x;}
 replaceChildren(){this.children=[];}
 setAttribute(){}
 addEventListener(name,fn){this.events[name]=fn;}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
 get firstChild(){return this.children[0];}
 }
 const body=new Element("body"),host=new Element("div");nodes.welcomeTutorialEntry=host;
 const document={body,createElement:t=>new Element(t),createTextNode:t=>t,getElementById:id=>nodes[id]};
 vm.runInNewContext(source,{document,window:{KitchenInternational:{readPreferences:()=>({language:lang})}},localStorage:storage,navigator:{language:lang},MutationObserver:class{observe(){}}});
 return {dialog:nodes.welcomeTutorial,host};
}
const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
let {dialog}=boot(storage,"es");assert.equal(dialog.open,true);
assert.equal(dialog.children[0].textContent,"Bienvenido a Mi Cocina");
let controls=dialog.children.at(-1);assert.equal(controls.children[0].disabled,true);
controls.children[1].onclick();assert.equal(dialog.children[1].textContent,"2 / 6");
dialog.close();assert.equal(values.size,0);
({dialog}=boot(storage,"de"));assert.equal(dialog.open,true);assert.equal(dialog.children[0].textContent,"Willkommen bei Mi Cocina");
const checkbox=dialog.children[4].children[0];checkbox.checked=true;checkbox.onchange();dialog.close();assert.equal(values.get("mi-cocina-welcome-dismissed-v1"),"1");
let result=boot(storage,"fr");assert.equal(result.dialog.open,false);result.host.firstChild.onclick();assert.equal(result.dialog.open,true);assert.equal(result.dialog.children[0].textContent,"Bienvenue dans Mi Cocina");
result.dialog.close();result=boot(storage,"en");result.host.firstChild.onclick();assert.equal(result.dialog.children[0].textContent,"Welcome to Mi Cocina");
for(let i=0;i<5;i++)result.dialog.children.at(-1).children[1].onclick();
assert.equal(result.dialog.children[1].textContent,"6 / 6");assert.equal(result.dialog.children.at(-1).children[1].disabled,true);
console.log("Welcome tutorial: navigation, explicit opt-out, persistence, replay and four languages PASS");
