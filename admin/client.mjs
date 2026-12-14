// Keep session tokens in memory; persist only the PKCE verifier across the OAuth redirect.
export async function connectAdminClient(){
 const {createClient}=await import('./vendor/supabase.mjs');
 const memory=new Map(),storageKey='mi-cocina-admin-auth',verifier=storageKey+'-code-verifier';
 const storage={getItem:k=>k===verifier?sessionStorage.getItem(k):memory.get(k)??null,setItem:(k,v)=>{if(k===verifier)sessionStorage.setItem(k,v);else memory.set(k,v)},removeItem:k=>{if(k===verifier)sessionStorage.removeItem(k);else memory.delete(k)}};
 return createClient('https://evxuploifsajbobvqfry.supabase.co','sb_publishable_Ijh6sVwtE-bUT3nFOo8nEg_2DAYAi2O',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce',storageKey,storage}});
}
