import assert from 'node:assert/strict';
import {createStripeSnapshotReader} from './premium-subscription-stripe-read.mjs';
const event={id:'evt_abc',livemode:false,type:'invoice.paid',data:{object:{id:'in_abc'}}};
const invoice={id:'in_abc',livemode:false,parent:{type:'subscription_details',subscription_details:{subscription:'sub_abc'}},customer:'cus_abc',status:'paid',currency:'eur',amount_paid:499,amount_remaining:0,lines:{has_more:false,data:[{livemode:false,parent:{type:'subscription_item_details',subscription_item_details:{subscription:'sub_abc',subscription_item:'si_abc',proration:false}},pricing:{price_details:{price:'price_abc'}},quantity:1,currency:'eur',amount:499,period:{start:1796083200,end:1798761600}}]}};
const sub={id:'sub_abc',livemode:false,customer:'cus_abc',status:'active',cancel_at_period_end:false,items:{has_more:false,data:[{id:'si_abc',quantity:1,price:{id:'price_abc',livemode:false,currency:'eur',unit_amount:499,recurring:{interval:'month',interval_count:1}}}]}};
const make=(i=invoice,s=sub)=>createStripeSnapshotReader({invoices:{retrieve:async id=>{assert.equal(id,'in_abc');return i}},subscriptions:{retrieve:async id=>{assert.equal(id,'sub_abc');return s}}});
const result=await make()(event);
assert.equal(result.invoicePaid,true);assert.equal(result.amountPaid,499);assert.equal(result.priceId,'price_abc');assert.equal(result.paidFrom,new Date(1796083200*1000).toISOString());
const cases=[
 ['live invoice',i=>i.livemode=true],['wrong invoice',i=>i.id='in_other'],['wrong customer',i=>i.customer='cus_other'],['unpaid',i=>i.status='open'],['outstanding',i=>i.amount_remaining=1],['wrong currency',i=>i.currency='usd'],['zero amount',i=>i.amount_paid=0],['paginated lines',i=>i.lines.has_more=true],['proration',i=>i.lines.data[0].parent.subscription_item_details.proration=true],['wrong line subscription',i=>i.lines.data[0].parent.subscription_item_details.subscription='sub_other'],['wrong item',i=>i.lines.data[0].parent.subscription_item_details.subscription_item='si_other'],['wrong price',i=>i.lines.data[0].pricing.price_details.price='price_other'],['wrong line amount',i=>i.lines.data[0].amount=1],['invalid dates',i=>i.lines.data[0].period.end=0],['live subscription',(i,s)=>s.livemode=true],['wrong subscription',(i,s)=>s.id='sub_other'],['paginated items',(i,s)=>s.items.has_more=true],['yearly',(i,s)=>s.items.data[0].price.recurring.interval='year'],['wrong quantity',(i,s)=>s.items.data[0].quantity=2],['live price',(i,s)=>s.items.data[0].price.livemode=true]
];
for(const [name,mutate] of cases){const i=structuredClone(invoice),s=structuredClone(sub);mutate(i,s);await assert.rejects(make(i,s)(event),undefined,name);}
await assert.rejects(make()({...event,livemode:true}));
assert.equal((await make(invoice,{...sub,status:'canceled'})(event)).terminal,true);
const cancellation=await make(invoice,{...sub,cancel_at_period_end:true})({id:'evt_cancel',livemode:false,type:'customer.subscription.updated',data:{object:{id:'sub_abc'}}});assert.equal(cancellation.cancelAtPeriodEnd,true);
const failure=await make({...invoice,status:'open'},{...sub,status:'past_due'})({...event,type:'invoice.payment_failed'});assert.equal(failure.status,'past_due');assert.equal(failure.invoicePaid,undefined);
console.log('25 read-only Stripe snapshot scenarios passed using mocked API responses');
