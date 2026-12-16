import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.mjs';
const register=JSON.parse(readFileSync(new URL('../docs/privacy-processing-register.json',import.meta.url),'utf8'));
const required=['controller_identity','controller_contact','lawful_bases','retention','processors_transfers','rights_workflow','consent_and_withdrawal','legal_review'];
assert.equal(register.schema,1);
for(const key of required)assert.equal(typeof register.advertising.requirements[key],'boolean',key);
assert.equal(register.advertising.approved,false,'Advertising approval requires a separate reviewed implementation');
assert.equal(register.status,'draft_internal');
assert.equal(register.rights.account_deletion,'pending');
for(const flag of [undefined,'false','true','invalid']){
 const res=await worker.fetch(new Request('https://example.test/api/advertising/status'),{ADVERTISING_ENABLED:flag});
 assert.equal(res.status,200);
 assert.equal((await res.json()).enabled,false);
}
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(!/https?:\\/\\/pagead2\\.googlesyndication\\.com\\/pagead\\/js\\/adsbygoogle\\.js/i.test(html),'Unexpected advertising script');
console.log('PASS: internal privacy register and disabled advertising invariant');
