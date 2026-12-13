// Conservative review gate; never authorizes publication.
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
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
 return {...c,reviewReasons:reasons,reviewStatus:reasons.length?'needs_review':'eligible_for_manual_confirmation'};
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
 return rows.map(c=>({...c,coverageGap:missing.has(key(c)),datedCandidate:dated(c)})).sort((a,b)=>Number(a.conflict)-Number(b.conflict)||Number(b.coverageGap)-Number(a.coverageGap)||Number(b.datedCandidate)-Number(a.datedCandidate)||(b.recipesAffected||0)-(a.recipesAffected||0)||a.reviewReasons.length-b.reviewReasons.length);
}
