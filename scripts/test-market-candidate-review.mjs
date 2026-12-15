import assert from 'node:assert/strict';
import {reviewCandidate,candidateForManualQueue,rankManualCandidates,contrastManualCandidates} from './market-candidate-review.mjs';
const today='2026-12-12', targets=new Set([JSON.stringify(['Ajo','kg'])]);
const good={ingredient:'Ajo',basis:'kg',name:'Ajo 500 g',amount:.5,price:2,currency:'EUR',formatStatus:'inferred_from_name',declaredValidUntil:today,observedAt:today+'T12:00:00Z',store:'Alcampo',sourceType:'official',source:'https://www.compraonline.alcampo.es/',region:'Mallorca',conditionsConfirmed:true,territoryEvidenceConfirmed:true};
const review=x=>reviewCandidate({...good,...x},today,targets);
assert.equal(review({}).reviewStatus,'eligible_for_manual_confirmation');
for(const [patch,reason] of [[{declaredValidUntil:'2026-02-30'},'validity_unconfirmed_or_expired'],[{declaredValidFrom:'2026-12-13'},'future_or_invalid_start'],[{name:'Ajo 500 g 3x2'},'conditional_promotion'],[{description:'Solo con tarjeta'},'conditional_promotion'],[{conditionsConfirmed:false},'conditions_unconfirmed'],[{territoryEvidenceConfirmed:false},'territory_evidence_unconfirmed'],[{region:null},'regional_availability_unconfirmed'],[{observedAt:'2026-12-11T12:00:00Z'},'observation_not_current'],[{formatStatus:'conflicting_size'},'invalid_or_unknown_format'],[{source:'http://example.org'},'invalid_source']])assert.ok(review(patch).reviewReasons.includes(reason),reason);
console.log('candidate review tests passed');

for(const sourceType of ['official','official_flyer','official_promo_image'])assert.equal(candidateForManualQueue({...good,sourceType},targets),true);
for(const patch of [{sourceType:'third_party'},{amount:0},{price:NaN},{basis:'unidad'},{ingredient:'Otro'},{store:null}])assert.equal(candidateForManualQueue({...good,...patch},targets),false);
assert.ok(review({sourceType:'official_flyer'}).reviewReasons.includes('source_requires_review'));
assert.ok(review({sourceType:'official_promo_image'}).reviewReasons.includes('source_requires_review'));
console.log('PASS: official flyer and OCR manual review queue, no automatic approval');

const rows=[{...good,ingredient:'Ajo',recipesAffected:100,reviewReasons:[],conflict:false},{...good,ingredient:'Arroz',recipesAffected:10,reviewReasons:['conditions_unconfirmed'],conflict:false},{...good,ingredient:'Arroz',recipesAffected:999,reviewReasons:[],conflict:true}];
const ranked=rankManualCandidates(rows,[{ingredient:'Ajo',basis:'kg',currentStores:['Aldi']},{ingredient:'Arroz',basis:'kg',currentStores:[]}],today);
assert.equal(ranked[0].ingredient,'Arroz');assert.equal(ranked[0].coverageGap,true);assert.equal(ranked[2].conflict,true);
assert.deepEqual(ranked[0].reviewReasons,['conditions_unconfirmed']);
console.log('PASS: prioritize uncovered ingredients without waiving review');

const base={...good,reviewReasons:['conditions_unconfirmed'],conflict:false};
const peer={...base,source:'https://example.org/product'};
assert.equal(contrastManualCandidates([base],[peer],today)[0].crossSource.status,'agreement_review');
assert.equal(contrastManualCandidates([base],[{...peer,price:3}],today)[0].conflict,true);
for(const patch of [{amount:1},{region:'Madrid'},{store:'Aldi'},{declaredValidUntil:'2026-12-11'},{observedAt:'2026-12-11T12:00:00Z'},{source:'https://www.compraonline.alcampo.es/other'}])assert.equal(contrastManualCandidates([base],[{...peer,...patch}],today)[0].crossSource.status,'no_comparable_source');
assert.deepEqual(contrastManualCandidates([base],[peer],today)[0].reviewReasons,base.reviewReasons);
console.log('PASS: cross-source agreement is not publication approval');

const {promotionTiming}=await import('./market-candidate-review.mjs');
for(const [from,until,status] of [['2026-12-10','2026-12-12','current'],['2026-12-13','2026-12-20','future'],['2026-12-01','2026-12-11','expired'],['2026-12-20','2026-12-13','invalid'],[null,'2026-12-20','end_date_only']])assert.deepEqual(promotionTiming({declaredValidFrom:from,declaredValidUntil:until},today),{status,evidence:'declared'});
assert.equal(promotionTiming({},today).status,'unknown');
assert.equal(promotionTiming({declaredValidUntil:'2026-02-30'},today).status,'invalid');
const hintReview=review({declaredValidUntil:null,validityHint:{from:'2026-12-10',until:'2026-12-20',scope:'page_hint_only'}});
assert.deepEqual(hintReview.promotionTiming,{status:'current',evidence:'page_hint_only'});
assert.ok(hintReview.reviewReasons.includes('validity_unconfirmed_or_expired'));
assert.equal(hintReview.reviewStatus,'needs_review');

const {groupManualObservations}=await import('./market-candidate-review.mjs');
const freq=new Map([[JSON.stringify(['Ajo','kg']),100]]);
const duplicate=groupManualObservations([base,{...base}],freq)[0];
assert.equal(duplicate.observationCount,2);
assert.equal(duplicate.observationVariants.length,1);
assert.equal(duplicate.conflict,false);
assert.equal(duplicate.recipesAffected,100);
const differing=groupManualObservations([base,{...base,price:3}],freq)[0];
assert.equal(differing.conflict,true);
assert.deepEqual(differing.observationVariants.map(x=>x.price),[2,3]);
assert.ok(differing.reviewReasons.includes('conflicting_observations'));
const differingHint=groupManualObservations([base,{...base,validityHint:{from:'2026-12-10',until:'2026-12-20',scope:'page_hint_only'}}],freq)[0];
assert.equal(differingHint.conflict,true);
assert.equal(differingHint.reviewStatus,'manual_confirmation_required');
assert.equal(groupManualObservations([base,{...base,source:'https://example.org/other'}],freq).length,2);

const {commercialEvidence}=await import('./market-candidate-review.mjs');
const completeEvidence=commercialEvidence(review({}),today);
assert.equal(completeEvidence.completed,6);
assert.equal(completeEvidence.publicationAuthorized,false);
assert.equal(completeEvidence.status,'complete_for_review');
assert.equal(commercialEvidence(review({region:null,territoryEvidenceConfirmed:false}),today).checks.territory,false);
assert.equal(commercialEvidence(hintReview,today).checks.validity,false);
assert.equal(commercialEvidence({...review({}),conflict:true},today).status,'conflicting');
assert.equal(commercialEvidence(review({name:'Ajo 500 g 3x2'}),today).checks.conditions,false);
assert.equal(ranked[0].commercialEvidence.publicationAuthorized,false);
