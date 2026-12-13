// Explicit server startup; importing this module does not open sockets.
import {createServer} from 'node:http';
import {readSandboxConfig} from './premium-sandbox-config.mjs';
import {createSandboxHttpHandler} from './premium-sandbox-http.mjs';
export async function startSandbox({env=process.env,connectDatabase,connectStripe,fetchUser,serverFactory=createServer}={}){
 const c=readSandboxConfig(env);
 if(!c.enabled)return {enabled:false};
 if(typeof connectDatabase!=='function'||typeof connectStripe!=='function'||typeof fetchUser!=='function')throw Error('Server adapters required');
 const db=await connectDatabase(c.databaseUrl);
 let server;
 try{
 const stripe=await connectStripe(c.stripeKey);
 const handler=createSandboxHttpHandler({db,stripe,webhookSecret:c.webhookSecret,enabled:true,verifyAccount:async token=>fetchUser({url:c.supabaseUrl,key:c.authKey,token})});
 server=serverFactory(handler);
 server.requestTimeout=15000;
 server.headersTimeout=10000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(c.port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});});
 return {enabled:true,server,async close(){try{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}finally{await db.end?.();}}};
 }catch(e){if(server?.listening)server.close();await db.end?.();throw e;}
}
