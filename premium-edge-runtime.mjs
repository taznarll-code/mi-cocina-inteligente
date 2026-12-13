// Shared sandbox composition. All dependencies injected; no network on import.
import {createEdgeSandboxHandler} from './premium-edge-http.mjs';
import {createTestCheckout} from './premium-test-checkout.mjs';
import {createSandboxPayments} from './premium-sandbox-server.mjs';
import {Buffer} from 'node:buffer';
export function createEdgeSandboxRuntime({enabled=false,db,stripe,webhookSecret,verifyAccount}={}){
 if(enabled!==true)return createEdgeSandboxHandler({enabled:false});
 const checkout=createTestCheckout({db,stripe,verifyAccount});
 const payments=createSandboxPayments({db,stripe,webhookSecret});
 return createEdgeSandboxHandler({enabled:true,checkout,webhook:(raw,signature)=>payments.webhook(Buffer.from(raw),signature)});
}
