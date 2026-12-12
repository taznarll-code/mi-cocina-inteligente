import assert from 'node:assert/strict';
import {verifyPriceEvidence as verify,evidenceDigest,attachPriceEvidence,auditPriceEvidence} from './market-price-evidence.mjs';
const branch={id:'a',store:'Aldi'};
const o={branchId:'a',store:'Aldi',source:'https://www.aldi.es/ofertas.html',reviewedAt:'2026-12-12',reviewedBy:'reviewer',checked:'2026-12-12',validFrom:'2026-12-12',validUntil:'2026-12-13',ingredient:'Ajo',description:'Ajo 500 g',amount:.5,basis:'kg',price:2,currency:'EUR',scopeEvidence:'Sucursal A exclusivamente',conditionsEvidence:'Precio sin condiciones adicionales',conditional:false,conditionsConfirmed:true};
const excerpt='Sucursal A exclusivamente. Ajo 500 g 2 EUR. Precio sin condiciones adicionales';
const e={...o,excerpt,sha256:evidenceDigest(excerpt),locator:'página 2'};
assert.equal(verify(o,e,branch),true);
for(const patch of [{price:3},{branchId:'b'},{sha256:'bad'},{excerpt:excerpt+' edit'},{conditionsConfirmed:false},{locator:''},{validUntil:'2026-12-14'},{reviewedBy:'other'},{source:'https://example.org/'}])assert.equal(verify(o,{...e,...patch},branch),false);
assert.equal(verify(o,{...e,excerpt:'Un texto que no contiene las evidencias',sha256:evidenceDigest('Un texto que no contiene las evidencias')},branch),false);
console.log('price evidence tests passed');

const archived=attachPriceEvidence([o],[e],[branch]);
assert.deepEqual(archived[0].evidence,e);
assert.equal(auditPriceEvidence(archived,[branch]).length,0);
assert.equal(auditPriceEvidence([o],[branch]).length,1);
assert.equal(auditPriceEvidence([{...archived[0],price:3}],[branch]).length,1);
assert.throws(()=>attachPriceEvidence([o],[],[branch]));
assert.throws(()=>attachPriceEvidence([o],[e,e],[branch]));
