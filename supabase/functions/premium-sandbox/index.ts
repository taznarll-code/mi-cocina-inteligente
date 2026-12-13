// Diagnostic only. No payment processing or database mutations.
Deno.serve(async (req: Request) => {
 const reply=(status:number,data:Record<string,unknown>)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"}});
 const path=new URL(req.url).pathname;
 if(req.method!=="GET"||!["/premium-sandbox/health","/functions/v1/premium-sandbox/health"].includes(path))return reply(503,{service:"premium-sandbox",enabled:false,error:"Sandbox disabled"});
 const token=req.headers.get("authorization");
 if(!token||!/^Bearer [^\s]+$/.test(token))return reply(401,{error:"Authentication required"});
 const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");
 if(!base||!key)return reply(503,{enabled:false,database:"unavailable"});
 try{
 const auth=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:token},redirect:"error",signal:AbortSignal.timeout(5000)});
 if(!auth.ok)return reply(401,{error:"Authentication required"});
 const user=await auth.json();
 if(!user?.id||user.is_anonymous===true||!user.email_confirmed_at)return reply(403,{error:"Verified account required"});
 const rpc=await fetch(base+"/rest/v1/rpc/kitchen_premium_my_entitlement",{method:"POST",headers:{apikey:key,Authorization:token,"content-type":"application/json"},body:"{}",redirect:"error",signal:AbortSignal.timeout(5000)});
 if(!rpc.ok)return reply(503,{enabled:false,database:"unavailable"});
 const result=await rpc.json();
 if(typeof result?.premium!=="boolean")return reply(503,{enabled:false,database:"unavailable"});
 return reply(200,{service:"premium-sandbox",version:"14.27.0",enabled:false,database:"ok"});
 }catch{return reply(503,{enabled:false,database:"unavailable"});}
});
