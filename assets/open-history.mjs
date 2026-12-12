// Read-only historical observations. Never imported by the basket optimizer.
export function validObservation(o){
 return !!o&&Number.isSafeInteger(o.id)&&o.id>0&&typeof o.ingredient==='string'&&typeof o.name==='string'&&typeof o.store==='string'&&typeof o.region==='string'&&o.territory?.country==='ES'&&o.territory?.currentPriceConfirmed===false&&o.status==='external_observation_review'&&['kg','l','unidad'].includes(o.basis)&&Number.isFinite(o.amount)&&o.amount>0&&Number.isFinite(o.price)&&o.price>0&&/^\d{4}-\d{2}-\d{2}$/.test(o.purchasedOn)&&Number.isFinite(Date.parse(o.purchasedOn))&&new Date(o.purchasedOn).toISOString().slice(0,10)===o.purchasedOn;
}
const key=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function filterObservations(rows,{query='',store='',region='',maxAge=Infinity,today=new Date().toISOString().slice(0,10)}={}){
 const q=key(query),now=Date.parse(today);
 return rows.filter(validObservation).filter(o=>{
  const age=(now-Date.parse(o.purchasedOn))/86400000;
  return age>=0&&age<=maxAge&&(!q||key(o.ingredient+' '+o.name).includes(q))&&(!store||o.store===store)&&(!region||o.region===region);
 }).sort((a,b)=>b.purchasedOn.localeCompare(a.purchasedOn)||a.id-b.id);
}
export function initOpenHistory(root,fetcher=fetch){
 const $=id=>root.querySelector('[data-open="'+id+'"]');
 const status=$('status'),out=$('results'),q=$('query'),store=$('store'),region=$('region'),age=$('age'),prev=$('prev'),next=$('next'),pageLabel=$('page');
 let rows=[],page=1,loaded=false;
 const euro=n=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n);
 const node=(tag,value,parent)=>{const n=root.ownerDocument.createElement(tag);n.textContent=value;parent.append(n);return n};
 function render(){
  if(!loaded)return;
  const filtered=filterObservations(rows,{query:q.value,store:store.value,region:region.value,maxAge:age.value?Number(age.value):Infinity});
  const pages=Math.max(1,Math.ceil(filtered.length/10));page=Math.min(pages,Math.max(1,page));
  status.textContent=filtered.length?filtered.length+' observaciones históricas; no son ofertas vigentes.':'No hay observaciones para estos filtros.';
  out.replaceChildren();
  for(const o of filtered.slice((page-1)*10,page*10)){
   const box=node('article','',out);node('h3',o.ingredient+' · '+o.store,box);node('p',o.name+' · '+o.amount+' '+o.basis,box);
   node('strong',euro(o.price)+' · '+euro(o.price/o.amount)+'/'+o.basis,box);
   node('p',o.purchasedOn+' · '+o.region+' · '+o.postal,box);
   const link=node('a','Observación original',box);link.href='https://prices.openfoodfacts.org/api/v1/prices/'+o.id;link.target='_blank';link.rel='noopener noreferrer';
  }
  prev.disabled=page<=1;next.disabled=page>=pages;pageLabel.textContent='Página '+page+' de '+pages;
 }
 for(const el of [q,store,region,age])el.addEventListener(el===q?'input':'change',()=>{page=1;render()});
 prev.onclick=()=>{page--;render()};next.onclick=()=>{page++;render()};
 return (async()=>{try{
  const res=await fetcher('./data/open-prices/observations.json',{cache:'no-store',credentials:'omit'});
  if(!res.ok)throw Error('HTTP');const d=await res.json();
  if(d.schema!==1||d.attribution?.license!=='ODbL-1.0'||!Array.isArray(d.observations))throw Error('schema');
  rows=d.observations.filter(validObservation);
  for(const [el,field] of [[store,'store'],[region,'region']])for(const v of [...new Set(rows.map(o=>o[field]))].sort((a,b)=>a.localeCompare(b,'es'))){const opt=node('option',v,el);opt.value=v;}
  loaded=true;render();
 }catch{status.textContent='No se ha podido cargar el histórico abierto. No afecta al catálogo de ofertas.';prev.disabled=next.disabled=true;}})();
}
