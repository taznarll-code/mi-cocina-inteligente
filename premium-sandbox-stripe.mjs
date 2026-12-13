// Server-only Stripe REST adapter, restricted to test keys and fixed API origin.
export function connectTestStripe(key,fetchImpl=fetch){
 if(typeof key!=='string'||!/^sk_test_[A-Za-z0-9]+$/.test(key))throw Error('Test key required');
 async function request(path,method,body,idempotencyKey,isList=false){
 const headers={Authorization:'Bearer '+key};
 if(body){headers['Content-Type']='application/x-www-form-urlencoded';headers['Idempotency-Key']=idempotencyKey;}
 const r=await fetchImpl('https://api.stripe.com/v1'+path,{method,headers,body,redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Stripe sandbox request failed');
 const data=await r.json();if(isList?(!Array.isArray(data?.data)||typeof data.has_more!=='boolean'||data.data.some(x=>x.livemode!==false)):data?.livemode!==false)throw Error('Unexpected Stripe environment');return data;
 }
 function encode(value,prefix,form){
 if(Array.isArray(value)){value.forEach((v,i)=>encode(v,prefix+'['+i+']',form));}
 else if(value&&typeof value==='object'){for(const [k,v] of Object.entries(value))encode(v,prefix?prefix+'['+k+']':k,form);}
 else if(typeof value==='string'||typeof value==='number'||typeof value==='boolean')form.append(prefix,String(value));
 else throw Error('Invalid checkout value');
 }
 return {disputes:{retrieve(id){if(typeof id!=='string'||!/^dp_[A-Za-z0-9]+$/.test(id))throw Error('Invalid dispute');return request('/disputes/'+id,'GET');}},charges:{retrieve(id){if(typeof id!=='string'||!/^ch_[A-Za-z0-9]+$/.test(id))throw Error('Invalid charge');return request('/charges/'+id,'GET');}},refunds:{list({charge,starting_after}){if(typeof charge!=='string'||!/^ch_[A-Za-z0-9]+$/.test(charge)|| (starting_after!==undefined&&(typeof starting_after!=='string'||!/^re_[A-Za-z0-9]+$/.test(starting_after))))throw Error('Invalid refund query');const q=new URLSearchParams({charge,limit:'100'});if(starting_after)q.set('starting_after',starting_after);return request('/refunds?'+q,'GET',undefined,undefined,true);}},checkout:{sessions:{
 retrieve(id){if(typeof id!=='string'||!/^cs_test_[a-zA-Z0-9]+$/.test(id))throw Error('Invalid test session');return request('/checkout/sessions/'+id,'GET');},
 create(params,options){if(params?.mode!=='payment'||typeof options?.idempotencyKey!=='string'||!/^premium-test-[0-9a-f-]{36}$/i.test(options.idempotencyKey))throw Error('Invalid sandbox checkout');const form=new URLSearchParams();encode(params,'',form);return request('/checkout/sessions','POST',form,options.idempotencyKey);}
 }}};
}
