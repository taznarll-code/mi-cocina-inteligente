// No persistence: credentials and tokens never enter AsyncStorage or the demo state.
async function openAccount(client,email,password){
 if(!email.trim()||!password)throw new Error('Introduce correo y contraseña.');
 const {data,error}=await client.auth.signInWithPassword({email:email.trim(),password});
 if(error||!data?.session)throw new Error('No se pudo acceder. Comprueba el correo, contraseña y confirmación de cuenta.');
 try{
  const verified=await client.auth.getUser();
  const user=verified.data?.user;
  if(verified.error||!user?.id||user.is_anonymous||!user.email_confirmed_at)throw new Error('No se pudo verificar una cuenta personal confirmada.');
  const res=await client.from('kitchen_personal_state').select('data,version').eq('user_id',user.id).maybeSingle();
  if(res.error)throw new Error('No se pudieron consultar tus datos. Inténtalo nuevamente.');
  const d=res.data?.data;
  if(res.data&&(!d||!Array.isArray(d.pantry)||!Array.isArray(d.shopping)))throw new Error('Los datos de tu cuenta necesitan revisión de compatibilidad.');
  const names=items=>items.filter(x=>x&&typeof x.name==='string').map(x=>x.name);
  return {email:user.email||email.trim(),hasData:!!res.data,pantry:names(d?.pantry||[]),shopping:names(d?.shopping||[])};
 }catch(e){try{await client.auth.signOut({scope:'local'});}catch{}throw e;}
}
module.exports={openAccount};
