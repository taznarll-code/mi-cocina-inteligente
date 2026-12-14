// Pure sandbox adapter, NOT a webhook. Caller must verify signature, retrieve authoritative Stripe objects, correlate invoice/line/customer/subscription with stored binding, and serialize reconciliation. Never use raw browser or webhook data as snapshot. No commercial access.
export function normalizeVerifiedSnapshot(event,snapshot,binding){
 const reject=reason=>({ok:false,reason});
 if(!event||event.livemode!==false||!/^evt_[A-Za-z0-9]{1,120}$/.test(event.id||""))return reject("event");
 if(!["invoice.paid","invoice.payment_failed","customer.subscription.updated","customer.subscription.deleted"].includes(event.type))return reject("type");
 if(!binding||!snapshot||snapshot.environment!=="test"||snapshot.subscriptionId!==binding.subscriptionId||snapshot.customerId!==binding.customerId||!/^sub_[A-Za-z0-9_]{1,120}$/.test(binding.subscriptionId||"")||!/^cus_[A-Za-z0-9]{1,120}$/.test(binding.customerId||""))return reject("binding");
 if(snapshot.eventId!==event.id||snapshot.eventType!==event.type)return reject("snapshot");
 if(snapshot.terminal===true)return {ok:true,event:{id:event.id,subscriptionId:binding.subscriptionId,type:"revoked"}};
 if(event.type==="customer.subscription.deleted")return reject("terminal_mismatch");
 if(event.type==="invoice.paid"){
  if(snapshot.invoicePaid!==true||snapshot.currency!=="eur"||snapshot.amountPaid!==binding.expectedAmount||!Number.isSafeInteger(binding.expectedAmount)||binding.expectedAmount<=0||snapshot.priceId!==binding.priceId||!binding.priceId)return reject("payment");
  const a=Date.parse(snapshot.paidFrom),b=Date.parse(snapshot.paidUntil);
  if(!Number.isFinite(a)||!Number.isFinite(b)||a>=b)return reject("period");
  return {ok:true,event:{id:event.id,subscriptionId:binding.subscriptionId,type:"paid",paidFrom:new Date(a).toISOString(),paidUntil:new Date(b).toISOString()}};
 }
 if(snapshot.cancelAtPeriodEnd===true)return {ok:true,event:{id:event.id,subscriptionId:binding.subscriptionId,type:"cancel_scheduled"}};
 if(snapshot.status==="past_due"&&event.type==="invoice.payment_failed")return {ok:true,event:{id:event.id,subscriptionId:binding.subscriptionId,type:"payment_failed"}};
 return reject("no_transition");
}
