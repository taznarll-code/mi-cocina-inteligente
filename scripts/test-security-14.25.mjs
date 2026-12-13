import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]).find(x=>x.includes('function cloudPublicKey('));
assert.ok(script,'Legacy cloud key validator exists');
const start=script.indexOf('function cloudPublicKey(');
const end=script.indexOf('function cloudConfig(',start);
assert.ok(end>start);
const c=vm.createContext({atob,JSON});
vm.runInContext(script.slice(start,end),c);
const jwt=role=>'eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.signature';
assert.equal(c.cloudPublicKey('sb_publishable_example'),true);
assert.equal(c.cloudPublicKey(jwt('anon')),true);
for(const key of ['sb_secret_example',jwt('service_role'),jwt('authenticated'),'invalid','',null])assert.equal(c.cloudPublicKey(key),false);
assert.ok(/function initializeCloud\(\).*cloudPublicKey\(c.key\)/.test(script),'Stored keys must be validated before use');
console.log('PASS: cloud key allowlist and stored configuration guard');

assert.ok(script.includes("sess.url!==cloud.url"),'Sessions must be bound to the configured project');
assert.ok(script.includes("url:cloud.url,token:cloud.token"),'Session records include project URL');
assert.ok(script.includes("if(cloud.token||cloud.household||cloud.saving||cloud.loading)"),'Active session prevents project switching');
assert.ok(script.includes("if(cloud.dirty||cloud.saving||cloud.loading)"),'Logout must not discard pending changes');
console.log('PASS: legacy session guards present');

assert.ok(html.includes('<meta name="referrer" content="no-referrer">'));
assert.ok(script.includes("cloud.loading=true;try{let memberships="));
assert.ok(script.includes("finally{if(ownsLoad)cloud.loading=false}"));
assert.ok(script.includes("credentials:'omit',referrerPolicy:'no-referrer'"));
console.log('PASS: referrer policy and legacy read guards');
