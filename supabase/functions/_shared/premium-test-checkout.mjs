// Server-only sandbox checkout. No HTTP endpoint and no live Stripe keys.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const base='https://taznarll-code.github.io/mi-cocina-inteligente/';
export function createTestCheckout({db,stripe,verifyAccount}){
 if(typeof db?.query!=='function'||typeof stripe?.checkout?.sessions?.create!=='function'||typeof verifyAccount!=='function')throw Error('Missing server configuration');
 return async ({token,requestId}={})=>{
 if(typeof token!=='string'||!token||typeof requestId!=='string'||!uuid.test(requestId))throw Error('Invalid request');
 const user=await verifyAccount(token);
 if(typeof user?.id!=='string'||!uuid.test(user.id))throw Error('Unauthorized');
 const result=await db.query('select kitchen_premium_private.create_test_order($1::uuid,$2::uuid) as order_data',[user.id,requestId]);
 const o=result.rows[0]?.order_data;
 if(!o||!uuid.test(o.id)||o.user_id!==user.id||o.environment!=='test'||o.amount_minor!==499||o.currency!=='EUR')throw Error('Invalid server order');
 // The injected Stripe client MUST be configured exclusively with a sandbox key.
 const session=await stripe.checkout.sessions.create({mode:'payment',client_reference_id:o.id,metadata:{order_id:o.id,user_id:user.id},line_items:[{quantity:1,price_data:{currency:'eur',unit_amount:o.amount_minor,product_data:{name:'Mi Cocina Premium (prueba)'}}}],success_url:base+'?premium=test-return',cancel_url:base+'?premium=test-cancel'},{idempotencyKey:'premium-test-'+o.id});
 if(session?.livemode!==false||typeof session.id!=='string'||!/^cs_test_[a-zA-Z0-9]+$/.test(session.id)||typeof session.url!=='string')throw Error('Unexpected checkout session');
 const url=new URL(session.url);
 if(url.origin!=='https://checkout.stripe.com'||url.username||url.password)throw Error('Unexpected checkout URL');
 return {orderId:o.id,checkoutUrl:url.href,environment:'test'};
 };
}
