// Fetch-compatible sandbox HTTP adapter; no Node HTTP listener, no live payments.
export function createEdgeSandboxHandler({enabled=false,checkout,webhook,service='combined'}){
 if(!['combined','checkout','webhook'].includes(service))throw Error('Invalid Edge service');
 const origin='https://taznarll-code.github.io';
 return async request=>{
 const cors=request.headers.get('origin')===origin;
 const headers={'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff',...(cors?{'access-control-allow-origin':origin,'vary':'Origin'}:{})};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(enabled!==true)return reply(503,{error:'Sandbox disabled'});
 const path=new URL(request.url).pathname;
 const isCheckout=service!=='webhook'&&['/premium-sandbox/checkout','/functions/v1/premium-sandbox/checkout'].includes(path);
 const isWebhook=service!=='checkout'&&(service==='webhook'?['/premium-sandbox-webhook','/functions/v1/premium-sandbox-webhook'].includes(path):['/premium-sandbox/webhook','/functions/v1/premium-sandbox/webhook'].includes(path));
 if(!isCheckout&&!isWebhook)return reply(404,{error:'Not found'});
 if(isCheckout&&!cors)return reply(403,{error:'Origin forbidden'});
 if(isCheckout&&request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'access-control-allow-methods':'POST','access-control-allow-headers':'authorization,content-type,apikey'}});
 if(isWebhook&&!request.headers.get('stripe-signature'))return reply(400,{error:'Signature required'});
 if(request.method!=='POST')return reply(405,{error:'Method forbidden'});
 const auth=request.headers.get('authorization');
 if(isCheckout&&!/^Bearer [^\s]+$/.test(auth||''))return reply(401,{error:'Authentication required'});
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return reply(415,{error:'JSON required'});
 try{
 const reader=request.body?.getReader();let size=0;const chunks=[];
 if(reader)try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>262144){await reader.cancel();return reply(413,{error:'Request too large'});}chunks.push(value);}}finally{reader.releaseLock();}
 const raw=new Uint8Array(size);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.byteLength;}
 if(isWebhook){const result=await webhook(raw,request.headers.get('stripe-signature'));return reply(result.status,{received:result.status===200});}
 let body;try{body=JSON.parse(new TextDecoder().decode(raw));}catch{return reply(400,{error:'Invalid JSON'});}
 if(typeof body?.requestId!=='string'||Object.keys(body).length!==1)return reply(400,{error:'Invalid request'});
 return reply(200,await checkout({token:auth.slice(7),requestId:body.requestId}));
 }catch{return reply(503,{error:'Sandbox request rejected'});}
 };
}
