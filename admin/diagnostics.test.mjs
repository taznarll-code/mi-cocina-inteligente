import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync('admin/index.html','utf8');
const src=html.slice(html.indexOf('const diagnosticStates='),html.indexOf('async function renderGrowth'));
const item={code:'manual_general',app_version:'14.38.23',platform:'ios',state:'pending',severity:'low',occurrences:1,affected_accounts:1,first_seen:'2026-12-20T14:00:00Z',last_seen:'2026-12-20T14:00:00Z'};
const data={authorized:true,items:[item]};let result={data},calls=[],nodes=[];
class Node{constructor(t){this.tag=t;this.children=[];nodes.push(this)}append(...n){this.children.push(...n)}setAttribute(){}addEventListener(){}}
const ctx=vm.createContext({document:{createElement:t=>new Node(t)},panel:new Node('section'),directoryRequest:1,sessionGeneration:1,active:'tecnico',overview:{},client:{rpc:async name=>{calls.push(name);return result}},render(){}});
vm.runInContext(src,ctx);
assert.ok(ctx.diagnosticReportValid(data));assert.equal(ctx.diagnosticReportValid({...data,authorized:false}),false);assert.equal(ctx.diagnosticReportValid({authorized:true,items:[{...item,state:'unknown'}]}),false);
await ctx.renderDiagnostics();assert.deepEqual(calls,['kitchen_diagnostic_dashboard']);assert.ok(nodes.some(n=>n.textContent==='manual_general'));
result={data:{authorized:false,items:[item]}};nodes=[];await ctx.renderDiagnostics();assert.ok(!nodes.some(n=>n.textContent==='manual_general'));assert.ok(nodes.some(n=>n.textContent?.includes('No hay respuesta')));
ctx.overview=null;const before=calls.length;await ctx.renderDiagnostics();assert.equal(calls.length,before);
assert.match(html,/14\.38\.23/);assert.match(html,/Herramientas pendientes de recuperación/);
console.log('PASS admin release history, authorized diagnostics and fail-closed rendering');
