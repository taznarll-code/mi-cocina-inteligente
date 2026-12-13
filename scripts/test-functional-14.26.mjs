import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const expected=['familia','semanal','biblioteca','misrecetas','voz','vision','tickets','catalogo','habitos','gastos','alarmas','auditoria','fotosrecetas','misiones','clasificacion','insignias','recompensas','ajustes','perfil','preferencias','inicio','inventario','escaner','recetas','compra'];
const tabs=new Set([...html.matchAll(/data-tab=["']([a-z]+)["']/g)].map(m=>m[1]));
const start=html.indexOf('function render(){'),end=html.indexOf('\nfunction bind(){',start);
assert.ok(start>=0&&end>start,'Render dispatcher found');
const render=html.slice(start,end);
const routes=new Set([...render.matchAll(/tab==='([a-z]+)'/g)].map(m=>m[1]));
for(const name of expected){assert.ok(tabs.has(name),'Missing navigation: '+name);assert.ok(routes.has(name),'Missing render route: '+name)}
for(const name of tabs)assert.ok(routes.has(name),'Unconnected tab: '+name);
for(const m of html.matchAll(/\bgo\(['"]([a-z]+)['"]\)/g))assert.ok(routes.has(m[1]),'Unconnected direct route: '+m[1]);
assert.ok(render.includes('app.innerHTML=html;quickFoodBind();bind();'),'Rendered content receives event bindings');
console.log('PASS: '+tabs.size+' navigation destinations and direct routes (static coverage)');
