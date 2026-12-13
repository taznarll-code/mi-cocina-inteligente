// Reconcile only successful, canonical sandbox refunds. Never issue refunds.
export async function reconcileTestRefund({chargeId,listRefunds,retrieveCharge,recordRefund}){
 if(typeof chargeId!=='string'||!/^ch_[A-Za-z0-9]+$/.test(chargeId))return {status:400};
 try{
 const c=await retrieveCharge(chargeId);
 if(c?.id!==chargeId||c.livemode!==false||c.paid!==true||c.currency!=='eur'||c.amount!==499||typeof c.payment_intent!=='string'||!/^pi_[A-Za-z0-9]+$/.test(c.payment_intent))return {status:400};
 let total=0,cursor,seen=new Set();
 for(let page=0;page<20;page++){
 const r=await listRefunds(chargeId,cursor);
 if(!Array.isArray(r?.data)||typeof r.has_more!=='boolean')return {status:503};
 for(const f of r.data){
 if(f.livemode!==false||f.charge!==chargeId||f.currency!==c.currency||typeof f.id!=='string'||!/^re_[A-Za-z0-9]+$/.test(f.id)||seen.has(f.id)||!Number.isSafeInteger(f.amount)||f.amount<=0||!['succeeded','pending','failed','canceled','requires_action'].includes(f.status))return {status:400};
 seen.add(f.id);if(f.status==='succeeded')total+=f.amount;
 }
 if(total>c.amount)return {status:400};
 if(!r.has_more){await recordRefund(c.payment_intent,total);return {status:200};}
 if(!r.data.length)return {status:503};cursor=r.data.at(-1).id;
 }
 return {status:503};
 }catch{return {status:503};}
}
