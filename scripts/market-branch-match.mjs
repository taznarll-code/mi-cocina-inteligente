// Strict address matching; results are review candidates, never automatic price confirmation.
export function normalizeAddress(value){
 return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^\s*(?:carrer(?: de| del| d')?|calle|c\s*\/|c\.|avinguda(?: de)?|avenida|avda\.?|av\.)\s*/,'').replace(/[^a-z0-9]+/g,' ').trim();
}
export function osmCandidate(e){
 const t=e.tags||{},lat=e.lat??e.center?.lat,lon=e.lon??e.center?.lon;
 if(!['node','way','relation'].includes(e.type)||!Number.isSafeInteger(e.id)||e.id<=0||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 return {osmId:'osm:'+e.type+':'+e.id,lat,lon,brand:t.brand||t.name||'',address:[t['addr:street'],t['addr:housenumber']].filter(Boolean).join(' '),postal:t['addr:postcode']||'',source:'https://www.openstreetmap.org/'+e.type+'/'+e.id};
}
export function matchBranch(branch,items){
 if(branch.osmId||branch.coordinates)return {status:'preserved',id:branch.id};
 const addr=normalizeAddress(branch.address);
 if(!addr||!/\d/.test(addr)|| (branch.postal&&!/^\d{5}$/.test(branch.postal)))return {status:'missing_address_evidence',id:branch.id};
 const brand=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const key=brand(branch.store);
 const matches=[...new Map(items.filter(Boolean).filter(x=>brand(x.brand)===key&&(!branch.postal||x.postal===branch.postal)&&normalizeAddress(x.address)===addr).map(x=>[x.osmId,x])).values()];
 return {id:branch.id,status:matches.length===1?(branch.postal?'review_candidate':'review_missing_postal'):matches.length?'ambiguous':'no_match',candidates:matches};
}
export async function collectBranchCandidates(branches,{fetcher=fetch}={}){
 // One public-area query; no user location or personal information is transmitted.
 const query='[out:json][timeout:25];nwr["shop"="supermarket"](39.45,2.50,39.75,2.90);out center 2000;';
 const diagnostics=[];
 for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter']){
  try{
   const response=await fetcher(endpoint,{method:'POST',body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(35000),redirect:'manual'});
   if(!response.ok){diagnostics.push(new URL(endpoint).hostname+': HTTP '+response.status);continue;}
   const data=await response.json();
   if(!Array.isArray(data.elements)||data.remark||data.elements.length>=2000){diagnostics.push(new URL(endpoint).hostname+': incomplete response');continue;}
   const items=data.elements.map(osmCandidate).filter(Boolean);
   return branches.map(b=>matchBranch(b,items));
  }catch(e){diagnostics.push(new URL(endpoint).hostname+': '+(e?.name||'Error'));}
 }
 throw Error('No complete Overpass response; '+diagnostics.join('; '));
}
