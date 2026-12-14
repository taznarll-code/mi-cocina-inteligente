import assert from 'node:assert/strict';
import Stripe from 'stripe';
import {createSignedSubscriptionReceiver} from './premium-subscription-stripe-signature-integration.mjs';
const stripe=new Stripe('sk_test_synthetic_local_only'),signingSecret='whsec_synthetic_local_only';
const binding={subscriptionId:'sub_test1',customerId:'cus_abc',expectedAmount:499,priceId:'price_test'};
let reads=0,writes=0;
const seen=new Set();
const receiver=createSignedSubscriptionReceiver({stripe,signingSecret,findBinding:async()=>binding,
 retrieveSnapshot:async e=>{reads++;return {environment:'test',subscriptionId:binding.subscriptionId,customerId:binding.customerId,eventId:e.id,eventType:e.type,invoicePaid:true,currency:'eur',amountPaid:499,priceId:binding.priceId,paidFrom:'2026-12-01T00:00:00Z',paidUntil:'2027-01-01T00:00:00Z'}},
 reconcile:async e=>{if(seen.has(e.id))return 'duplicate';seen.add(e.id);writes++;return 'applied'}});
const payload=JSON.stringify({id:'evt_integration1',object:'event',livemode:false,type:'invoice.paid'});
const raw=new TextEncoder().encode(payload);
const sign=(p=payload,timestamp=Math.floor(Date.now()/1000))=>stripe.webhooks.generateTestHeaderString({payload:p,secret:signingSecret,timestamp});
assert.equal((await receiver(raw,sign())).status,200);
assert.equal((await receiver(raw,sign())).status,200);
assert.equal(writes,1);
assert.equal((await receiver(raw,sign(payload+' '))).status,400);
assert.equal((await receiver(raw,sign(payload,Math.floor(Date.now()/1000)-301))).status,400);
const live=JSON.stringify({id:'evt_live',livemode:true,type:'invoice.paid'});
assert.equal((await receiver(new TextEncoder().encode(live),sign(live))).status,400);
assert.equal(reads,2);assert.equal(writes,1);
console.log('5 integrated receiver scenarios passed with official SDK and mocked storage');
