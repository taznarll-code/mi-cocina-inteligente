// Pure sandbox prototype. Inputs must come from a trusted reconciler; revision is an internal monotonic sequence, NOT Stripe event time. No network or commercial grants.
export function applySandboxEvent(state,event){
 const fail=reason=>({state,applied:false,reason});
 if(!state||!Array.isArray(state.seen)||!event||event.environment!=="test"||event.verified!==true)return fail("unverified");
 if(typeof event.id!=="string"||!/^evt_[A-Za-z0-9]{1,120}$/.test(event.id)||event.subscriptionId!==state.subscriptionId)return fail("identity");
 if(state.seen.includes(event.id))return fail("duplicate");
 if(!Number.isSafeInteger(event.revision)||event.revision<=state.revision)return fail("stale");
 if(!["paid","payment_failed","cancel_scheduled","revoked"].includes(event.type))return fail("unknown");
 if(state.revoked)return fail("revoked");
 let next={...state};
 if(event.type==="paid"){
  const start=Date.parse(event.paidFrom),end=Date.parse(event.paidUntil);
  if(typeof event.paidFrom!=="string"||typeof event.paidUntil!=="string"||!Number.isFinite(start)||!Number.isFinite(end)||start>=end|| (state.paidUntil&&end<=Date.parse(state.paidUntil)))return fail("invalid_period");
  next={...next,paidFrom:event.paidFrom,paidUntil:event.paidUntil,status:"active",verified:true};
 }else if(event.type==="payment_failed"){next.status="past_due";}
 else if(event.type==="cancel_scheduled"){next.status="canceled_at_period_end";}
 else{next.status="canceled";next.revoked=true;}
 return {state:{...next,revision:event.revision,seen:[...state.seen,event.id]},applied:true,reason:"applied"};
}
