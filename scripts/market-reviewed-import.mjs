// Import only explicitly reviewed branch observations. Never import raw extraction candidates.
import {validateBranchPrice} from './market-branch-prices.mjs';
const identity=o=>JSON.stringify([o.branchId,o.ingredient,o.description,o.basis,o.amount,o.validFrom,o.validUntil]);
const signature=o=>JSON.stringify([o.price,o.currency,o.source,o.checked,o.scopeEvidence,o.conditionsEvidence]);
export function mergeReviewedBranchPrices(existing,incoming,branches,today){
 if(!Array.isArray(existing)||!Array.isArray(incoming)||!Array.isArray(branches))throw Error('Invalid inputs');
 const accepted=[],rejected=[],duplicates=[],rows=new Map();
 for(const o of existing){if(!validateBranchPrice(o,branches,today))throw Error('Invalid existing observation');const k=identity(o);if(rows.has(k)&&signature(rows.get(k))!==signature(o))throw Error('Existing conflicting observations');rows.set(k,o);}
 const groups=new Map();
 for(const o of incoming){
  if(!o||!validateBranchPrice(o,branches,today)||o.validFrom>today||o.validUntil<today||o.conditionsConfirmed!==true||o.conditional!==false||typeof o.conditionsEvidence!=='string'||o.conditionsEvidence.trim().length<10||typeof o.reviewedBy!=='string'||!o.reviewedBy.trim()||o.reviewedAt!==today){rejected.push({observation:o,reason:'missing_review_or_current_evidence'});continue;}
  const k=identity(o);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(o);
 }
 for(const [k,g] of groups){
  const prior=rows.get(k);
  // Reject conflicting prices even when validity intervals differ.
  const overlaps=o=>[...rows.values(),...incoming.filter(x=>x&&validateBranchPrice(x,branches,today))].some(x=>x!==o&&x.branchId===o.branchId&&x.ingredient===o.ingredient&&x.description===o.description&&x.basis===o.basis&&x.amount===o.amount&&x.validFrom<=o.validUntil&&o.validFrom<=x.validUntil&&x.price!==o.price);
  if(new Set(g.map(signature)).size>1||(prior&&signature(prior)!==signature(g[0]))||overlaps(g[0])){rejected.push(...g.map(observation=>({observation,reason:'conflicting_observations'})));continue;}
  if(prior){duplicates.push(...g);continue;}
  rows.set(k,g[0]);accepted.push(g[0]);duplicates.push(...g.slice(1));
 }
 return {observations:[...rows.values()],accepted,rejected,duplicates};
}
