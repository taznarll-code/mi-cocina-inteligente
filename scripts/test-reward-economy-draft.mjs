import assert from 'node:assert/strict';
import {TIERS,quote,timedReward} from './reward-economy-draft.mjs';
assert.equal(quote(7,0).tier,0);
assert.equal(quote(99,10).tier,1);
assert.equal(quote(100,0).tier,1);
assert.equal(quote(7,0,4).tier,4);
for(let i=0;i<TIERS.length;i++){
 const t=TIERS[i],p=quote(t.registered,0);
 assert.equal(p.tier,i);
 assert.ok(p.thirdReferralBonusHours>=0);
 assert.equal(p.perReferralHours*3+p.thirdReferralBonusHours,p.threeReferralHours);
 if(i>0){
 const prev=quote(TIERS[i-1].registered,0), a=timedReward(100,24,prev),b=timedReward(100,24,p);
 assert.ok(p.perReferralHours<prev.perReferralHours&&p.threeReferralHours<prev.threeReferralHours&&p.welcomeHours<prev.welcomeHours);
 assert.ok(b.points>a.points&&b.hours<a.hours);
 }
}
for(const bad of [[-1,0],[1,2],[5,1.5],[1,0,7]])assert.throws(()=>quote(...bad));
assert.throws(()=>timedReward(-1,24,quote(7,0)));
console.log('Draft reward economy: all checks passed');
