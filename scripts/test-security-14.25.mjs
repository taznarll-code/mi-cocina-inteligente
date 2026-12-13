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
const loadStart=script.indexOf('async function cloudLoadHousehold('),loadEnd=script.indexOf('async function cloudCreateHousehold(',loadStart);
const loadSource=script.slice(loadStart,loadEnd);
assert.ok(loadSource.includes('cloud.loading=true'));
assert.ok(loadSource.includes("cloudRequest('/auth/v1/user')"));
assert.ok(loadSource.indexOf('cloud.user=me.id')<loadSource.indexOf("cloudRequest('/rest/v1/household_members"));
assert.ok(loadSource.includes('finally{cloud.loading=false}'));
assert.ok(script.includes("finally{if(ownsLoad)cloud.loading=false}"));
assert.ok(script.includes("credentials:'omit',referrerPolicy:'no-referrer'"));
console.log('PASS: referrer policy and legacy read guards');

const isolationStart=script.indexOf('function cloudEnterData('),isolationEnd=script.indexOf('function cloudMessage(',isolationStart);
assert.ok(isolationStart>=0&&isolationEnd>isolationStart);
const isolation=vm.createContext({structuredClone,validKitchenData:x=>Array.isArray(x?.pantry),seed:{pantry:[],shopping:[],catalog:[],servings:3},cloud:{guest:null},db:{pantry:[{name:'Guest'}]}});
vm.runInContext(script.slice(isolationStart,isolationEnd),isolation);
isolation.cloudEnterData({pantry:[{name:'Family'}]});
assert.equal(isolation.db.pantry[0].name,'Family');
isolation.cloudEnterData({pantry:[{name:'Updated family'}]});
assert.equal(isolation.cloud.guest.pantry[0].name,'Guest');
isolation.cloudLeaveData();
assert.equal(isolation.db.pantry[0].name,'Guest');
assert.equal(isolation.cloud.guest,null);
assert.throws(()=>isolation.cloudEnterData({invalid:true}));
console.log('PASS: legacy household isolation and guest restoration');

const pendingStart=script.indexOf('function cloudPendingKey('),pendingEnd=script.indexOf('function scheduleCloudSave(',pendingStart);
const storage=new Map();const pending=vm.createContext({cloud:{url:'https://a.supabase.co',household:'one',user:'alice',version:3},db:{pantry:[{name:'Pending'}]},validKitchenData:x=>Array.isArray(x?.pantry),sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)??null,removeItem:k=>storage.delete(k)}});
vm.runInContext(script.slice(pendingStart,pendingEnd),pending);
assert.equal(pending.cloudPendingWrite(),true);assert.equal(pending.cloudPendingRead().version,3);
pending.cloud.household='two';assert.equal(pending.cloudPendingRead(),null);
pending.cloud.household='one';pending.cloud.url='https://b.supabase.co';assert.equal(pending.cloudPendingRead(),null);
pending.cloud.url='https://a.supabase.co';assert.equal(pending.cloudPendingRead().data.pantry[0].name,'Pending');pending.cloudPendingClear();assert.equal(pending.cloudPendingRead(),null);
console.log('PASS: pending legacy data scoped to project and household');

pending.cloud.user='bob';assert.equal(pending.cloudPendingRead(),null);pending.cloud.user='';assert.equal(pending.cloudPendingWrite(),false);pending.cloud.user='alice';assert.equal(pending.cloudPendingWrite(),true);pending.cloud.user='bob';assert.equal(pending.cloudPendingRead(),null);pending.cloud.user='alice';assert.equal(pending.cloudPendingRead().version,3);pending.cloudPendingClear();console.log('PASS: pending data scoped to authenticated user');
