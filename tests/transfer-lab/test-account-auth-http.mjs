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
 const signup=await call('/auth/v1/signup',{email,password});
 assert.equal(signup.status,200,'signup failed');
 const login=await call('/auth/v1/token?grant_type=password',{email,password});
 assert.equal(login.status,200,'login failed');
 assert.ok(login.data.access_token);
 return login.data.access_token;
}
const a=await signup('account-lab-a@example.com'),b=await signup('account-lab-b@example.com');
const rpc=(action,token)=>call('/rest/v1/rpc/lab_account_request',{action},token);
for(const token of [undefined,'invalid.token.value']) assert.ok([401,403].includes((await rpc('request',token)).status),'anonymous or invalid token accepted');
async function expect(action,token,value){const r=await rpc(action,token);assert.equal(r.status,200,'RPC failed: '+JSON.stringify(r.data));assert.equal(r.data,value)}
await expect('request',a,'pending');
await expect('confirm',b,'not_pending');
await expect('cancel',a,'cancelled');
await expect('confirm',a,'not_pending');
await expect('request',a,'pending');
await expect('confirm',a,'confirmed');
await expect('confirm',a,'not_pending');
const logout=await call('/auth/v1/logout?scope=global',{},a);
assert.ok([200,204].includes(logout.status),'logout failed');
assert.ok([401,403].includes((await rpc('request',a)).status),'revoked token accepted');
await expect('request',b,'pending');
console.log('Real local Auth: login, ownership isolation, confirmation, cancellation, global logout and revoked JWT rejection passed');

 // Local fixture exercises the exact production owner guard, not actual admin data.
 const admin=await signup('admin-lab-owner@example.com');
 const adminGuard=token=>call('/rest/v1/rpc/lab_admin_guard',{},token);
 const allowed=await adminGuard(admin);
 assert.equal(allowed.status,200,'synthetic administrator denied');
 assert.equal(allowed.data,true);
 for(const token of [b,a,undefined,'invalid.token.value']){
  const denied=await adminGuard(token);
  assert.ok([401,403].includes(denied.status),'unauthorized administrator access');
 }
 const adminLogout=await call('/auth/v1/logout?scope=global',{},admin);
 assert.ok([200,204].includes(adminLogout.status));
 assert.ok([401,403].includes((await adminGuard(admin)).status),'revoked administrator accepted');
 console.log('PASS: administrator guard accepts owner and rejects ordinary, invalid and revoked sessions');

const sessionGuard=token=>call('/rest/v1/rpc/lab_verified_session',{},token);
const uid=token=>JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8')).sub;
const c=await signup('verified-session-lab@example.com');
for(const token of [b,c]){
 const allowed=await sessionGuard(token);
 assert.equal(allowed.status,200,'verified user denied');
 assert.equal(allowed.data,uid(token),'identity mismatch');
}
for(const token of [a,admin,undefined,'invalid.token.value']){
 assert.ok([401,403].includes((await sessionGuard(token)).status),'invalid or revoked session accepted');
}
const cLogout=await call('/auth/v1/logout?scope=global',{},c);
assert.ok([200,204].includes(cLogout.status));
assert.ok([401,403].includes((await sessionGuard(c)).status),'revoked verified session accepted');
assert.equal((await sessionGuard(b)).data,uid(b),'unrelated session affected');
console.log('PASS: verified session helper over real local Auth HTTP, identity isolation and global logout');
