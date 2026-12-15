import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';
const request=(method='GET')=>new Request('https://example.test/api/advertising/status',{method});
for(const flag of [undefined,'false','true','invalid']){
 const response=await worker.fetch(request(),{ADVERTISING_ENABLED:flag});
 assert.equal(response.status,200);
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await response.json(),{enabled:false,requested:flag==='true',status:'disabled_pending_approval'});
}
const response=await worker.fetch(request('POST'),{ADVERTISING_ENABLED:'true'});
assert.equal(response.status,405);
assert.equal(response.headers.get('Allow'),'GET');
console.log('PASS: advertising status cannot enable ads, even when requested');
