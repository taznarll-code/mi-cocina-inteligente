// Server-only adapter; never expose the signing secret to the client.
export function createStripeSignatureVerifier(stripe, signingSecret) {
 if(typeof stripe?.webhooks?.constructEventAsync!=='function'||typeof signingSecret!=='string'||!/^whsec_[A-Za-z0-9_]+$/.test(signingSecret))throw Error('Missing Stripe signing configuration');
 return async (raw,signature,tolerance=300)=>{
  if(!(raw instanceof Uint8Array)||!raw.length||typeof signature!=='string'||tolerance!==300)throw Error('Invalid signature input');
  const event=await stripe.webhooks.constructEventAsync(raw,signature,signingSecret,tolerance);
  if(event?.livemode!==false)throw Error('Only sandbox events permitted');
  return event;
 };
}
