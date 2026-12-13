// Edge bootstrap: refuse privileged connection identities, live Stripe keys and incomplete config.
// No secrets are logged. Dependencies are injected to allow offline tests.
import {createEdgeSandboxRuntime} from './premium-edge-runtime.mjs';
import {connectTestStripe} from './premium-sandbox-stripe.mjs';
import {fetchVerifiedUser} from './premium-sandbox-auth.mjs';
import {connectSandboxDatabase} from './premium-sandbox-postgres.mjs';
export async function initializeEdgeSandbox({env,Pool,fetchImpl=fetch,service='combined'}={}){
 if(!['combined','checkout','webhook'].includes(service))throw Error('Invalid Edge service');
 if(env?.PREMIUM_SANDBOX_ENABLED!=='true')return {handler:createEdgeSandboxRuntime(),close:async()=>{}};
 const {PREMIUM_DATABASE_URL:connection,STRIPE_TEST_SECRET_KEY:key,STRIPE_TEST_WEBHOOK_SECRET:secret,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:publishable}=env;
 const dbUrl=new URL(connection);
 if(dbUrl.username!=='kitchen_premium_sandbox'||!dbUrl.password||dbUrl.hostname!=='db.evxuploifsajbobvqfry.supabase.co'||dbUrl.pathname!=='/postgres'||(dbUrl.port&&dbUrl.port!=='5432'))throw Error('Restricted database connection required');
 if((service!=='webhook'&&(url!=='https://evxuploifsajbobvqfry.supabase.co'||!publishable?.startsWith('sb_publishable_')))||(service!=='checkout'&&!/^whsec_[A-Za-z0-9]+$/.test(secret||'')))throw Error('Invalid sandbox configuration');
 const stripe=connectTestStripe(key,fetchImpl);
 const db=await connectSandboxDatabase(connection,Pool);
 try{
 const result=await db.query("select current_user as role, rolbypassrls, rolsuper, rolcreaterole, rolcreatedb from pg_roles where rolname=current_user");
 const r=result.rows[0];
 if(r?.role!=='kitchen_premium_sandbox'||r.rolbypassrls!==false||r.rolsuper!==false||r.rolcreaterole!==false||r.rolcreatedb!==false)throw Error('Unsafe database identity');
 const handler=createEdgeSandboxRuntime({enabled:true,service,db,stripe,webhookSecret:secret,verifyAccount:token=>fetchVerifiedUser({url,key:publishable,token},fetchImpl)});
 return {handler,close:()=>db.end()};
 }catch(e){await db.end();throw Error('Sandbox initialization rejected');}
}
