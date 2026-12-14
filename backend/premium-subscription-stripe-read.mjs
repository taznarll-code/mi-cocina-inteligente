// Read-only sandbox prototype. Inject a server-side Stripe client configured with a test key.
// No writes, no commercial grants. Only one fixed monthly EUR item is supported.
export function createStripeSnapshotReader(stripe){
 if(typeof stripe?.invoices?.retrieve!=='function'||typeof stripe?.subscriptions?.retrieve!=='function')throw Error('Missing Stripe reader');
 const id=(x,p)=>typeof x==='string'&&new RegExp('^'+p+'_[A-Za-z0-9_]{1,120}$').test(x);
 const require=(v)=>{if(!v)throw Error('Unverified Stripe data')};
 const iso=t=>{require(Number.isSafeInteger(t)&&t>0&&t<253402300800);return new Date(t*1000).toISOString()};
 return async event=>{
  require(event?.livemode===false&&id(event.id,'evt'));
  const object=event.data?.object;
  const invoiceEvent=['invoice.paid','invoice.payment_failed'].includes(event.type);
  require(invoiceEvent||['customer.subscription.updated','customer.subscription.deleted'].includes(event.type));
  let invoice=null,subId;
  if(invoiceEvent){
   require(id(object?.id,'in'));
   invoice=await stripe.invoices.retrieve(object.id);
   require(invoice?.id===object.id&&invoice.livemode===false&&invoice.parent?.type==='subscription_details');
   subId=invoice.parent.subscription_details?.subscription;
  }else subId=object?.id;
  require(id(subId,'sub'));
  const sub=await stripe.subscriptions.retrieve(subId);
  require(sub?.id===subId&&sub.livemode===false&&id(sub.customer,'cus'));
  const result={environment:'test',subscriptionId:sub.id,customerId:sub.customer,eventId:event.id,eventType:event.type,status:sub.status,terminal:['canceled','incomplete_expired'].includes(sub.status),cancelAtPeriodEnd:sub.cancel_at_period_end===true};
  if(invoice)require(invoice.customer===sub.customer);
  if(result.terminal||event.type!=='invoice.paid')return result;
  require(sub.items?.has_more===false&&sub.items.data?.length===1);
  const item=sub.items.data[0], price=item?.price;
  require(id(item.id,'si')&&id(price?.id,'price')&&price.livemode===false&&price.currency==='eur'&&price.recurring?.interval==='month'&&price.recurring.interval_count===1&&item.quantity===1);
  require(invoice.status==='paid'&&invoice.currency==='eur'&&Number.isSafeInteger(invoice.amount_paid)&&invoice.amount_paid>0&&invoice.amount_remaining===0);
  require(invoice.lines?.has_more===false&&invoice.lines.data?.length===1);
  const line=invoice.lines.data[0],parent=line.parent?.subscription_item_details;
  require(line.livemode===false&&line.parent?.type==='subscription_item_details'&&parent?.subscription===subId&&parent.subscription_item===item.id&&parent.proration===false&&line.pricing?.price_details?.price===price.id&&line.quantity===1&&line.currency==='eur'&&line.amount===invoice.amount_paid&&price.unit_amount===invoice.amount_paid);
  require(line.period?.start<line.period?.end);
  return {...result,invoicePaid:true,currency:invoice.currency,amountPaid:invoice.amount_paid,priceId:price.id,paidFrom:iso(line.period.start),paidUntil:iso(line.period.end)};
 };
}
