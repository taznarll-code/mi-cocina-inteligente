import assert from 'node:assert/strict';
import {reviewCandidate,candidateForManualQueue} from './market-candidate-review.mjs';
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
