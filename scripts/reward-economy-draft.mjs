// Draft policy, not production entitlements. Times are integer hours.
export const TIERS = Object.freeze([
  [0,0,168,720,168,1,1],
  [100,10,120,504,120,1.25,0.75],
  [500,50,96,336,72,1.5,0.6],
  [1000,100,72,240,48,2,0.5],
  [5000,500,48,168,24,2.5,0.33],
  [10000,1000,24,96,12,3,0.25],
  [50000,5000,12,48,6,4,0.125]
].map(([registered,online,perReferralHours,threeReferralHours,welcomeHours,pointMultiplier,timeMultiplier])=>Object.freeze({registered,online,perReferralHours,threeReferralHours,welcomeHours,pointMultiplier,timeMultiplier})));
export function quote(registered,online,previousTier=0){
  if(![registered,online,previousTier].every(Number.isSafeInteger)||registered<0||online<0||online>registered||previousTier<0||previousTier>=TIERS.length)throw Error('Invalid verified metrics');
  let tier=previousTier;
  TIERS.forEach((v,i)=>{if(registered>=v.registered||online>=v.online)tier=Math.max(tier,i)});
  const t=TIERS[tier];
  return {tier,...t,thirdReferralBonusHours:t.threeReferralHours-3*t.perReferralHours};
}
export function timedReward(basePoints,baseHours,policy){
  if(!Number.isSafeInteger(basePoints)||basePoints<=0||!Number.isSafeInteger(baseHours)||baseHours<=0||!Number.isSafeInteger(policy?.tier)||policy.tier<0||policy.tier>=TIERS.length)throw Error('Invalid reward');
  const t=TIERS[policy.tier];
  return {points:Math.ceil(basePoints*t.pointMultiplier),hours:Math.max(1,Math.floor(baseHours*t.timeMultiplier))};
}
