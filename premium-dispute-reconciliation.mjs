// Reconcile canonical Stripe sandbox disputes; never move funds or grant live entitlements.
export async function reconcileTestDispute({disputeId,retrieveDispute,retrieveCharge,recordDispute}){
 if(typeof disputeId!=='string'||!/^dp_[A-Za-z0-9]+$/.test(disputeId))return {status:400};
 try{
 const d=await retrieveDispute(disputeId);
 if(d?.id!==disputeId||d.livemode!==false||d.currency!=='eur'||!Number.isSafeInteger(d.amount)||d.amount<=0||d.amount>499||typeof d.charge!=='string'||!/^ch_[A-Za-z0-9]+$/.test(d.charge))return {status:400};
 const c=await retrieveCharge(d.charge);
 if(c?.id!==d.charge||c.livemode!==false||c.paid!==true||c.currency!=='eur'||c.amount!==499||typeof c.payment_intent!=='string'||!/^pi_[A-Za-z0-9]+$/.test(c.payment_intent)||d.payment_intent!==c.payment_intent)return {status:400};
 const states={warning_needs_response:'open',warning_under_review:'open',needs_response:'open',under_review:'open',won:'won',lost:'lost'};
 // Inquiry closure and other unrecognized states need manual review, not automatic restoration.
 if(!Object.hasOwn(states,d.status))return {status:503};
 await recordDispute(c.payment_intent,d.id,states[d.status]);return {status:200};
 }catch{return {status:503};}
}
