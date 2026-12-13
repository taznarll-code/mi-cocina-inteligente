// Shared Deno entrypoint factory. No configuration secrets are embedded.
export function createPremiumEntry({service,readEnv,initialize,Pool,diagnostic}){
 if(!['checkout','webhook'].includes(service))throw Error('Invalid service');
 let runtime;
 const unavailable=()=>new Response(JSON.stringify({enabled:false,error:'Sandbox unavailable'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
 return async request=>{
 if(service==='checkout'&&request.method==='GET'&&['/premium-sandbox/health','/functions/v1/premium-sandbox/health'].includes(new URL(request.url).pathname)&&diagnostic)return diagnostic(request);
 if(readEnv('PREMIUM_SANDBOX_ENABLED')!=='true')return unavailable();
 if(!runtime){
 const env=Object.fromEntries(['PREMIUM_SANDBOX_ENABLED','PREMIUM_DATABASE_URL','STRIPE_TEST_SECRET_KEY','STRIPE_TEST_WEBHOOK_SECRET','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY'].map(k=>[k,readEnv(k)]));
 runtime=Promise.resolve().then(()=>initialize({env,Pool,service})).catch(()=>{runtime=undefined;return null;});
 }
 const active=await runtime;
 return active?active.handler(request):unavailable();
 };
}
