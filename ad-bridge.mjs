import {createAdPolicy} from './ad-policy.mjs';
// Release gate: no SDK, provider, consent or reward service connected.
// Never delay native file chooser or camera permission with an awaited advert.
const policy=createAdPolicy();
window.kitchenAdOpportunity=placement=>{void policy.request(placement,{enabled:false,consent:false,online:navigator.onLine,rewardKnown:false,adFreeUntil:0}).catch(()=>{});};
