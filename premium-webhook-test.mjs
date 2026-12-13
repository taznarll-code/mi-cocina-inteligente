// Server-only sandbox webhook core. Not an HTTP endpoint; never grants Premium.
import {createHmac,timingSafeEqual} from 'node:crypto';
import {validateCheckout} from './premium-checkout-validation.mjs';
export async function processTestWebhook({raw,signature,secret,now=Math.floor(Date.now()/1000),retrieveSession,findOrder,recordEvent,reconcileRefund,reconcileDispute}){
 if(!Buffer.isBuffer(raw)||raw.length>262144||typeof signature!=='string'||signature.length>4096||typeof secret!=='string'||!secret.startsWith('whsec_')||!Number.isSafeInteger(now))return {status:400};
 const parts=signature.split(',').map(s=>s.trim());
 const ts=parts.filter(s=>/^t=\d+$/.test(s));
 if(ts.length!==1)return {status:400};
 const t=Number(ts[0].slice(2));
 if(!Number.isSafeInteger(t)||Math.abs(now-t)>300)return {status:400};
 const expected=createHmac('sha256',secret).update(String(t)+'.').update(raw).digest();
 if(!parts.some(s=>/^v1=[a-fA-F0-9]{64}$/.test(s)&&timingSafeEqual(expected,Buffer.from(s.slice(3),'hex'))))return {status:400};
 let e;try{e=JSON.parse(raw.toString('utf8'))}catch{return {status:400}}
 if(e?.livemode!==false||typeof e.id!=='string'||!/^evt_[a-zA-Z0-9]+$/.test(e.id))return {status:400};
 if(['charge.refunded','refund.created','refund.updated','refund.failed'].includes(e.type)){
 const chargeId=e.type==='charge.refunded'?e.data?.object?.id:e.data?.object?.charge;
 if(typeof chargeId!=='string'||!/^ch_[A-Za-z0-9]+$/.test(chargeId))return {status:400};
 if(typeof reconcileRefund!=='function')return {status:503};
 try{return await reconcileRefund(chargeId)}catch{return {status:503}}
 }
 if(['charge.dispute.created','charge.dispute.updated','charge.dispute.closed','charge.dispute.funds_withdrawn','charge.dispute.funds_reinstated'].includes(e.type)){
 const disputeId=e.data?.object?.id;
 if(typeof disputeId!=='string'||!/^dp_[A-Za-z0-9]+$/.test(disputeId))return {status:400};
 if(typeof reconcileDispute!=='function')return {status:503};
 try{return await reconcileDispute(disputeId)}catch{return {status:503}}
 }
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(e.type))return {status:200,ignored:true};
 const id=e.data?.object?.id;
 if(typeof id!=='string'||!/^cs_test_[a-zA-Z0-9]+$/.test(id))return {status:400};
 try{
 const session=await retrieveSession(id);
 if(session?.id!==id)return {status:400};
 const order=await findOrder(session.client_reference_id);
 if(!validateCheckout(session,order))return {status:400};
 // Adapter MUST atomically deduplicate event and payment IDs in the sandbox ledger.
 // No entitlement operation is available to this module.
 await recordEvent({event_id:e.id,order_id:order.id,payment_id:session.payment_intent,environment:'test'});
 return {status:200};
 }catch{return {status:503}}
}
