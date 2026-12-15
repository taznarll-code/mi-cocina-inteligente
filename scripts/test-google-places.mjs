import assert from 'node:assert/strict';
import {googleNearby} from '../worker/google-places.mjs';
let calls=0;
const options={apiKey:'test-only',fetcher:async(url,init)=>{calls++;assert.equal(url,'https://places.googleapis.com/v1/places:searchNearby');assert.equal(init.headers['X-Goog-Api-Key'],'test-only');assert.equal(init.headers['X-Goog-FieldMask'],'places.id,places.displayName,places.formattedAddress,places.location');const body=JSON.parse(init.body);assert.deepEqual(body.locationRestriction.circle.center,{latitude:39.571,longitude:2.651});assert.equal(body.locationRestriction.circle.radius,5000);assert.equal(body.maxResultCount,20);return Response.json({places:[{id:'p1',displayName:{text:'Test shop'},location:{latitude:39.57,longitude:2.65}}]});}};
assert.equal((await googleNearby(39.57123,2.65123,5,{})).status,'not_configured');
assert.equal((await googleNearby(91,2,5,options)).status,'invalid_request');assert.equal(calls,0);
const r=await googleNearby(39.57123,2.65123,5,options);assert.equal(r.status,'ok');assert.equal(r.places.length,1);assert.equal(r.complete,false);assert.equal(calls,1);
for(const [code,status] of [[429,'rate_limited'],[403,'not_authorized'],[500,'provider_error']])assert.equal((await googleNearby(39,2,5,{apiKey:'test',fetcher:async()=>new Response(null,{status:code})})).status,status);
assert.equal((await googleNearby(39,2,5,{apiKey:'test',fetcher:async()=>Response.json({})})).places.length,0);
console.log('PASS: isolated Google Places adapter, bounds, field mask and error states (mock)');

let redirects=0;
assert.equal((await googleNearby(39,2,5,{apiKey:'test',fetcher:async(url,opts)=>{redirects++;assert.equal(opts.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://other.example'}})}})).status,'provider_error');assert.equal(redirects,1);
