// Public key only; authorization is enforced by PostgreSQL on every RPC.
export async function connectAdminClient(){
 const {createClient}=await import('./vendor/supabase.mjs');
 return createClient('https://evxuploifsajbobvqfry.supabase.co','sb_publishable_Ijh6sVwtE-bUT3nFOo8nEg_2DAYAi2O',{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'mi-cocina-admin-auth'}});
}
