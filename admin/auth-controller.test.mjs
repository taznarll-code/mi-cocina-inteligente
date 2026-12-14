import assert from 'node:assert/strict';
import {createAdminAuth} from './auth-controller.mjs';
function fixture({level='aal1',factors=[],deny=false,invalid=false}={}){
 let state,clears=0,rpcs=0,signouts=0;
 const ok=data=>({data,error:null});
 const client={auth:{signInWithPassword:async()=>invalid?{error:true}:ok({}),getUser:async()=>ok({user:{id:'test'}}),signOut:async()=>{signouts++;return ok({})},mfa:{getAuthenticatorAssuranceLevel:async()=>ok({currentLevel:level}),listFactors:async()=>ok({totp:factors}),enroll:async()=>ok({id:'factor',totp:{secret:'TEST_ONLY'}}),challengeAndVerify:async({code})=>{if(code!=='123456')return {error:true};level='aal2';return ok({})}}},rpc:async()=>{rpcs++;return deny?{error:true}:ok({registered_accounts:2})}};
 const auth=createAdminAuth(client,{onClear:()=>clears++,onState:s=>state=s});
 return {auth,client,get state(){return state},get rpcs(){return rpcs},get clears(){return clears},get signouts(){return signouts}};
}
const a=fixture();await a.auth.login('test@example.invalid','synthetic');assert.equal(a.state.stage,'enroll_available');assert.equal(a.rpcs,0);
await a.auth.enroll();assert.equal(a.state.stage,'enrollment');await a.auth.verify('000000');assert.equal(a.state.stage,'invalid_code');assert.equal(a.rpcs,0);
await a.auth.verify('123456');assert.equal(a.state.stage,'authorized');assert.equal(a.state.overview.registered_accounts,2);
await a.auth.logout();assert.equal(a.state.stage,'locked');assert.equal(a.signouts,1);
const b=fixture({level:'aal2',deny:true});await b.auth.login('test@example.invalid','synthetic');assert.equal(b.state.stage,'denied');assert.equal(b.state.overview,undefined);
const c=fixture({factors:[{id:'factor',status:'verified'}]});await c.auth.login('test@example.invalid','synthetic');assert.equal(c.state.stage,'challenge');assert.equal(c.rpcs,0);
const d=fixture({invalid:true});await d.auth.login('test@example.invalid','synthetic');assert.equal(d.state.stage,'error');assert.equal(d.rpcs,0);
const e=fixture({level:'aal2'});let release;e.client.rpc=()=>new Promise(r=>release=r);const pending=e.auth.login('test@example.invalid','synthetic');while(!release)await new Promise(r=>setImmediate(r));await e.auth.logout();release({data:{registered_accounts:2}});await pending;assert.equal(e.state.stage,'locked');
console.log('Authentication controller checks passed with simulated SDK responses');

const recovery=fixture();let removed=[],created=0;
recovery.client.auth.mfa.listFactors=async()=>({data:{totp:[],all:[{id:'pending-admin',status:'unverified',factor_type:'totp',friendly_name:'Mi Cocina Admin'},{id:'other',status:'unverified',factor_type:'totp',friendly_name:'Other app'}]}});
recovery.client.auth.mfa.unenroll=async({factorId})=>{removed.push(factorId);return {data:{}}};
recovery.client.auth.mfa.enroll=async()=>{created++;return {data:{id:'new-factor',totp:{secret:'TEST_ONLY'}}}};
await recovery.auth.login('test@example.invalid','synthetic');await recovery.auth.enroll();
assert.deepEqual(removed,['pending-admin']);assert.equal(created,1);assert.equal(recovery.state.stage,'enrollment');
const preserve=fixture({factors:[{id:'verified',status:'verified'}]});preserve.client.auth.mfa.unenroll=async()=>{throw Error('Must not remove verified factor')};preserve.client.auth.mfa.enroll=async()=>{throw Error('Must not enroll duplicate')};await preserve.auth.login('test@example.invalid','synthetic');await preserve.auth.enroll();assert.equal(preserve.state.stage,'challenge');
console.log('Incomplete enrollment recovery and verified factor preservation passed');
