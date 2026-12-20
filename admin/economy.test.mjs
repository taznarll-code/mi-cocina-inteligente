import fs from 'node:fs';import assert from 'node:assert/strict';import vm from 'node:vm';
const html=fs.readFileSync('admin/index.html','utf8');
const code=html.slice(html.indexOf('const economyTiers='),html.indexOf('async function renderGrowth('));
const calls=[],nodes=[];
class Node{constructor(tag){this.tag=tag;this.children=[];this.handlers={};nodes.push(this)}append(...n){this.children.push(...n)}setAttribute(){}addEventListener(k,v){this.handlers[k]=v}}
const data={tier:0,registered:8,online_mean:1.2,qualified:0,hours_reserved:168,ads_active:false,next_review:'2026-12-27T00:00:00Z'};
let allowed=true;
const ctx=vm.createContext({document:{createElement:t=>new Node(t)},panel:new Node('section'),directoryRequest:1,sessionGeneration:1,active:'recompensas',overview:{},client:{rpc:async(name,args)=>{calls.push([name,args]);return allowed?{data}:{error:true}}},render(){},confirm:()=>false});
vm.runInContext(code,ctx);
assert.ok(ctx.economyValid(data));assert.equal(ctx.economyValid({...data,tier:7}),false);
await ctx.renderEconomy();assert.equal(calls[0][0],'kitchen_economy_admin_status');assert.ok(nodes.some(n=>n.textContent==='Referidos válidos'));assert.ok(nodes.some(n=>n.textContent==='Desactivada'));
const button=nodes.find(n=>n.textContent==='Confirmar subida de tramo');assert.ok(button);
const select=nodes.find(n=>n.tag==='select');select.value='1';await button.handlers.click();assert.equal(calls.length,1);
allowed=false;await ctx.renderEconomy();assert.ok(nodes.some(n=>n.textContent==='No hay datos autorizados disponibles. No se muestran valores estimados.'));
assert.match(html,/id==='recompensas'&&overview/);assert.match(html,/14\.38\.15/);console.log('PASS admin economy: live RPC, validated data, denied requests and cancelled mutations');
