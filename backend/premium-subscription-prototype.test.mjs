import assert from 'node:assert/strict';
import {evaluateSubscription} from './premium-subscription-prototype.mjs';
const base={"environment":"test","verified":true,"revoked":false,"status":"active","paidFrom":"2026-12-01T00:00:00Z","paidUntil":"2027-01-01T00:00:00Z"};
const now="2026-12-14T12:00:00Z";
const cases=[["active",{},true],["cancel scheduled",{"status":"canceled_at_period_end"},true],["past due paid period",{"status":"past_due"},true],["expired",{"paidUntil":"2026-12-14T12:00:00Z"},false],["future",{"paidFrom":"2026-12-15T00:00:00Z"},false],["revoked",{"revoked":true},false],["unverified",{"verified":false},false],["live",{"environment":"live"},false],["incomplete",{"status":"incomplete"},false],["unpaid",{"status":"unpaid"},false],["invalid end",{"paidUntil":"bad"},false],["reversed",{"paidUntil":"2026-11-01T00:00:00Z"},false],["unknown",{"status":"unknown"},false],["missing",{"paidUntil":null},false],["canceled",{"status":"canceled"},false]];
for(const [name,patch,want] of cases) assert.equal(evaluateSubscription({...base,...patch},now),want,name);
console.log(`${cases.length} sandbox tests passed`);
