// Sandbox-only receiver. Inject the official Stripe SDK constructEventAsync method.
import {normalizeVerifiedSnapshot} from './premium-subscription-stripe-adapter.mjs';
export function createSubscriptionReceiver({verifySignature, retrieveSnapshot, findBinding, reconcile}){
 for(const fn of [verifySignature,retrieveSnapshot,findBinding,reconcile]) if(typeof fn!=='function') throw Error('Missing trusted dependency');
 return async function receive(raw,signature){
  if(!(raw instanceof Uint8Array)||raw.byteLength===0||raw.byteLength>262144||typeof signature!=='string'||signature.length>4096||!signature) return {status:400};
  let event;
  try {event=await verifySignature(raw,signature,300);} catch {return {status:400};}
  if(!event||event.livemode!==false||!/^evt_[A-Za-z0-9]{1,120}$/.test(event.id||'')) return {status:400};
  if(!['invoice.paid','invoice.payment_failed','customer.subscription.updated','customer.subscription.deleted'].includes(event.type))return {status:200,ignored:true};
  try {
   // Reconciliation implementation must retrieve current Stripe state while serializing by subscription.
   const snapshot=await retrieveSnapshot(event);
   const binding=await findBinding(snapshot?.subscriptionId);
   if(!binding)return {status:200,ignored:true};
   const normalized=normalizeVerifiedSnapshot(event,snapshot,binding);
   if(!normalized.ok)return {status:409,reason:normalized.reason};
   const result=await reconcile(normalized.event,snapshot,binding);
   if(['applied','duplicate','revoked'].includes(result))return {status:200};
   return {status:503};
  } catch {return {status:503};}
 };
}
