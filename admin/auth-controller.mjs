// Authentication controller; no privileged keys, no client-side authorization.
export function createAdminAuth(client,{onClear=()=>{},onState=()=>{}}={}){
 let generation=0,factorId=null;
 const unwrap=({data,error})=>{if(error)throw new Error('No se pudo completar la autenticación');return data};
 const clear=()=>{factorId=null;onClear()};
 async function inspect(g){
  const u=unwrap(await client.auth.getUser());
  if(g!==generation)return;
  if(!u.user)throw Error('Sesión no válida');
  const a=unwrap(await client.auth.mfa.getAuthenticatorAssuranceLevel());
  if(g!==generation)return;
  if(a.currentLevel==='aal2'){
   // An AAL2 session alone does not grant administrator privileges.
   const result=await client.rpc('kitchen_admin_overview');
   if(g!==generation)return;
   if(result.error||!result.data){clear();onState({stage:'denied'});return;}
   clear();onState({stage:'authorized',overview:result.data});return;
  }
  const f=unwrap(await client.auth.mfa.listFactors());
  if(g!==generation)return;
  const verified=(f.totp||[]).find(x=>x.status==='verified');
  if(verified){factorId=verified.id;onState({stage:'challenge'});}
  else onState({stage:'enroll_available'});
 }
 return {
  async login(email,password){const g=++generation;clear();onState({stage:'loading'});try{unwrap(await client.auth.signInWithPassword({email,password}));if(g===generation)await inspect(g);}catch{if(g===generation){clear();onState({stage:'error'});}}},
  async enroll(){const g=++generation;clear();try{const existing=unwrap(await client.auth.mfa.listFactors());if(g!==generation)return;const verified=(existing.totp||[]).find(x=>x.status==='verified');if(verified){factorId=verified.id;onState({stage:'challenge'});return;}for(const pending of (existing.all||[]).filter(x=>x.factor_type==='totp'&&x.status==='unverified'&&x.friendly_name==='Mi Cocina Admin')){unwrap(await client.auth.mfa.unenroll({factorId:pending.id}));if(g!==generation)return;}const f=unwrap(await client.auth.mfa.enroll({factorType:'totp',friendlyName:'Mi Cocina Admin'}));if(g!==generation)return;factorId=f.id;onState({stage:'enrollment',secret:f.totp.secret});}catch{if(g===generation){clear();onState({stage:'error'});}}},
  async verify(code){if(!factorId||!/^\d{6}$/.test(code))return;const g=++generation;try{unwrap(await client.auth.mfa.challengeAndVerify({factorId,code}));if(g===generation){clear();await inspect(g);}}catch{if(g===generation)onState({stage:'invalid_code'});}},
  async refresh(){const g=++generation;clear();try{await inspect(g);}catch{if(g===generation)onState({stage:'error'});}},
  async logout(){++generation;clear();onState({stage:'locked'});try{await client.auth.signOut({scope:'local'});}catch{}}
 };
}
