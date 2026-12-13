import {createAdPolicy} from './ad-policy.mjs';
// Release gate remains closed: no SDK or advertising provider.
const policy=createAdPolicy();
window.kitchenAdOpportunity=placement=>{try{const context=window.kitchenAdContext?.()||{};void policy.request(placement,{...context,enabled:false,online:navigator.onLine}).catch(()=>{});}catch{}};
