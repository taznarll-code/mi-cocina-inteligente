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
function denied(r){assert.ok([401,403].includes(r.status)||r.status===200&&Array.isArray(r.data)&&r.data.length===0,'unauthorized operation');}
count(await rpc('POST',[row(1),row(2),row(3)],owner),3);
count(await rpc('GET',undefined,owner),3);
count(await rpc('PATCH',{can_pantry:true,member_name:'Fixture member'},owner,1),1);
count(await rpc('GET',undefined,member),3);
denied(await rpc('PATCH',{accepted:true},owner,1));
denied(await rpc('POST',{...row(6),owner_id:member.id},member));
denied(await rpc('PATCH',{accepted:true,can_budget:true},member,1));
denied(await rpc('PATCH',{accepted:true,member_name:'Unauthorized'},member,1));
const unchanged=await rpc('GET',undefined,owner,1);count(unchanged,1);assert.equal(unchanged.data[0].accepted,false);assert.equal(unchanged.data[0].can_budget,false);assert.equal(unchanged.data[0].member_name,'Fixture member');
count(await rpc('PATCH',{accepted:true},member,1),1);
count(await rpc('DELETE',undefined,member,2),1);
for(const method of ['GET','PATCH','DELETE'])denied(await rpc(method,method==='PATCH'?{accepted:true}:undefined,outsider,3));
denied(await rpc('POST',row(4),outsider));
denied(await rpc('GET',undefined,undefined));
count(await rpc('POST',{...row(7),expires_at:new Date(Date.now()-86400000).toISOString()},owner),1);
denied(await rpc('PATCH',{accepted:true},member,7));
const expired=await rpc('GET',undefined,owner,7);count(expired,1);assert.equal(expired.data[0].accepted,false);
count(await rpc('DELETE',undefined,owner,7),1);
const retained=await rpc('GET',undefined,owner,3);count(retained,1);assert.equal(retained.data[0].accepted,false);
for(const u of [owner,member]){
 assert.ok([200,204].includes((await request('/auth/v1/logout?scope=global','POST',{},u.token)).status));
 for(const method of ['GET','PATCH','DELETE'])denied(await rpc(method,method==='PATCH'?{accepted:true}:undefined,u,3));
 denied(await rpc('POST',row(5),u));
}
console.log('PASS: five invitation operations via genuine local Auth and direct REST RLS, escalation, expired invitations and revoked sessions denied; rejected writes verified unchanged');
