// Owner authorization is enforced on every server RPC, including Google sessions.
export function createAdminAuth(client,{onClear=()=>{},onState=()=>{}}={}){
 let generation=0;
 const clear=()=>onClear();
 async function inspect(g){
  const {data,error}=await client.auth.getUser();
  if(g!==generation)return;
  if(error||!data?.user)throw Error('Sesión no válida');
  const result=await client.rpc('kitchen_admin_overview');
  if(g!==generation)return;
  clear();
  if(result.error||!result.data){onState({stage:'denied'});return;}
  onState({stage:'authorized',overview:result.data});
 }
 return {
  async login(email,password){const g=++generation;clear();onState({stage:'loading'});try{const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;if(g===generation)await inspect(g);}catch{if(g===generation){clear();onState({stage:'error'});}}},
  async refresh(){const g=++generation;clear();try{await inspect(g);}catch{if(g===generation)onState({stage:'error'});}},
  async logout(){++generation;clear();onState({stage:'locked'});try{await client.auth.signOut({scope:'local'});}catch{}}
 };
}
