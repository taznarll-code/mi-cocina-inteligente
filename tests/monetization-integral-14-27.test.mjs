import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {createAdPolicy} from '../ad-policy.mjs';
const ok={enabled:true,consent:true,online:true,rewardKnown:true,premium:false,adFreeUntil:0};
test('all fail-closed gates and reward',async()=>{let calls=0;const p=createAdPolicy({clock:()=>1000,provider:async()=>{calls++;return true}});for(const context of [{...ok,enabled:false},{...ok,consent:false},{...ok,online:false},{...ok,rewardKnown:false},{...ok,premium:true},{...ok,premium:null},{...ok,adFreeUntil:1001},{...ok,adFreeUntil:NaN}])assert.equal(await p.request('tool_open',context),false);assert.equal(await p.request('unknown',ok),false);assert.equal(calls,0);assert.equal(await p.request('tool_open',ok),true);assert.equal(calls,1);});
test('cooldown and simultaneous requests',async()=>{let now=1000,resolve;const p=createAdPolicy({clock:()=>now,provider:()=>new Promise(r=>resolve=r)});const first=p.request('scanner_open',ok);assert.equal(await p.request('tool_open',ok),false);resolve(true);assert.equal(await first,true);now+=119999;assert.equal(await p.request('tool_open',ok),false);now++;const next=p.request('tool_open',ok);resolve(true);assert.equal(await next,true);});
test('provider failure does not consume cooldown',async()=>{let count=0;const p=createAdPolicy({clock:()=>1000,provider:async()=>{if(++count===1)throw Error('offline');return true;}});assert.equal(await p.request('tool_open',ok),false);assert.equal(await p.request('tool_open',ok),true);});
test('inline JavaScript parses and release gate stays closed',()=>{const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(!m[1].includes('src='))new Script(m[2]);}const bridge=readFileSync(new URL('../ad-bridge.mjs',import.meta.url),'utf8');assert.match(bridge,/enabled:false/);assert.match(bridge,/createAdPolicy\(\)/);});

test('referral draft survives reload, expires and clears',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const start=html.indexOf("const referralDraftKey=");
 const end=html.indexOf("async function personalStart()",start);
 assert.ok(start>=0&&end>start);
 const map=new Map(), field={value:''};let now=100000;
 const context={sessionStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},document:{getElementById:()=>field},Date:{now:()=>now}};
 const script=new Script(html.slice(start,end)+';({save:referralDraftSave,read:referralDraftRead,clear:referralDraftClear})');
 let api=script.runInNewContext({...context});
 const code='ab'.repeat(16);
 api.save(code);assert.equal(api.read(),code.toUpperCase());
 api=script.runInNewContext({...context});assert.equal(api.read(),code.toUpperCase());
 now+=86400000;assert.equal(api.read(),'');assert.equal(map.size,0);
 api.save(code);api.save('invalid');assert.equal(api.read(),'');
 api.save(code);field.value=code;api.clear();assert.equal(field.value,'');assert.equal(api.read(),'');
 api.save(code);map.set('micocina_referral_draft_v1','not-json');assert.equal(api.read(),'');
});

test('signup sends referral only for valid new registration, never password login',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const source=html.split('\n').find(l=>l.startsWith('async function personalLogin('));
 assert.ok(source);
 const calls=[],statuses=[],fields={personalEmail:{value:'synthetic@example.test'},personalPass:{value:'test-password'},personalReferralCode:{value:'ab'.repeat(16)}};
 const context={personal:{busy:false,user:''},cloud:{},document:{getElementById:k=>fields[k]},crypto:{getRandomValues:b=>b,subtle:{digest:async()=>new ArrayBuffer(32)}},TextEncoder,personalBase64:()=> 'synthetic-pkce',sessionStorage:{setItem(){},removeItem(){}},personalRedirect:'https://example.test/',personalRequest:async(url,options)=>{calls.push({url,payload:JSON.parse(options.body)});return {}},personalStatus:s=>statuses.push(s),referralDraftClear:()=>{fields.personalReferralCode.value=''},personalStoreSession(){},personalLoadAccount:async()=>{}};
 const login=new Script(source+';personalLogin').runInNewContext(context);
 await login(true);assert.equal(calls.length,1);assert.match(calls[0].url,/signup/);assert.equal(calls[0].payload.data.kitchen_referral_code,'AB'.repeat(16));assert.equal(fields.personalReferralCode.value,'');
 fields.personalPass.value='test-password';fields.personalReferralCode.value='AB'.repeat(16);
 await login(false);assert.equal(calls.length,2);assert.match(calls[1].url,/grant_type=password/);assert.equal(calls[1].payload.data,undefined);
 fields.personalPass.value='test-password';fields.personalReferralCode.value='invalid';
 await login(true);assert.equal(calls.length,2);assert.match(statuses.at(-1),/32 caracteres/);assert.equal(context.personal.busy,false);
});

test('maintenance risk metrics render only for authorized current account',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const source=html.split('\n').find(l=>l.startsWith('async function monetizationAdminOpen('));
 assert.ok(source);
 const out={isConnected:true,textContent:'',innerHTML:''},button={isConnected:true,disabled:false},personal={user:'maintainer'};
 const valid={authorized:true,server_time:'2026-12-13T18:00:00Z',referrals:{attributed_accounts:12,verified_accounts:9,pending_accounts:3,credited_accounts:6,not_credited_accounts:3},rewards:{active_cycles:1,expired_cycles:1,total_cycles:2},risk_signals:{flagged_inviters:1,recent_flags:1,peak_hourly_count:12}};
 let response=valid;
 const open=new Script(source+';monetizationAdminOpen').runInNewContext({personal,document:{getElementById:()=>out},esc:s=>String(s),personalRequest:async()=>response});
 await open(button);assert.match(out.innerHTML,/Invitadores marcados/);assert.match(out.innerHTML,/Pico de registros por hora/);assert.match(out.innerHTML,/<b>12<\/b>/);assert.equal(button.disabled,false);
 out.innerHTML='';response={authorized:false};await open(button);assert.match(out.textContent,/Acceso reservado/);assert.equal(out.innerHTML,'');
 response={...valid,risk_signals:{...valid.risk_signals,peak_hourly_count:-1}};await open(button);assert.match(out.textContent,/No se pudieron/);assert.equal(out.innerHTML,'');
 response=valid;const pending=open(button);personal.user='other';await pending;assert.equal(out.innerHTML,'');assert.equal(button.disabled,false);
});

test('premium panel keeps purchases disabled and validates account entitlement',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const lines=html.split('\n').filter(l=>l.startsWith('function premiumPanel(')||l.startsWith('async function premiumPanelLoad('));
 assert.equal(lines.length,2);
 const personal={user:'account-a',token:'test'},out={isConnected:true,textContent:''},button={isConnected:true,disabled:false};let response={premium:true,server_time:'2026-12-13T18:00:00Z'},refresh=0;
 const api=new Script(lines.join('\n')+';({panel:premiumPanel,load:premiumPanelLoad})').runInNewContext({personal,card:s=>s,document:{getElementById:()=>out},personalRequest:async()=>response,kitchenAdRewardClear(){},kitchenAdRewardRefresh:async()=>{refresh++}});
 assert.match(api.panel(),/disabled>Comprar Premium/);
 await api.load(button);assert.match(out.textContent,/Premium recuperado/);
 response={...response,premium:false};await api.load(button);assert.match(out.textContent,/Cuenta gratuita/);
 response={premium:'true'};await api.load(button);assert.match(out.textContent,/No se pudo/);
 response={premium:true,server_time:'2026-12-13T18:00:00Z'};const p=api.load(button);personal.user='account-b';await p;assert.doesNotMatch(out.textContent,/Premium recuperado/);assert.equal(refresh,2);assert.equal(button.disabled,false);
 personal.user='account-a';personal.token='session-1';const q=api.load(button);personal.token='session-2';await q;assert.doesNotMatch(out.textContent,/Premium recuperado/);assert.equal(refresh,2);
 await api.load(button);assert.match(out.textContent,/Premium recuperado/);assert.equal(refresh,3);
 personal.user='';assert.equal(api.panel(),'');
});

import {validateCheckout} from '../premium-checkout-validation.mjs';

test('checkout validation accepts only matching paid test orders',()=>{
 const order={id:'order-1',user_id:'account-a',environment:'test',amount_minor:499,currency:'EUR'};
 const session={id:'cs_test_abc123',payment_intent:'pi_abc123',livemode:false,mode:'payment',status:'complete',payment_status:'paid',client_reference_id:order.id,metadata:{order_id:order.id,user_id:order.user_id},amount_total:499,currency:'eur'};
 assert.equal(validateCheckout(session,order),true);
 for(const patch of [{livemode:true},{livemode:undefined},{mode:'subscription'},{status:'open'},{payment_status:'unpaid'},{payment_status:'no_payment_required'},{amount_total:498},{amount_total:'499'},{currency:'usd'},{client_reference_id:'other'},{metadata:{order_id:order.id,user_id:'account-b'}},{metadata:{order_id:'other',user_id:order.user_id}},{metadata:null},{id:'cs_live_abc'},{payment_intent:null}])assert.equal(validateCheckout({...session,...patch},order),false,JSON.stringify(patch));
 for(const patch of [{environment:'live'},{amount_minor:0},{amount_minor:4.99},{currency:'eur'},{id:''},{user_id:''}])assert.equal(validateCheckout(session,{...order,...patch}),false,JSON.stringify(patch));
 assert.equal(validateCheckout(null,order),false);assert.equal(validateCheckout(session,null),false);
});

import {processTestWebhook} from '../premium-webhook-test.mjs';
import {createHmac} from 'node:crypto';
test('sandbox webhook rejects invalid signatures and mismatched canonical payments',async()=>{
 const secret='whsec_synthetic',now=1800000000;
 const event={id:'evt_abc123',livemode:false,type:'checkout.session.completed',data:{object:{id:'cs_test_abc123'}}};
 const order={id:'order-1',user_id:'account-a',environment:'test',amount_minor:499,currency:'EUR'};
 const session={id:'cs_test_abc123',payment_intent:'pi_abc123',livemode:false,mode:'payment',status:'complete',payment_status:'paid',client_reference_id:order.id,metadata:{order_id:order.id,user_id:order.user_id},amount_total:499,currency:'eur'};
 const raw=Buffer.from(JSON.stringify(event));
 const sign=(body,t=now)=>'t='+t+',v1='+createHmac('sha256',secret).update(t+'.').update(body).digest('hex');
 const records=[];const args={raw,signature:sign(raw),secret,now,retrieveSession:async()=>session,findOrder:async()=>order,recordEvent:async e=>records.push(e)};
 assert.equal((await processTestWebhook(args)).status,200);assert.equal(records.length,1);assert.equal(records[0].environment,'test');
 for(const patch of [{signature:'invalid'},{signature:sign(raw,now-301)},{raw:Buffer.from('{}')},{retrieveSession:async()=>({...session,amount_total:1})},{retrieveSession:async()=>({...session,id:'cs_test_other'})},{findOrder:async()=>({...order,user_id:'other'})}])assert.equal((await processTestWebhook({...args,...patch})).status,400);
 const live=Buffer.from(JSON.stringify({...event,livemode:true}));assert.equal((await processTestWebhook({...args,raw:live,signature:sign(live)})).status,400);
 assert.equal(records.length,1);
 assert.equal((await processTestWebhook({...args,recordEvent:async()=>{throw Error('offline')}})).status,503);
});

import {createSandboxPayments} from '../premium-sandbox-server.mjs';
test('sandbox server connects signed payment to parameterized atomic database adapter',async()=>{
 const secret='whsec_synthetic',id='12345678-1234-1234-1234-123456789012',owner='22345678-1234-1234-1234-123456789012';
 const order={id,user_id:owner,environment:'test',amount_minor:499,currency:'EUR'};
 const session={id:'cs_test_abc123',payment_intent:'pi_abc123',livemode:false,mode:'payment',status:'complete',payment_status:'paid',client_reference_id:id,metadata:{order_id:id,user_id:owner},amount_total:499,currency:'eur'};
 const event={id:'evt_abc123',livemode:false,type:'checkout.session.completed',data:{object:{id:session.id}}};
 const raw=Buffer.from(JSON.stringify(event)),t=Math.floor(Date.now()/1000),signature='t='+t+',v1='+createHmac('sha256',secret).update(t+'.').update(raw).digest('hex');
 const calls=[];let canonical=session;
 const db={query:async(sql,params)=>{calls.push({sql,params});return {rows:sql.startsWith('select id,')?[order]:[]}}};
 const stripe={checkout:{sessions:{retrieve:async()=>canonical}}};
 const server=createSandboxPayments({db,stripe,webhookSecret:secret});
 assert.equal((await server.webhook(raw,signature)).status,200);
 assert.equal(calls.length,2);assert.deepEqual(calls[0].params,[id]);assert.deepEqual(calls[1].params,[event.id,id,session.payment_intent]);assert.match(calls[1].sql,/record_test_payment/);
 assert.equal((await server.webhook(raw,'invalid')).status,400);assert.equal(calls.length,2);
 canonical={...session,client_reference_id:"invalid"};assert.equal((await server.webhook(raw,signature)).status,400);assert.equal(calls.length,2);
 canonical={...session,amount_total:1};assert.equal((await server.webhook(raw,signature)).status,400);assert.equal(calls.length,3);
 assert.throws(()=>createSandboxPayments({db,stripe,webhookSecret:''}));
});

import {createTestCheckout} from '../premium-test-checkout.mjs';
test('sandbox checkout uses verified identity, fixed price and idempotent session creation',async()=>{
 const id='12345678-1234-1234-1234-123456789012',owner='22345678-1234-1234-1234-123456789012',requestId='32345678-1234-1234-1234-123456789012';
 const order={id,user_id:owner,environment:'test',amount_minor:499,currency:'EUR'};
 let stored=order,session={id:'cs_test_abc123',livemode:false,url:'https://checkout.stripe.com/c/pay/cs_test_abc123'},calls=[],queries=[];
 const create=createTestCheckout({db:{query:async(sql,params)=>{queries.push({sql,params});return {rows:[{order_data:stored}]}}},stripe:{checkout:{sessions:{create:async(...args)=>{calls.push(args);return session}}}},verifyAccount:async token=>token==='valid'?{id:owner}:null});
 await assert.rejects(create({token:'bad',requestId}));assert.equal(queries.length,0);
 await assert.rejects(create({token:'valid',requestId:'bad'}));assert.equal(queries.length,0);
 const result=await create({token:'valid',requestId,amount:1,user_id:'other'});
 assert.equal(result.environment,'test');assert.equal(result.orderId,id);assert.deepEqual(queries[0].params,[owner,requestId]);assert.equal(calls[0][0].line_items[0].price_data.unit_amount,499);assert.equal(calls[0][0].metadata.user_id,owner);assert.equal(calls[0][0].mode,'payment');
 await create({token:'valid',requestId});assert.equal(calls[0][1].idempotencyKey,calls[1][1].idempotencyKey);
 stored={...order,amount_minor:1};await assert.rejects(create({token:'valid',requestId}));assert.equal(calls.length,2);
 stored=order;session={...session,livemode:true};await assert.rejects(create({token:'valid',requestId}));
 session={...session,livemode:false,url:'https://example.test/'};await assert.rejects(create({token:'valid',requestId}));
});

import {createSandboxHttpHandler} from '../premium-sandbox-http.mjs';
test('sandbox HTTP handler protects routes and preserves signed raw body',async()=>{
 const secret='whsec_synthetic',id='12345678-1234-1234-1234-123456789012',owner='22345678-1234-1234-1234-123456789012',requestId='32345678-1234-1234-1234-123456789012';
 const order={id,user_id:owner,environment:'test',amount_minor:499,currency:'EUR'};
 const session={id:'cs_test_abc123',payment_intent:'pi_abc123',livemode:false,mode:'payment',status:'complete',payment_status:'paid',client_reference_id:id,metadata:{order_id:id,user_id:owner},amount_total:499,currency:'eur',url:'https://checkout.stripe.com/c/pay/cs_test_abc123'};
 let writes=0;
 const deps={db:{query:async(sql)=>{if(sql.includes('record_test_payment'))writes++;return {rows:sql.includes('create_test_order')?[{order_data:order}]:[order]}}},stripe:{checkout:{sessions:{create:async()=>session,retrieve:async()=>session}}},webhookSecret:secret,verifyAccount:async token=>token==='valid'?{id:owner}:null};
 const invoke=async(handler,url,headers={},body='',method='POST')=>{let status,result;await handler({url,headers,method,async *[Symbol.asyncIterator](){yield Buffer.from(body)}},{writeHead(s){status=s},end(s){result=s?JSON.parse(s):null}});return {status,result};};
 const h=createSandboxHttpHandler({...deps,enabled:true}),off=createSandboxHttpHandler(deps);
 const headers={origin:'https://taznarll-code.github.io',authorization:'Bearer valid','content-type':'application/json'};
 const body=JSON.stringify({requestId});
 assert.equal((await invoke(off,'/test/checkout',headers,body)).status,503);
 assert.equal((await invoke(h,'/test/checkout',headers,body)).status,200);
 assert.equal((await invoke(h,'/test/checkout',{...headers,origin:'https://example.test'},body)).status,403);
 assert.equal((await invoke(h,'/test/checkout',{...headers,authorization:''},body)).status,401);
 assert.equal((await invoke(h,'/test/checkout',headers,'{')).status,400);
 assert.equal((await invoke(h,'/test/checkout',headers,'x'.repeat(262145))).status,413);
 assert.equal((await invoke(h,'/test/checkout',headers,body,'GET')).status,405);
 assert.equal((await invoke(h,'/missing',headers,body)).status,404);
 const raw=JSON.stringify({id:'evt_abc123',livemode:false,type:'checkout.session.completed',data:{object:{id:session.id}}});
 const t=Math.floor(Date.now()/1000),signature='t='+t+',v1='+createHmac('sha256',secret).update(t+'.').update(raw).digest('hex');
 assert.equal((await invoke(h,'/test/webhook',{'content-type':'application/json','stripe-signature':signature},raw)).status,200);
 assert.equal(writes,1);
 assert.equal((await invoke(h,'/test/webhook',{'content-type':'application/json','stripe-signature':signature},raw+' ')).status,400);
 assert.equal(writes,1);
});

import {readSandboxConfig} from '../premium-sandbox-config.mjs';
test('sandbox configuration is disabled by default and rejects production or insecure credentials',()=>{
 const env={PREMIUM_SANDBOX_ENABLED:'true',STRIPE_TEST_SECRET_KEY:'sk_test_synthetic',STRIPE_TEST_WEBHOOK_SECRET:'whsec_synthetic',PREMIUM_DATABASE_URL:'postgresql://test:synthetic@localhost/db?sslmode=verify-full',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_synthetic',PORT:'8787'};
 assert.deepEqual(readSandboxConfig({}),{enabled:false});
 assert.deepEqual(readSandboxConfig({...env,PREMIUM_SANDBOX_ENABLED:'false'}),{enabled:false});
 assert.equal(readSandboxConfig(env).enabled,true);
 for(const patch of [{STRIPE_TEST_SECRET_KEY:'sk_live_synthetic'},{STRIPE_TEST_SECRET_KEY:''},{STRIPE_TEST_WEBHOOK_SECRET:''},{PREMIUM_DATABASE_URL:'postgresql://test:synthetic@localhost/db?sslmode=require'},{PREMIUM_DATABASE_URL:'invalid'},{SUPABASE_PUBLISHABLE_KEY:'sb_secret_synthetic'},{PORT:'0'},{PORT:'65536'}])assert.throws(()=>readSandboxConfig({...env,...patch}));
});

import {startSandbox} from '../premium-sandbox-start.mjs';
import {EventEmitter} from 'node:events';
test('sandbox startup remains disabled and closes database on startup failure',async()=>{
 let connections=0,closed=0;
 const env={PREMIUM_SANDBOX_ENABLED:'true',STRIPE_TEST_SECRET_KEY:'sk_test_synthetic',STRIPE_TEST_WEBHOOK_SECRET:'whsec_synthetic',PREMIUM_DATABASE_URL:'postgresql://test:synthetic@localhost/db?sslmode=verify-full',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_synthetic',PORT:'8787'};
 const db={query:async()=>({rows:[]}),end:async()=>{closed++}};
 const stripe={checkout:{sessions:{create:async()=>null,retrieve:async()=>null}}};
 const deps={connectDatabase:async()=>{connections++;return db},connectStripe:async()=>stripe,fetchUser:async()=>null};
 assert.deepEqual(await startSandbox({...deps,env:{}}),{enabled:false});assert.equal(connections,0);
 await assert.rejects(startSandbox({...deps,env:{...env,STRIPE_TEST_SECRET_KEY:'sk_live_synthetic'}}));assert.equal(connections,0);
 await assert.rejects(startSandbox({...deps,env,connectStripe:async()=>{throw Error('offline')}}));assert.equal(closed,1);
 class FakeServer extends EventEmitter{listen(port,host,cb){assert.equal(port,8787);assert.equal(host,'127.0.0.1');this.listening=true;cb()}close(cb){this.listening=false;cb?.()}}
 const result=await startSandbox({...deps,env,serverFactory:()=>new FakeServer()});
 assert.equal(result.enabled,true);assert.equal(result.server.requestTimeout,15000);await result.close();assert.equal(closed,2);
});

import {connectTestStripe} from '../premium-sandbox-stripe.mjs';
import {fetchVerifiedUser} from '../premium-sandbox-auth.mjs';
test('Stripe transport uses sandbox key, encoded price and fixed origin',async()=>{
 const calls=[];let data={livemode:false,id:'cs_test_abc123'};
 const client=connectTestStripe('sk_test_synthetic',async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>data}});
 const id='12345678-1234-1234-1234-123456789012';
 await client.checkout.sessions.create({mode:'payment',line_items:[{quantity:1,price_data:{unit_amount:499,currency:'eur'}}]},{idempotencyKey:'premium-test-'+id});
 assert.equal(calls[0].url,'https://api.stripe.com/v1/checkout/sessions');
 assert.equal(calls[0].opts.body.get('line_items[0][price_data][unit_amount]'),'499');
 assert.equal(calls[0].opts.headers['Idempotency-Key'],'premium-test-'+id);
 await client.checkout.sessions.retrieve('cs_test_abc123');assert.equal(calls[1].opts.method,'GET');assert.equal(calls[1].opts.redirect,'error');
 assert.throws(()=>connectTestStripe('sk_live_synthetic'));
 assert.throws(()=>client.checkout.sessions.retrieve('cs_live_abc'));
 data={livemode:true};await assert.rejects(client.checkout.sessions.retrieve('cs_test_abc123'));
});
test('Supabase authentication validates server identity and rejects anonymous accounts',async()=>{
 const args={url:'https://evxuploifsajbobvqfry.supabase.co',key:'sb_publishable_synthetic',token:'abc.def.ghi'};
 let user={id:'12345678-1234-1234-1234-123456789012',email_confirmed_at:'2026-12-13T18:00:00Z',is_anonymous:false},calls=0;
 const remote=async(url,opts)=>{calls++;assert.equal(url,args.url+'/auth/v1/user');assert.equal(opts.headers.Authorization,'Bearer '+args.token);assert.equal(opts.redirect,'error');return {ok:true,json:async()=>user}};
 assert.deepEqual(await fetchVerifiedUser(args,remote),{id:user.id});
 user={...user,is_anonymous:true};assert.equal(await fetchVerifiedUser(args,remote),null);
 user={...user,is_anonymous:false,email_confirmed_at:null};assert.equal(await fetchVerifiedUser(args,remote),null);
 assert.equal(await fetchVerifiedUser({...args,url:'https://example.test'},remote),null);
 assert.equal(await fetchVerifiedUser({...args,token:'bad'},remote),null);assert.equal(calls,3);
});

import {connectSandboxDatabase} from '../premium-sandbox-postgres.mjs';
test('sandbox PostgreSQL requires verified TLS and cleans up failed connections',async()=>{
 const url='postgresql://test:synthetic@localhost/db?sslmode=verify-full';let calls=0,closed=0,config,fail=false;
 class Pool{constructor(c){config=c;calls++}async query(sql){assert.equal(sql,'select 1');if(fail)throw Error('offline');return {rows:[{}]}}async end(){closed++}}
 await assert.rejects(connectSandboxDatabase(url.replace('verify-full','require'),Pool));
 await assert.rejects(connectSandboxDatabase(url+'&sslmode=disable',Pool));
 await assert.rejects(connectSandboxDatabase(url+'&sslcert=x',Pool));
 assert.equal(calls,0);
 const pool=await connectSandboxDatabase(url,Pool);assert.equal(config.ssl.rejectUnauthorized,true);assert.equal(config.max,3);assert.equal(new URL(config.connectionString).searchParams.has('sslmode'),false);await pool.end();
 fail=true;await assert.rejects(connectSandboxDatabase(url,Pool));assert.equal(closed,2);
});

import {createEdgeSandboxHandler} from '../premium-edge-http.mjs';
test('Edge HTTP adapter preserves raw webhook bytes and blocks unauthorized checkout',async()=>{
 const origin='https://taznarll-code.github.io';
 let checkoutCalls=0,webhookCalls=0;
 const deps={checkout:async args=>{checkoutCalls++;assert.equal(args.token,'valid');assert.equal(args.requestId,'request');return {environment:'test'}},webhook:async(raw,sig)=>{webhookCalls++;assert.equal(new TextDecoder().decode(raw),'{"test":true} ');assert.equal(sig,'signed');return {status:200}}};
 const h=createEdgeSandboxHandler({...deps,enabled:true}),off=createEdgeSandboxHandler(deps);
 const invoke=(handler,path,headers={},body='{}',method='POST')=>handler(new Request('https://example.test/functions/v1/premium-sandbox/'+path,{method,headers,...(method==='POST'?{body}:{})}));
 const headers={origin,authorization:'Bearer valid','content-type':'application/json'};
 assert.equal((await invoke(off,'checkout',headers)).status,503);
 assert.equal((await invoke(h,'checkout',headers,JSON.stringify({requestId:'request'}))).status,200);
 assert.equal((await invoke(h,'checkout',{...headers,origin:'https://example.test'})).status,403);
 assert.equal((await invoke(h,'checkout',{...headers,authorization:''})).status,401);
 assert.equal((await invoke(h,'checkout',headers,'{')).status,400);
 assert.equal((await invoke(h,'checkout',headers,'x'.repeat(262145))).status,413);
 assert.equal((await invoke(h,'checkout',headers,'','OPTIONS')).status,204);
 assert.equal((await invoke(h,'webhook',{'content-type':'application/json','stripe-signature':'signed'},'{"test":true} ')).status,200);
 assert.equal(checkoutCalls,1);assert.equal(webhookCalls,1);
});

test('deployed Edge diagnostic rejects purchases and verifies authenticated read-only access',async()=>{
 const source=readFileSync(new URL('../supabase/functions/premium-sandbox/index.ts',import.meta.url),'utf8').replace('(req: Request)','(req)').replace('(status:number,data:Record<string,unknown>)','(status,data)');
 let handler, calls=[], authOK=true, verified=true, rpcOK=true, validResult=true;
 const remote=async(url,options)=>{
 calls.push({url,options});
 if(url.endsWith('/auth/v1/user'))return {ok:authOK,json:async()=>({id:'synthetic',is_anonymous:false,email_confirmed_at:verified?'2026-12-13T00:00:00Z':null})};
 assert.equal(url,'https://example.test/rest/v1/rpc/kitchen_premium_my_entitlement');
 assert.equal(options.body,'{}');
 return {ok:rpcOK,json:async()=>validResult?{premium:false}:{unexpected:true}};
 };
 new Script(source).runInNewContext({Deno:{serve:h=>{handler=h},env:{get:k=>({SUPABASE_URL:'https://example.test',SUPABASE_ANON_KEY:'synthetic'})[k]}},fetch:remote,URL,Response,AbortSignal,JSON});
 const request=(path='health',method='GET',auth='Bearer synthetic')=>handler(new Request('https://example.test/functions/v1/premium-sandbox/'+path,{method,headers:auth?{authorization:auth}:{}}));
 assert.equal((await request('checkout','POST')).status,503);
 assert.equal((await request('webhook','POST')).status,503);
 assert.equal((await request('health','GET','')).status,401);
 assert.equal(calls.length,0);
 authOK=false;assert.equal((await request()).status,401);assert.equal(calls.length,1);
 authOK=true;verified=false;assert.equal((await request()).status,403);assert.equal(calls.length,2);
 verified=true;rpcOK=false;assert.equal((await request()).status,503);
 rpcOK=true;validResult=false;assert.equal((await request()).status,503);
 validResult=true;const result=await request();assert.equal(result.status,200);assert.deepEqual(await result.json(),{service:'premium-sandbox',version:'14.27.0',enabled:false,database:'ok'});
 assert.equal(result.headers.get('cache-control'),'no-store');
 assert.ok(calls.every(c=>c.options.redirect==='error'));
});

test('ad entitlement cache discards old sessions and in-flight responses',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const lines=html.split('\n').filter(l=>l.startsWith('async function kitchenAdRewardRefresh(')||l.startsWith('function kitchenAdRewardClear(')||l.startsWith('window.kitchenAdContext='));
 assert.equal(lines.length,3);
 const personal={user:'account-a',token:'session-a'},window={},queue=[];let now=100;
 const api=new Script('let kitchenAdRewardCache=null,kitchenAdRewardPending=null;\n'+lines.join('\n')+';({refresh:kitchenAdRewardRefresh,clear:kitchenAdRewardClear})').runInNewContext({personal,window,navigator:{onLine:true},performance:{now:()=>now},kitchenAdPreference:()=>'allow',personalRequest:()=>new Promise(resolve=>queue.push(resolve))});
 const settle=(premium)=>{const a=queue.splice(0,2);assert.equal(a.length,2);a[0]({active:false,server_time:'2026-12-13T00:00:00Z'});a[1]({premium,server_time:'2026-12-13T00:00:00Z'});};
 const first=api.refresh();settle(true);await first;assert.equal(window.kitchenAdContext().premium,true);
 personal.token='session-b';assert.equal(window.kitchenAdContext().premium,null);
 const old=api.refresh();personal.token='session-c';const current=api.refresh();settle(true);await old;assert.equal(window.kitchenAdContext().premium,null);settle(false);await current;assert.equal(window.kitchenAdContext().premium,false);
 const pending=api.refresh();personal.user='';personal.token='';api.clear();settle(true);await pending;assert.equal(window.kitchenAdContext().rewardKnown,false);
 personal.user='account-b';personal.token='session-d';const fresh=api.refresh();settle(true);await fresh;assert.equal(window.kitchenAdContext().premium,true);now+=60001;assert.equal(window.kitchenAdContext().premium,null);
});

test('signed refund notifications reconcile only successful canonical refunds',async()=>{
 const secret='whsec_synthetic',now=Math.floor(Date.now()/1000),calls=[],writes=[];
 const charge={id:'ch_test1',livemode:false,paid:true,currency:'eur',amount:499,payment_intent:'pi_test1'};
 const refund=(id,amount,status='succeeded')=>({id,amount,status,currency:'eur',livemode:false,charge:charge.id});
 let pages=[[refund('re_first',200),refund('re_pending',299,'pending')]],live=false,fail=false;
 const stripe=connectTestStripe('sk_test_synthetic',async(url,opts)=>{
 calls.push({url,method:opts.method});const u=new URL(url);
 if(fail)return {ok:false};
 if(u.pathname==='/v1/charges/ch_test1')return {ok:true,json:async()=>({...charge,livemode:live})};
 assert.equal(u.pathname,'/v1/refunds');assert.equal(u.searchParams.get('charge'),charge.id);
 const index=u.searchParams.has('starting_after')?1:0;
 return {ok:true,json:async()=>({data:pages[index],has_more:index<pages.length-1})};
 });
 const payments=createSandboxPayments({stripe,webhookSecret:secret,db:{query:async(sql,args)=>{assert.match(sql,/record_test_refund/);writes.push(args);return {rows:[]};}}});
 const event={id:'evt_refund1',livemode:false,type:'refund.updated',data:{object:{charge:charge.id,amount:1}}};
 const send=async(e=event,bad=false)=>{const raw=Buffer.from(JSON.stringify(e));const sig=createHmac('sha256',secret).update(now+'.').update(raw).digest('hex');return payments.webhook(raw,'t='+now+',v1='+(bad?'0'.repeat(64):sig));};
 assert.equal((await send(event,true)).status,400);assert.equal(calls.length,0);
 assert.equal((await send()).status,200);assert.deepEqual(writes.at(-1),['pi_test1',200]);
 pages=[[refund('re_first',200)],[refund('re_second',299)]];assert.equal((await send()).status,200);assert.deepEqual(writes.at(-1),['pi_test1',499]);
 assert.equal((await send()).status,200);assert.deepEqual(writes.at(-1),['pi_test1',499]);
 const count=writes.length;
 pages=[[refund('re_first',200)],[refund('re_first',200)]];assert.equal((await send()).status,400);
 pages=[[refund('re_bad',500)]];assert.equal((await send()).status,400);
 pages=[[refund('re_wrong',499)]];pages[0][0].charge='ch_other';assert.equal((await send()).status,400);
 assert.equal(writes.length,count);
 live=true;assert.equal((await send()).status,503);live=false;
 fail=true;assert.equal((await send()).status,503);assert.equal(writes.length,count);
 assert.equal((await send({...event,livemode:true})).status,400);
 assert.ok(calls.every(c=>c.method==='GET'&&new URL(c.url).origin==='https://api.stripe.com'));
});

test('signed dispute events reconcile canonical states and isolate mismatched payments',async()=>{
 const secret='whsec_synthetic',now=Math.floor(Date.now()/1000),calls=[],writes=[];
 const charge={id:'ch_test1',livemode:false,paid:true,currency:'eur',amount:499,payment_intent:'pi_test1'};
 const canonical={id:'dp_test1',livemode:false,currency:'eur',amount:499,charge:charge.id,payment_intent:charge.payment_intent,status:'needs_response'};
 let dispute={...canonical},currentCharge={...charge},fail=false;
 const stripe=connectTestStripe('sk_test_synthetic',async(url,opts)=>{
 calls.push({url,method:opts.method});if(fail)return {ok:false};
 if(url.endsWith('/disputes/dp_test1'))return {ok:true,json:async()=>dispute};
 assert.equal(url,'https://api.stripe.com/v1/charges/ch_test1');return {ok:true,json:async()=>currentCharge};
 });
 const payments=createSandboxPayments({stripe,webhookSecret:secret,db:{query:async(sql,args)=>{assert.match(sql,/record_test_dispute/);writes.push(args);return {rows:[]};}}});
 const event={id:'evt_dispute1',livemode:false,type:'charge.dispute.updated',data:{object:{id:canonical.id,status:'won'}}};
 const send=async(e=event,bad=false)=>{const raw=Buffer.from(JSON.stringify(e));const sig=createHmac('sha256',secret).update(now+'.').update(raw).digest('hex');return payments.webhook(raw,'t='+now+',v1='+(bad?'0'.repeat(64):sig));};
 assert.equal((await send(event,true)).status,400);assert.equal(calls.length,0);
 for(const [status,state] of [['needs_response','open'],['under_review','open'],['warning_needs_response','open'],['warning_under_review','open'],['won','won'],['lost','lost']]){
 dispute={...canonical,status};assert.equal((await send()).status,200);assert.deepEqual(writes.at(-1),['pi_test1','dp_test1',state]);
 }
 const count=writes.length;
 dispute={...canonical,status:'warning_closed'};assert.equal((await send()).status,503);
 dispute={...canonical,payment_intent:'pi_other'};assert.equal((await send()).status,400);
 dispute={...canonical,amount:500};assert.equal((await send()).status,400);
 dispute={...canonical,livemode:true};assert.equal((await send()).status,503);
 dispute={...canonical};currentCharge={...charge,amount:500};assert.equal((await send()).status,400);
 currentCharge={...charge};fail=true;assert.equal((await send()).status,503);
 assert.equal((await send({...event,livemode:true})).status,400);
 assert.equal(writes.length,count);
 assert.ok(calls.every(c=>c.method==='GET'&&new URL(c.url).origin==='https://api.stripe.com'));
});

test('Edge bootstrap rejects privileged identities and live configuration before serving',async()=>{
 const {initializeEdgeSandbox}=await import('../premium-edge-bootstrap.mjs');
 let opened=0,closed=0;
 const env={PREMIUM_SANDBOX_ENABLED:'true',PREMIUM_DATABASE_URL:'postgresql://kitchen_premium_sandbox:synthetic@db.evxuploifsajbobvqfry.supabase.co/postgres?sslmode=verify-full',STRIPE_TEST_SECRET_KEY:'sk_test_synthetic',STRIPE_TEST_WEBHOOK_SECRET:'whsec_synthetic',SUPABASE_URL:'https://evxuploifsajbobvqfry.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_synthetic'};
 let role={role:'kitchen_premium_sandbox',rolbypassrls:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false};
 class Pool{constructor(){opened++;}async query(sql){return {rows:sql==='select 1'?[{}]:[role]};}async end(){closed++;}}
 const disabled=await initializeEdgeSandbox({env:{},Pool});assert.equal((await disabled.handler(new Request('https://example.invalid/premium-sandbox/checkout'))).status,503);
 for(const patch of [{STRIPE_TEST_SECRET_KEY:'sk_live_synthetic'},{PREMIUM_DATABASE_URL:env.PREMIUM_DATABASE_URL.replace('kitchen_premium_sandbox','postgres')},{PREMIUM_DATABASE_URL:env.PREMIUM_DATABASE_URL.replace('db.evxuploifsajbobvqfry.supabase.co','example.invalid')}])await assert.rejects(initializeEdgeSandbox({env:{...env,...patch},Pool}));
 assert.equal(opened,0);
 role={...role,rolsuper:true};await assert.rejects(initializeEdgeSandbox({env,Pool}));assert.equal(closed,1);
 role={...role,rolsuper:false};const active=await initializeEdgeSandbox({env,Pool});assert.equal((await active.handler(new Request('https://example.invalid/premium-sandbox/checkout'))).status,403);await active.close();assert.equal(closed,2);
});

test('split Edge services reject cross-route requests and unsigned notifications',async()=>{
 const {createEdgeSandboxRuntime}=await import('../premium-edge-runtime.mjs');
 let checkoutCalls=0,webhookCalls=0;
 const checkout=createEdgeSandboxHandler({enabled:true,service:'checkout',checkout:async()=>{checkoutCalls++;return {environment:'test'};}});
 const webhook=createEdgeSandboxHandler({enabled:true,service:'webhook',webhook:async()=>{webhookCalls++;return {status:200};}});
 const req=(path,body={requestId:'11111111-1111-4111-8111-111111111111'},signed=true)=>new Request('https://example.invalid'+path,{method:'POST',headers:{origin:'https://taznarll-code.github.io',authorization:'Bearer synthetic','content-type':'application/json',...(signed?{'stripe-signature':'synthetic'}:{})},body:JSON.stringify(body)});
 assert.equal((await checkout(req('/premium-sandbox-webhook'))).status,404);
 assert.equal((await checkout(req('/premium-sandbox/webhook'))).status,404);
 assert.equal((await webhook(req('/premium-sandbox/checkout'))).status,404);
 assert.equal((await webhook(req('/premium-sandbox-webhook',{},false))).status,400);
 assert.equal((await checkout(req('/premium-sandbox/checkout',{requestId:'x',amount:1}))).status,400);
 assert.equal(checkoutCalls,0);assert.equal(webhookCalls,0);
 assert.equal((await checkout(req('/premium-sandbox/checkout'))).status,200);
 assert.equal((await webhook(req('/functions/v1/premium-sandbox-webhook'))).status,200);
 assert.equal(checkoutCalls,1);assert.equal(webhookCalls,1);
 const db={query:async()=>({rows:[]})};
 assert.doesNotThrow(()=>createEdgeSandboxRuntime({enabled:true,service:'checkout',db,stripe:{checkout:{sessions:{create:async()=>({})}}},verifyAccount:async()=>null}));
 assert.doesNotThrow(()=>createEdgeSandboxRuntime({enabled:true,service:'webhook',db,stripe:{checkout:{sessions:{retrieve:async()=>({})}}},webhookSecret:'whsec_synthetic'}));
});

test('Edge entry remains disabled without secrets and retries failed initialization safely',async()=>{
 const {createPremiumEntry}=await import('../supabase/functions/_shared/premium-entry.mjs');
 let enabled=false,attempts=0;
 const readEnv=k=>k==='PREMIUM_SANDBOX_ENABLED'?(enabled?'true':'false'):undefined;
 const handler=createPremiumEntry({service:'webhook',readEnv,initialize:async({service})=>{assert.equal(service,'webhook');if(++attempts===1)throw Error('synthetic');return {handler:async()=>new Response('ok')};}});
 const req=()=>new Request('https://example.invalid/premium-sandbox-webhook',{method:'POST'});
 assert.equal((await handler(req())).status,503);assert.equal(attempts,0);
 enabled=true;assert.equal((await handler(req())).status,503);
 assert.equal((await handler(req())).status,200);assert.equal((await handler(req())).status,200);assert.equal(attempts,2);
});

test('deployed Edge package matches tested source modules',async()=>{
 const names=['premium-edge-bootstrap.mjs','premium-edge-runtime.mjs','premium-edge-http.mjs','premium-sandbox-stripe.mjs','premium-sandbox-auth.mjs','premium-sandbox-postgres.mjs','premium-test-checkout.mjs','premium-sandbox-server.mjs','premium-webhook-test.mjs','premium-checkout-validation.mjs','premium-refund-reconciliation.mjs','premium-dispute-reconciliation.mjs'];
 for(const name of names)assert.equal(readFileSync(new URL('../supabase/functions/_shared/'+name,import.meta.url),'utf8'),readFileSync(new URL('../'+name,import.meta.url),'utf8'),name);
 const {initializeEdgeSandbox}=await import('../supabase/functions/_shared/premium-edge-bootstrap.mjs');
 const runtime=await initializeEdgeSandbox({env:{},service:'webhook'});
 assert.equal((await runtime.handler(new Request('https://example.invalid/premium-sandbox-webhook',{method:'POST'}))).status,503);
});
