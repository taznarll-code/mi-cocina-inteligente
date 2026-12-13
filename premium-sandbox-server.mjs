// Server-only adapter for sandbox. Inject a trusted PostgreSQL pool and a Stripe test client.
import {processTestWebhook} from './premium-webhook-test.mjs';
import {reconcileTestRefund} from './premium-refund-reconciliation.mjs';
import {reconcileTestDispute} from './premium-dispute-reconciliation.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createSandboxPayments({db,stripe,webhookSecret}){
 if(typeof db?.query!=='function'||typeof stripe?.checkout?.sessions?.retrieve!=='function'||typeof webhookSecret!=='string'||!webhookSecret.startsWith('whsec_'))throw Error('Missing server configuration');
 return {
 async webhook(raw,signature){
 return processTestWebhook({raw,signature,secret:webhookSecret,
 reconcileDispute:disputeId=>reconcileTestDispute({disputeId,retrieveDispute:id=>stripe.disputes.retrieve(id),retrieveCharge:id=>stripe.charges.retrieve(id),recordDispute:async(payment,dispute,state)=>{await db.query('select kitchen_premium_private.record_test_dispute($1::text,$2::text,$3::text)',[payment,dispute,state]);}}),
 reconcileRefund:chargeId=>reconcileTestRefund({chargeId,retrieveCharge:id=>stripe.charges.retrieve(id),listRefunds:(id,cursor)=>stripe.refunds.list({charge:id,starting_after:cursor}),recordRefund:async(payment,total)=>{await db.query('select kitchen_premium_private.record_test_refund($1::text,$2::integer)',[payment,total]);}}),
 retrieveSession:id=>stripe.checkout.sessions.retrieve(id),
 findOrder:async id=>{
 if(typeof id!=='string'||!uuid.test(id))return null;
 const r=await db.query("select id,user_id,environment,amount_minor,currency from kitchen_premium_private.orders where id=$1::uuid and environment='test' and user_id is not null",[id]);
 return r.rows[0]??null;
 },
 recordEvent:async event=>{
 if(event.environment!=='test')throw Error('Live payment forbidden');
 await db.query('select kitchen_premium_private.record_test_payment($1::text,$2::uuid,$3::text)',[event.event_id,event.order_id,event.payment_id]);
 }});
 }
 };
}
