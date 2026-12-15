import assert from 'node:assert/strict';
import {normalizeAddress,osmCandidate,matchBranch,collectBranchCandidates} from './market-branch-match.mjs';
const b={id:'a',store:'Lidl',address:'Calle Aragón 42',postal:'07005'};
const e={type:'node',id:1,lat:39.57,lon:2.66,tags:{brand:'Lidl','addr:street':'Carrer Aragó','addr:housenumber':'42','addr:postcode':'07005'}};
const c=osmCandidate(e);
assert.equal(normalizeAddress('C/ Aragón, 42'),'aragon 42');
// Different street-language spellings are not silently equated.
assert.equal(matchBranch(b,[c]).status,'no_match');
const exact={...c,address:'Carrer Aragón 42'};
assert.equal(matchBranch(b,[exact]).status,'review_candidate');
assert.equal(matchBranch(b,[exact,{...exact,osmId:'osm:way:2'}]).status,'ambiguous');
assert.equal(matchBranch(b,[exact,exact]).status,'review_candidate');
assert.equal(matchBranch({...b,postal:null},[exact]).status,'review_missing_postal');
assert.equal(matchBranch({...b,postal:null},[exact,{...exact,osmId:'osm:way:2'}]).status,'ambiguous');
assert.equal(matchBranch({...b,coordinates:{lat:1,lon:2}},[exact]).status,'preserved');
assert.equal(matchBranch(b,[{...exact,postal:'07006'}]).status,'no_match');
assert.equal(matchBranch(b,[{...exact,brand:'Aldi'}]).status,'no_match');
assert.equal(osmCandidate({...e,lat:NaN}),null);
assert.equal((await collectBranchCandidates([b],{fetcher:async()=>({ok:true,json:async()=>({elements:[e]})})}))[0].status,'no_match');
await assert.rejects(collectBranchCandidates([b],{fetcher:async()=>({ok:false,status:429})}));
await assert.rejects(collectBranchCandidates([b],{fetcher:async()=>({ok:true,json:async()=>({elements:[],remark:'timeout'})})}));
console.log('PASS: conservative branch matching, preservation, ambiguity and network failure');

let attempts=0;
const fallback=await collectBranchCandidates([b],{fetcher:async()=>++attempts===1?{ok:false,status:503}:{ok:true,json:async()=>({elements:[e]})}});
assert.equal(attempts,2);assert.equal(fallback[0].status,'no_match');
