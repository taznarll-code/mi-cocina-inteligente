import assert from 'node:assert/strict';
const url='https://evxuploifsajbobvqfry.supabase.co';
const {KITCHEN_TEST_EMAIL:email,KITCHEN_TEST_PASSWORD:password,KITCHEN_PUBLIC_KEY:key}=process.env;
assert.ok(email&&password&&key,'Missing protected test configuration');
async function request(path,body,token){
 const r=await fetch(url+path,{method:'POST',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 return {status:r.status,body:await r.json().catch(()=>null)};
}
let token;
try{
 const login=await request('/auth/v1/token?grant_type=password',{email,password});
 assert.equal(login.status,200,'Test login failed');
 token=login.body?.access_token;
 assert.ok(token,'No access token');
 const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());
 assert.equal(claims.role,'authenticated');
 assert.ok(claims.session_id);
 const user=await fetch(url+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});
 assert.equal(user.status,200,'Server did not confirm test identity');
 console.log('Valid Supabase session verified');
 const result=await request('/rest/v1/rpc/kitchen_transfer_pending',{p_household:'00000000-0000-0000-0000-000000000000'},token);
 if(process.env.KITCHEN_EXPECT_ENABLED==='true'){
 assert.equal(result.status,200,'Authenticated query failed');
 assert.deepEqual(result.body,[],'Unexpected household visibility');
 }else{
 assert.ok([401,403,404].includes(result.status),'Disabled API unexpectedly available');
 }
 console.log('Authenticated HTTP query matched expected access state',result.status);
}finally{
 if(token){const logout=await request('/auth/v1/logout',{},token);assert.ok(logout.status>=200&&logout.status<300,'Test session logout failed');}
}
