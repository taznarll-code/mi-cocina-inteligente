import assert from 'node:assert/strict';
const base=process.env.API_URL,key=process.env.ANON_KEY;
assert.match(base,/^http:\/\/(127\.0\.0\.1|localhost):54321$/);
assert.ok(key);
async function call(path,body,token){
 const r=await fetch(base+path,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+(token||key),'Content-Type':'application/json'},body:JSON.stringify(body)});
 const text=await r.text();let data;try{data=JSON.parse(text)}catch{data=text}
 return {status:r.status,data};
}
async function signup(email){
 const password='Local-Test-Only!42';
 assert.equal((await call('/auth/v1/signup',{email,password})).status,200,'signup failed');
 const r=await call('/auth/v1/token?grant_type=password',{email,password});
 assert.equal(r.status,200,'login failed');assert.ok(r.data.access_token);return r.data.access_token;
}
const owner=await signup('modules-owner@example.com'),member=await signup('modules-member@example.com');
const rpc=(action,token)=>call('/rest/v1/rpc/lab_module_call',{action},token);
async function ok(action,token){const r=await rpc(action,token);assert.equal(r.status,200,action+' failed');return r.data;}
async function denied(action,token){const r=await rpc(action,token);assert.ok([401,403].includes(r.status),action+' unauthorized');}
const restricted=['can_manage','read_incidents','change_incident','admin_summary'];
const previews=['shopping_preview','shopping_basket_preview'];
const own=['my_entitlement','my_cycle','my_totals'];
const actions=[...restricted,...previews,...own];
for(const token of [undefined,'invalid.token.value'])for(const action of actions)await denied(action,token);
assert.equal(await ok('can_manage',owner),true);
assert.equal(await ok('change_incident',owner),true);
const inc=await ok('read_incidents',owner);assert.equal(inc.authorized,true);assert.equal(inc.items.length,1);assert.equal(inc.items[0].state,'investigating');
assert.equal((await ok('admin_summary',owner)).authorized,true);
for(const action of previews){const r=await ok(action,owner);assert.equal(r.commercialAccess,false);}
assert.equal((await ok('my_entitlement',owner)).premium,true);
assert.equal((await ok('my_cycle',owner)).progress,1);
assert.deepEqual(await ok('my_totals',owner),{verified_total:1,pending_total:0,reward_enabled:false});
assert.equal(await ok('can_manage',member),false);
assert.deepEqual(await ok('read_incidents',member),{authorized:false,items:[]});
assert.equal(await ok('change_incident',member),false);
assert.deepEqual(await ok('admin_summary',member),{authorized:false});
for(const action of previews)await denied(action,member);
assert.equal((await ok('my_entitlement',member)).premium,false);
assert.equal((await ok('my_cycle',member)).progress,0);
assert.deepEqual(await ok('my_totals',member),{verified_total:0,pending_total:0,reward_enabled:false});
assert.ok([200,204].includes((await call('/auth/v1/logout?scope=global',{},owner)).status));
for(const action of [...previews,...own])await denied(action,owner);
for(const action of restricted){
 const r=await rpc(action,owner);
 if([401,403].includes(r.status))continue;
 assert.equal(r.status,200);
 if(action==='read_incidents')assert.deepEqual(r.data,{authorized:false,items:[]});
 else if(action==='admin_summary')assert.deepEqual(r.data,{authorized:false});
 else assert.equal(r.data,false);
}
assert.equal((await ok('my_entitlement',member)).premium,false);
console.log('PASS: nine module entry points over real local Auth HTTP, authorized and ordinary users, isolation, commercial restrictions and logout');
