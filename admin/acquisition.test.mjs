import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync('admin/index.html','utf8');
const src=html.slice(html.indexOf('const acquisitionChannels='),html.indexOf('const economyTiers='));
const data={since:'2026-12-20T14:00:00Z',verified:3,reported:2,unknown:1,channels:{facebook:1,whatsapp:1}};
const nodes=[],calls=[];class Node{constructor(t){this.tag=t;this.children=[];nodes.push(this)}append(...n){this.children.push(...n)}setAttribute(){}addEventListener(){}}
const ctx=vm.createContext({document:{createElement:t=>new Node(t)},panel:new Node('section'),directoryRequest:1,sessionGeneration:1,active:'captacion',overview:{},client:{rpc:async name=>{calls.push(name);return {data}}},render(){}});
vm.runInContext(src,ctx);
assert.ok(ctx.acquisitionReportValid(data));assert.equal(ctx.acquisitionReportValid({...data,unknown:2}),false);assert.equal(ctx.acquisitionReportValid({...data,channels:{facebook:3}}),false);
await ctx.renderAcquisition();assert.deepEqual(calls,['kitchen_acquisition_admin_report']);assert.ok(nodes.some(n=>n.textContent==='Nuevas cuentas verificadas'));assert.ok(nodes.some(n=>n.textContent==='Facebook'));assert.ok(nodes.some(n=>n.textContent==='Sin respuesta'));assert.match(html,/14\.38\.18/);
console.log('PASS admin source reporting, verified aggregate validation and release 14.38.18');
