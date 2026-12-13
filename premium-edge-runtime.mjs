// Shared sandbox composition. All dependencies injected; no network on import.
import {createEdgeSandboxHandler} from './premium-edge-http.mjs';
import {createTestCheckout} from './premium-test-checkout.mjs';
import {createSandboxPayments} from './premium-sandbox-server.mjs';
import {Buffer} from 'node:buffer';
export function createEdgeSandboxRuntime({enabled=false,db,stripe,webhookSecret,verifyAccount,service='combined'}={}){
 if(enabled!==true)return createEdgeSandboxHandler({enabled:false});
 if(!['combined','checkout','webhook'].includes(service))throw Error('Invalid Edge service');
 const checkout=service==='webhook'?undefined:createTestCheckout({db,stripe,verifyAccount});
 const payments=service==='checkout'?undefined:createSandboxPayments({db,stripe,webhookSecret});
 return createEdgeSandboxHandler({enabled:true,service,checkout,webhook:payments?(raw,signature)=>payments.webhook(Buffer.from(raw),signature):undefined});
}
