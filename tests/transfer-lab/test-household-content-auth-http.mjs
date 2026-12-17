import assert from 'node:assert/strict';
const base=process.env.API_URL,key=process.env.ANON_KEY;
assert.match(base,/^http:\/\/(127\.0\.0\.1|localhost):54321$/);assert.ok(key);
async function request(path,method,body,token){
 const r=await fetch(base+path,{method,headers:{apikey:key,Authorization:'Bearer '+(token||key),'Content-Type':'application/json',Prefer:'return=representation'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const t=await r.text();let data;try{data=JSON.parse(t)}catch{data=t}return {status:r.status,data};
}
async function signup(email){const password='Local-Test-Only!42';assert.equal((await request('/auth/v1/signup','POST',{email,password})).status,200);const r=await request('/auth/v1/token?grant_type=password','POST',{email,password});assert.equal(r.status,200);assert.ok(r.data.access_token);return {token:r.data.access_token,id:r.data.user.id}}
const owner=await signup('invitation-owner@example.com'),member=await signup('invitation-member@example.com'),outsider=await signup('invitation-outsider@example.com');
const table='/rest/v1/kitchen_household_invites';
const rpc=(method,body,user,id)=>request(table+(id?'?id=eq.'+id:''),method,body,user?.token);
const row=id=>({id,household_id:'00000000-0000-0000-0000-000000000101',owner_id:owner.id,invitee_id:member.id});
function count(r,n){assert.ok([200,201].includes(r.status),'request status '+r.status);assert.ok(Array.isArray(r.data));assert.equal(r.data.length,n);}
function denied(r){assert.ok([401,403].includes(r.status)||r.status===200&&Array.isArray(r.data)&&r.data.length===0,'unauthorized operation: HTTP '+r.status+' code '+(r.data?.code||'none')+' message '+(r.data?.message||'none')+' rows '+(Array.isArray(r.data)?r.data.length:'n/a'));}
const home='/rest/v1/kitchen_households';
const house=(method,body,user)=>request(home+(method==='PATCH'?'?id=eq.00000000-0000-0000-0000-000000000101':''),method,body,user?.token);
count(await rpc('POST',row(1),owner),1);
denied(await house('GET',undefined,member));
count(await rpc('PATCH',{accepted:true},member,1),1);
count(await house('GET',undefined,member),1);
const fields=[['pantry','can_pantry',[{fixture:1}]],['shopping','can_shopping',[{fixture:2}]],['budget_cents','can_budget',1234],['expenses','can_expenses',[{fixture:3}]],['food_usage','can_usage',[{fixture:4}]]];
for(const [field,permission,value] of fields){
 console.log('Checking denied shared field: '+field);
 denied(await house('PATCH',{[field]:value},member));
 count(await rpc('PATCH',{[permission]:true},owner,1),1);
 const result=await house('PATCH',{[field]:value},member);count(result,1);assert.deepEqual(result.data[0][field],value);
 count(await rpc('PATCH',{[permission]:false},owner,1),1);
}
count(await rpc('PATCH',{can_pantry:true},owner,1),1);
denied(await house('PATCH',{pantry:[],budget_cents:9999},member));
denied(await house('PATCH',{owner_id:member.id},member));
denied(await house('GET',undefined,outsider));
denied(await house('PATCH',{budget_cents:9999},outsider));
denied(await house('GET',undefined,undefined));
const snapshot=await house('GET',undefined,owner);count(snapshot,1);
for(const [field,,value] of fields)assert.deepEqual(snapshot.data[0][field],value);
assert.equal(snapshot.data[0].owner_id,owner.id);
const freshId='00000000-0000-0000-0000-000000000102';
denied(await house('POST',{id:freshId,owner_id:owner.id},outsider));
count(await house('POST',{id:freshId,owner_id:owner.id},owner),1);
for(const u of [member,owner]){
 assert.ok([200,204].includes((await request('/auth/v1/logout?scope=global','POST',{},u.token)).status));
 denied(await house('GET',undefined,u));denied(await house('PATCH',{budget_cents:9999},u));denied(await house('POST',{id:'00000000-0000-0000-0000-000000000103',owner_id:u.id},u));
}
console.log('PASS: five shared content fields over genuine local Auth REST, individual permissions, mixed-write integrity, creation, isolation and revoked session denial');
