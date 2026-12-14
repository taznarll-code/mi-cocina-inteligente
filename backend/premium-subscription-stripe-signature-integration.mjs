// Experimental server composition. No listening endpoint, API calls or production grants.
import {createStripeSignatureVerifier} from './premium-subscription-stripe-signature.mjs';
import {createSubscriptionReceiver} from './premium-subscription-webhook.mjs';
export function createSignedSubscriptionReceiver({stripe,signingSecret,retrieveSnapshot,findBinding,reconcile}){
 return createSubscriptionReceiver({verifySignature:createStripeSignatureVerifier(stripe,signingSecret),retrieveSnapshot,findBinding,reconcile});
}
