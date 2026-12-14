import assert from 'node:assert/strict';
import {applySandboxEvent} from './premium-subscription-events.mjs';
const base={"subscriptionId":"sub_test_1","environment":"test","verified":true,"revoked":false,"status":"active","paidFrom":"2026-12-01T00:00:00Z","paidUntil":"2027-01-01T00:00:00Z","revision":1,"seen":["evt_first"]};
const event={"id":"evt_renew","subscriptionId":"sub_test_1","environment":"test","verified":true,"revision":2,"type":"paid","paidFrom":"2027-01-01T00:00:00Z","paidUntil":"2027-02-01T00:00:00Z"};
const cases=[["renewal",{},true,"applied"],["duplicate",{"id":"evt_first"},false,"duplicate"],["stale",{"revision":1},false,"stale"],["foreign subscription",{"subscriptionId":"other"},false,"identity"],["live",{"environment":"live"},false,"unverified"],["unverified",{"verified":false},false,"unverified"],["invalid dates",{"paidUntil":"bad"},false,"invalid_period"],["shortened period",{"paidUntil":"2026-12-20T00:00:00Z"},false,"invalid_period"],["unknown",{"type":"other"},false,"unknown"],["failed payment",{"type":"payment_failed"},true,"applied"],["cancel",{"type":"cancel_scheduled"},true,"applied"],["revoke",{"type":"revoked"},true,"applied"]];
for(const [name,patch,applied,reason] of cases){const r=applySandboxEvent(base,{...event,...patch});assert.equal(r.applied,applied,name);assert.equal(r.reason,reason,name);if(!applied)assert.equal(r.state,base);}
const renewed=applySandboxEvent(base,event).state;assert.equal(renewed.paidUntil,event.paidUntil);
assert.equal(applySandboxEvent(base,{...event,type:'payment_failed'}).state.paidUntil,base.paidUntil);
assert.equal(applySandboxEvent(base,{...event,type:'cancel_scheduled'}).state.paidUntil,base.paidUntil);
const revoked=applySandboxEvent(base,{...event,type:'revoked'}).state;assert.equal(applySandboxEvent(revoked,{...event,id:'evt_later',revision:3}).applied,false);
assert.equal(applySandboxEvent(renewed,event).reason,'duplicate');
console.log('17 sandbox cases passed');
