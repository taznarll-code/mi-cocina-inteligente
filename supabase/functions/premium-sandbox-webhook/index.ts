// Stripe test webhook entrypoint. Hard-disabled until the signed handler is deployed and configured.
// No JWT is required by Stripe; no requests are processed by this placeholder.
Deno.serve((_request: Request)=>new Response(JSON.stringify({service:"premium-sandbox-webhook",enabled:false,error:"Sandbox disabled"}),{status:503,headers:{"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"}}));
