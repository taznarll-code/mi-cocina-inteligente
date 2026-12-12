import assert from 'node:assert/strict';
import {roadMatrix,roadTrip} from './market-road-routing.mjs';
const m=roadMatrix({distances:[[0,1000,4000],[2000,0,500],[3000,6000,0]],durations:[[0,100,400],[200,0,50],[300,600,0]]},3);
assert.deepEqual(roadTrip(m,[1]),{km:3,seconds:300,order:[1]});
assert.deepEqual(roadTrip(m,[2,1]),{km:4.5,seconds:450,order:[1,2]});
assert.equal(roadMatrix({distances:[[0,-1],[1,0]],durations:[[0,1],[1,0]]},2),null);
const blocked=roadMatrix({distances:[[0,null],[1,0]],durations:[[0,null],[1,0]]},2);
assert.equal(roadTrip(blocked,[1]),null);
assert.equal(roadTrip(m,[1,1]),null);
console.log('road routing tests passed');

const n=6;
const distances=Array.from({length:n},(_,a)=>Array.from({length:n},(_,b)=>a===b?0:b===(a+1)%n?1000:9000));
const durations=distances.map(r=>r.map(d=>d/10));
const five=roadMatrix({distances,durations},n);
for(const k of [3,4,5]){
 const ids=Array.from({length:k},(_,i)=>k-i);
 const trip=roadTrip(five,ids);
 assert.deepEqual(trip.order,ids.slice().reverse());
 assert.equal(trip.km,k===5?6:k+9);
}
assert.deepEqual(roadTrip(five,[5,3,1,4,2]),{km:6,seconds:600,order:[1,2,3,4,5]});
const disconnected=distances.map(r=>r.slice());for(let i=1;i<n;i++)disconnected[i][0]=null;
assert.equal(roadTrip(roadMatrix({distances:disconnected,durations},n),[1,2,3,4,5]),null);
const equal=roadMatrix({distances:Array.from({length:3},()=>[1000,1000,1000]),durations:[[0,100,1],[1,0,100],[100,1,0]]},3);
assert.deepEqual(roadTrip(equal,[1,2]),{km:3,seconds:3,order:[2,1]});
assert.equal(roadTrip({km:[],seconds:[]},[1]),null);
assert.equal(roadTrip(five,[1,2,3,4,5,6]),null);
console.log('PASS: three to five stops, directed roads, return leg, disconnected routes and time tie-break');
