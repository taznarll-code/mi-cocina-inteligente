// Sandbox HTTP handler. No listener or deployment is started by importing this file.
import {createTestCheckout} from './premium-test-checkout.mjs';
import {createSandboxPayments} from './premium-sandbox-server.mjs';
const origin='https://taznarll-code.github.io';
const limit=262144;
export function createSandboxHttpHandler({db,stripe,webhookSecret,verifyAccount,enabled=false}){
 const checkout=createTestCheckout({db,stripe,verifyAccount});
 const payments=createSandboxPayments({db,stripe,webhookSecret});
 return async(req,res)=>{
 const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(req.headers.origin===origin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})});res.end(JSON.stringify(body));};
 if(enabled!==true)return send(503,{error:'Sandbox disabled'});
 const path=req.url;
 if(path!=='/test/checkout'&&path!=='/test/webhook')return send(404,{error:'Not found'});
 if(path==='/test/checkout'&&req.headers.origin!==origin)return send(403,{error:'Origin forbidden'});
 if(req.method==='OPTIONS'&&path==='/test/checkout'){res.writeHead(204,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'authorization,content-type','Vary':'Origin'});return res.end();}
 if(req.method!=='POST')return send(405,{error:'Method forbidden'});
 const auth=req.headers.authorization;
 if(path==='/test/checkout'&&(typeof auth!=='string'||!/^Bearer [^\s]+$/.test(auth)))return send(401,{error:'Authentication required'});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'JSON required'});
 try{
 let size=0;const chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>limit)return send(413,{error:'Request too large'});chunks.push(Buffer.from(chunk));}
 const raw=Buffer.concat(chunks);
 if(path==='/test/webhook'){const result=await payments.webhook(raw,req.headers['stripe-signature']);return send(result.status,{received:result.status===200});}
 let body;try{body=JSON.parse(raw.toString('utf8'));}catch{return send(400,{error:'Invalid JSON'});}
 if(!body||typeof body.requestId!=='string')return send(400,{error:'Invalid request'});
 const result=await checkout({token:auth.slice(7),requestId:body.requestId});
 return send(200,result);
 }catch{return send(400,{error:'Sandbox request rejected'});}
 };
}
