import assert from 'node:assert/strict';
const url='https://evxuploifsajbobvqfry.supabase.co';
const key="sb_publishable_Ijh6sVwtE-bUT3nFOo8nEg_2DAYAi2O";
async function request(path,body,token){
 const headers={apikey:key,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const r=await fetch(url+path,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 return {status:r.status,body:await r.json().catch(()=>null)};
}
for(const [path,body] of [['kitchen_transfer',{p_action:'accept',p_target:'00000000-0000-0000-0000-000000000000',p_recipient:null}],['kitchen_transfer_pending',{p_household:'00000000-0000-0000-0000-000000000000'}]]){
 for(const token of [null,'invalid-test-token']){
 const r=await request('/rest/v1/rpc/'+path,body,token);
 assert.ok([401,403,404].includes(r.status),path+' unexpected HTTP '+r.status);
 console.log(path,token?'invalid token':'anonymous','denied',r.status);
 }
}
console.log('Public HTTP denial checks passed. This does not test a valid authenticated session.');
