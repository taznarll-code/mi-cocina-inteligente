// Server-only configuration guard. Never logs or returns configuration in HTTP responses.
export function readSandboxConfig(env){
 if(env?.PREMIUM_SANDBOX_ENABLED!=='true')return {enabled:false};
 const stripeKey=env.STRIPE_TEST_SECRET_KEY,webhookSecret=env.STRIPE_TEST_WEBHOOK_SECRET;
 if(typeof stripeKey!=='string'||!/^sk_test_[A-Za-z0-9]+$/.test(stripeKey))throw Error('Sandbox Stripe key required');
 if(typeof webhookSecret!=='string'||!/^whsec_[A-Za-z0-9]+$/.test(webhookSecret))throw Error('Sandbox webhook secret required');
 const databaseUrl=env.PREMIUM_DATABASE_URL;
 let db;try{db=new URL(databaseUrl)}catch{throw Error('Database configuration required')}
 if(!['postgres:','postgresql:'].includes(db.protocol)||!db.hostname||!db.username||!db.password||db.searchParams.get('sslmode')!=='verify-full')throw Error('Verified TLS database connection required');
 const supabaseUrl='https://evxuploifsajbobvqfry.supabase.co';
 const authKey=env.SUPABASE_PUBLISHABLE_KEY;
 if(typeof authKey!=='string'||!authKey.startsWith('sb_publishable_'))throw Error('Supabase publishable key required');
 const port=Number(env.PORT||8787);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port');
 return {enabled:true,stripeKey,webhookSecret,databaseUrl,supabaseUrl,authKey,port};
}
