// Conservative review gate; never authorizes publication.
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function promotionTiming(c,today){
 if(!date(today))return {status:'unknown',evidence:'none'};
 const classify=(from,until)=>{if(!date(until)||(from!=null&&(!date(from)||from>until)))return 'invalid';if(until<today)return 'expired';if(from&&from>today)return 'future';return from?'current':'end_date_only';};
 if(c.declaredValidUntil!=null||c.declaredValidFrom!=null)return {status:classify(c.declaredValidFrom,c.declaredValidUntil),evidence:'declared'};
 if(c.validityHint?.scope==='page_hint_only')return {status:classify(c.validityHint.from,c.validityHint.until),evidence:'page_hint_only'};
 return {status:'unknown',evidence:'none'};
}
export function reviewCandidate(c,today,targetKeys){
 const reasons=[];
 if(!targetKeys.has(JSON.stringify([c.ingredient,c.basis])))reasons.push('ingredient_or_basis_unmatched');
 if(!['kg','l','unidad'].includes(c.basis)||!Number.isFinite(c.amount)||c.amount<=0||!Number.isFinite(c.price)||c.price<=0||c.currency!=='EUR'||(c.basis==='unidad'&&!Number.isInteger(c.amount))||!['inferred_from_name','explicit_schema_size'].includes(c.formatStatus))reasons.push('invalid_or_unknown_format');
 if(!date(today)||!date(c.declaredValidUntil)||c.declaredValidUntil<today)reasons.push('validity_unconfirmed_or_expired');
 if(c.declaredValidFrom&&(!date(c.declaredValidFrom)||c.declaredValidFrom>today||c.declaredValidFrom>c.declaredValidUntil))reasons.push('future_or_invalid_start');
 const observed=typeof c.observedAt==='string'?c.observedAt.slice(0,10):null;
 if(!date(observed)||observed!==today||!Number.isFinite(Date.parse(c.observedAt)))reasons.push('observation_not_current');
 if(!c.store)reasons.push('store_unconfirmed');
 if(c.sourceType!=='official')reasons.push('source_requires_review');
 try{const u=new URL(c.source);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch{reasons.push('invalid_source');}
 if(c.region!=='Mallorca')reasons.push('regional_availability_unconfirmed');
 const text=[c.name,c.description,c.promotion,c.conditions].filter(x=>typeof x==='string').join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/\b(?:2\s*x\s*1|3\s*x\s*2|segunda\s+unidad|2[ªa]\s+unidad|tarjeta|club|cupon|fidelizacion|socio|compra\s+minima|a\s+partir\s+de|llevando|solo\s+online|descuento\s+en\s+cheque)\b/i.test(text)||c.conditional===true)reasons.push('conditional_promotion');
 if(c.conditionsConfirmed!==true)reasons.push('conditions_unconfirmed');
 if(c.territoryEvidenceConfirmed!==true)reasons.push('territory_evidence_unconfirmed');
 return {...c,promotionTiming:promotionTiming(c,today),reviewReasons:reasons,reviewStatus:reasons.length?'needs_review':'eligible_for_manual_confirmation'};
}

// Official flyer/OCR observations enter the manual queue, never automatic publication.
export function candidateForManualQueue(c,targetKeys){
 return ['official','official_flyer','official_promo_image'].includes(c.sourceType)&&!!c.store&&c.currency==='EUR'&&['kg','l','unidad'].includes(c.basis)&&Number.isFinite(c.amount)&&c.amount>0&&Number.isFinite(c.price)&&c.price>0&&targetKeys.has(JSON.stringify([c.ingredient,c.basis]))&&['inferred_from_name','explicit_schema_size'].includes(c.formatStatus)&&(c.basis!=='unidad'||Number.isInteger(c.amount));
}

// Review gaps first; priority is not authorization to publish.
export function rankManualCandidates(rows,targets,today){
 const missing=new Set(targets.filter(t=>!t.currentStores?.length).map(t=>JSON.stringify([t.ingredient,t.basis])));
 const key=c=>JSON.stringify([c.ingredient,c.basis]);
 const dated=c=>date(c.declaredValidUntil)&&c.declaredValidUntil>=today&&(!c.declaredValidFrom||(date(c.declaredValidFrom)&&c.declaredValidFrom<=today));
 return rows.map(c=>({...c,coverageGap:missing.has(key(c)),datedCandidate:dated(c),commercialEvidence:commercialEvidence(c,today)})).sort((a,b)=>Number(a.conflict)-Number(b.conflict)||Number(b.coverageGap)-Number(a.coverageGap)||Number(b.datedCandidate)-Number(a.datedCandidate)||(b.recipesAffected||0)-(a.recipesAffected||0)||a.reviewReasons.length-b.reviewReasons.length);
}

// Explain evidence completeness, not a probability of price accuracy.
export function commercialEvidence(c,today){
 const reasons=new Set(c.reviewReasons||[]);
 const timing=promotionTiming(c,today);
 const checks={
  source:['official','official_flyer','official_promo_image'].includes(c.sourceType)&&!reasons.has('invalid_source'),
  format:!!c.ingredient&&['kg','l','unidad'].includes(c.basis)&&Number.isFinite(c.amount)&&c.amount>0&&Number.isFinite(c.price)&&c.price>0&&c.currency==='EUR'&&!reasons.has('invalid_or_unknown_format')&&!reasons.has('ingredient_or_basis_unmatched'),
  observation:date(today)&&String(c.observedAt||'').slice(0,10)===today&&!reasons.has('observation_not_current'),
  validity:timing.evidence==='declared'&&['current','end_date_only'].includes(timing.status),
  territory:c.region==='Mallorca'&&c.territoryEvidenceConfirmed===true,
  conditions:c.conditionsConfirmed===true&&!reasons.has('conditional_promotion')&&c.conditional!==true
 };
 const completed=Object.values(checks).filter(Boolean).length;
 return {completed,total:6,checks,status:c.conflict?'conflicting':completed===6?'complete_for_review':'incomplete',publicationAuthorized:false};
}

// Cross-source agreement is a review hint, not proof of price or availability.
export function contrastManualCandidates(rows,observations,today){
 const norm=v=>String(v||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
 const host=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.hostname.replace(/^www\./,''):''}catch{return ''}};
 const key=c=>JSON.stringify([norm(c.store),norm(c.name),norm(c.ingredient),c.basis,c.amount,norm(c.region),c.declaredValidFrom||null,c.declaredValidUntil||null]);
 const groups=new Map();
 for(const c of observations){if(!host(c.source)||!c.store||!c.name||!c.ingredient||!Number.isFinite(c.amount)||c.amount<=0||!Number.isFinite(c.price)||c.price<=0||c.currency!=='EUR'||String(c.observedAt||'').slice(0,10)!==today||!date(c.declaredValidUntil)||c.declaredValidUntil<today||(c.declaredValidFrom&&(!date(c.declaredValidFrom)||c.declaredValidFrom>today)))continue;const k=key(c);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c)}
 return rows.map(c=>{const peers=(groups.get(key(c))||[]).filter(p=>host(p.source)!==host(c.source));const matches=peers.filter(p=>Math.round(p.price*100)===Math.round(c.price*100)),differences=peers.filter(p=>Math.round(p.price*100)!==Math.round(c.price*100));return {...c,crossSource:{matchingHosts:[...new Set(matches.map(p=>host(p.source)))],differentPriceHosts:[...new Set(differences.map(p=>host(p.source)))],status:differences.length?'price_difference_review':matches.length?'agreement_review':'no_comparable_source'},conflict:!!c.conflict||differences.length>0,reviewReasons:[...new Set([...c.reviewReasons,...(differences.length?['cross_source_price_difference']:[])])]}});
}

 // Consolidate identical observations without hiding conflicting price or date evidence.
 export function groupManualObservations(rows,frequency){
  const groups=new Map();
  for(const c of rows){
   const id=JSON.stringify([c.store,c.source,c.name,c.amount,c.basis,c.ingredient]);
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push(c);
  }
  return [...groups.values()].map(group=>{
   const c=group[0];
   const signature=x=>JSON.stringify([x.price,x.declaredValidUntil??null,x.declaredValidFrom??null,x.region??null,x.validityHint?.from??null,x.validityHint?.until??null,x.validityHint?.scope??null]);
   const variants=new Map();
   for(const x of group){const key=signature(x);if(!variants.has(key))variants.set(key,{price:x.price,declaredValidFrom:x.declaredValidFrom??null,declaredValidUntil:x.declaredValidUntil??null,region:x.region??null,validityHint:x.validityHint??null,count:0});variants.get(key).count++;}
   const conflict=variants.size>1||group.some(x=>x.conflict===true);
   return {...c,observationCount:group.length,observationVariants:[...variants.values()],recipesAffected:frequency.get(JSON.stringify([c.ingredient,c.basis]))||0,conflict,reviewReasons:[...new Set([...group.flatMap(x=>x.reviewReasons||[]),...(conflict?['conflicting_observations']:[])])],reviewStatus:'manual_confirmation_required'};
  });
 }
