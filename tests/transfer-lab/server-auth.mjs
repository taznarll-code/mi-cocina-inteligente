// Server-only adapter, not yet wired to production. Never trust a decoded token alone.
const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
const deny = () => { throw new Error('authentication required'); };
export async function verifyTransferIdentity(authorization,{projectUrl,publishableKey,fetcher=fetch,now=()=>Date.now()}){
 const url=new URL(projectUrl);
 if(url.protocol!=='https:' || !/^[a-z0-9]+\.supabase\.co$/.test(url.hostname) || url.username || url.password || url.port || url.pathname!=='/' || url.search || url.hash || !publishableKey) throw new Error('invalid server configuration');
 const match=typeof authorization==='string' && authorization.length<16384 && /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(authorization);
 if(!match) deny();
 const token=match[1];
 let user,claims;
 try {
  const res=await fetcher(new URL('/auth/v1/user',url),{method:'GET',headers:{apikey:publishableKey,Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!res.ok) deny();
  user=await res.json();
  const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
  claims=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part),c=>c.charCodeAt(0))));
 } catch { deny(); }
 // Claims are used only after the same token has been accepted by the configured Auth server.
 if(!uuid(user?.id)||user.id!==claims?.sub||!uuid(claims.session_id)||claims.iss!==url.origin+'/auth/v1'||claims.role!=='authenticated'||claims.aud!=='authenticated'||user.is_anonymous!==false||claims.is_anonymous!==false||!Number.isFinite(claims.exp)||claims.exp<=now()/1000) deny();
 return Object.freeze({userId:user.id,sessionId:claims.session_id});
}
export async function executeTransfer(authorization,body,deps){
 if(!body || typeof body!=='object' || Array.isArray(body)) throw new Error('invalid input');
 const action=body.action;
 if(!['propose','accept','cancel'].includes(action)) throw new Error('invalid input');
 const keys=action==='propose'?['action','target','recipient']:['action','target'];
 if(Object.keys(body).length!==keys.length||keys.some(k=>!Object.hasOwn(body,k))||!uuid(body.target)||(action==='propose'&&!uuid(body.recipient))) throw new Error('invalid input');
 const identity=await verifyTransferIdentity(authorization,deps);
 // Required trusted DB adapter must recheck session, freshness and authorization
 // inside the same transaction as the mutation, never rely on this HTTP check alone.
 if(typeof deps.executeAtomic!=='function') throw new Error('transfer unavailable');
 return deps.executeAtomic({action,target:body.target,recipient:action==='propose'?body.recipient:null,...identity});
}
