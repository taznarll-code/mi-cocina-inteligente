// Evidence integrity and exact linkage. This does not establish that a document is truthful.
import {createHash} from 'node:crypto';
import {officialUrl} from './market-branch-flyers.mjs';
export const evidenceDigest=text=>createHash('sha256').update(text,'utf8').digest('hex');
export function verifyPriceEvidence(o,e,branch){
 if(!o||!e||!branch||!officialUrl(e.source,branch.store)||e.source!==o.source||e.branchId!==branch.id||e.branchId!==o.branchId||e.store!==branch.store)return false;
 if(typeof e.excerpt!=='string'||e.excerpt.length<20||e.excerpt.length>16000||e.sha256!==evidenceDigest(e.excerpt))return false;
 if(e.reviewedAt!==o.reviewedAt||e.reviewedBy!==o.reviewedBy||e.checked!==o.checked)return false;
 if(e.validFrom!==o.validFrom||e.validUntil!==o.validUntil||e.ingredient!==o.ingredient||e.description!==o.description||e.amount!==o.amount||e.basis!==o.basis||e.price!==o.price||e.currency!==o.currency)return false;
 if(e.scopeEvidence!==o.scopeEvidence||e.conditionsEvidence!==o.conditionsEvidence||e.conditional!==false||e.conditionsConfirmed!==true)return false;
 if(!e.excerpt.includes(e.scopeEvidence)||!e.excerpt.includes(e.conditionsEvidence))return false;
 if(typeof e.locator!=='string'||!e.locator.trim())return false;
 return true;
}

 // Store the evidence in the same atomic JSON transaction as its observation.
export function attachPriceEvidence(observations,evidence,branches){
 if(!Array.isArray(observations)||!Array.isArray(evidence))throw Error('Missing evidence');
 return observations.map(o=>{
  const branch=branches.find(b=>b.id===o.branchId);
  const matches=evidence.filter(e=>verifyPriceEvidence(o,e,branch));
  if(matches.length!==1)throw Error('Missing or ambiguous reviewed evidence: '+o.branchId+' / '+o.ingredient);
  return {...o,evidence:matches[0]};
 });
}
export function auditPriceEvidence(observations,branches){
 return observations.map((o,i)=>({index:i,valid:verifyPriceEvidence(o,o.evidence,branches.find(b=>b.id===o.branchId))})).filter(x=>!x.valid);
}
