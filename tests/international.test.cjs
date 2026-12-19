const assert=require("node:assert/strict");
const i=require("../international.js");
for(const l of ["es","de","en","fr"]){assert.equal(i.language(l+"-XX"),l);for(const k of ["language","market","pantry","recipes","shopping","stores","settings","unverified"])assert.notEqual(i.translate(l,k),k);}
assert.equal(i.language("it"),"es");
assert.equal(i.market("de"),"DE");
assert.equal(i.market("FR"),null);
assert.equal(i.markets.DE.pilot,"Bonn");
assert.equal(i.markets.DE.chains.length,8);
assert.equal(i.priceAllowed({country:"ES",localAvailabilityConfirmed:true},"DE"),false);
assert.equal(i.priceAllowed({country:"DE",localAvailabilityConfirmed:false},"DE"),false);
assert.equal(i.priceAllowed({country:"DE",localAvailabilityConfirmed:true},"DE"),true);
assert.equal(i.priceAllowed({},null),false);
console.log("International foundation checks passed");

const memory=new Map();
const storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
assert.deepEqual(i.readPreferences(storage,"de-DE"),{language:"de",market:null});
assert.equal(i.savePreferences(storage,{language:"es",market:"DE"}),true);
assert.deepEqual(i.readPreferences(storage,"fr-FR"),{language:"es",market:"DE"});
assert.equal(i.savePreferences(storage,{language:"fr",market:"ES"}),true);
assert.deepEqual(i.readPreferences(storage,"de-DE"),{language:"fr",market:"ES"});
assert.deepEqual(i.readPreferences({getItem:()=>"{broken"},"en-GB"),{language:"en",market:null});
assert.equal(i.savePreferences({setItem(){throw Error("blocked")}},{language:"de",market:"DE"}),false);
console.log("Preference persistence checks passed");

for(const lang of i.languages){
 for(const tab of ["inicio","despensa","escaner","recetas","compra","perfil","ajustes"]){
  assert.equal(typeof i.navigationLabel(lang,tab),"string");
  assert.ok(i.navigationLabel(lang,tab).length>0);
 }
}
assert.equal(i.navigationLabel("de-DE","compra"),"Einkauf");
assert.equal(i.navigationLabel("fr","inicio"),"Accueil");
assert.equal(i.navigationLabel("en","despensa"),"Pantry");
assert.equal(i.navigationLabel("es","unknown"),null);
assert.equal(i.navigationLabel("de","constructor"),null);
console.log("Navigation dictionary checks passed");

for(const [input,expected] of [
 ["ALDI SÜD","ALDI SÜD"],["Aldi Sued",null],["ALDI Nord",null],["REWE City","REWE"],["EDEKA Center","EDEKA"],["Lidl","Lidl"],["Penny Markt","PENNY"],["Netto Marken-Discount","Netto"],["Kaufland Bonn","Kaufland"],["NORMA","Norma"],["Mercadona",null],["Reweird",null]
])assert.equal(i.germanChain({name:input}),expected,input);
assert.equal(i.germanChain({brand:"REWE",name:"Local shop"}),"REWE");
assert.equal(i.germanChain(null),null);
console.log("German supermarket recognition checks passed");

const lat=50.7374,lon=7.0982;
assert.match(i.bonnDiscoveryQuery(lat,lon),/around:3000,50.73740,7.09820/);
assert.throws(()=>i.bonnDiscoveryQuery(39.57,2.65),RangeError);
assert.throws(()=>i.bonnDiscoveryQuery(lat,lon,50001),RangeError);
assert.throws(()=>i.bonnDiscoveryQuery(NaN,lon),RangeError);
const fixture={elements:[
 {type:"node",id:1,lat:50.74,lon:7.10,tags:{name:"REWE City"}},
 {type:"way",id:2,center:{lat,lon},tags:{brand:"Lidl"}},
 {type:"node",id:1,lat:50.74,lon:7.10,tags:{name:"REWE City"}},
 {type:"node",id:3,lat,lon,tags:{name:"Mercadona"}},
 {type:"node",id:4,lat:51,lon:7.1,tags:{name:"REWE"}},
 {type:"node",id:5,lat:NaN,lon,tags:{name:"REWE"}}
]};
const rows=i.bonnDiscoveryResults(fixture,lat,lon);
assert.deepEqual(rows.map(x=>x.chain),["Lidl","REWE"]);
assert.equal(rows[0].distanceKm,0);
assert.ok(rows[1].distanceKm>0&&rows[1].distanceKm<1);
assert.ok(rows.every(x=>x.country==="DE"&&x.price===null&&!i.priceAllowed(x,"DE")));
assert.deepEqual(i.bonnDiscoveryResults(null,lat,lon),[]);
console.log("Bonn geographic discovery checks passed");

(async()=>{
 let calls=0;
 const rows=await i.fetchBonnStores(lat,lon,3000,{fetcher:async(url,options)=>{
  calls++;assert.equal(url,"https://overpass-api.de/api/interpreter");
  assert.equal(options.method,"POST");assert.equal(options.credentials,"omit");
  assert.equal(options.referrerPolicy,"no-referrer");
  assert.match(options.body.get("data"),/around:3000/);
  return {ok:true,json:async()=>fixture};
 }});
 assert.equal(calls,1);assert.equal(rows.length,2);
 await assert.rejects(i.fetchBonnStores(lat,lon,3000,{fetcher:async()=>({ok:false,status:429})}),/429/);
 await assert.rejects(i.fetchBonnStores(lat,lon,3000,{fetcher:async()=>({ok:true,json:async()=>({elements:[],remark:"timeout"})})}),/Incomplete/);
 const controller=new AbortController();controller.abort();
 await assert.rejects(i.fetchBonnStores(lat,lon,3000,{signal:controller.signal,fetcher:async(url,options)=>{assert.equal(options.signal.aborted,true);throw Error("aborted");}}),/aborted/);
 console.log("Overpass transport checks passed");
})().catch(error=>{console.error(error);process.exitCode=1;});

const malformedBonn={elements:[null,undefined,42,{type:"node",id:-1,lat,lon,tags:{name:"REWE"}},{type:"node",id:9,lat:lat+0.02,lon,tags:{name:"Lidl"}}]};
assert.deepEqual(i.bonnDiscoveryResults(malformedBonn,lat,lon,1000),[]);
assert.equal(i.bonnDiscoveryResults(malformedBonn,lat,lon,3000).length,1);
assert.throws(()=>i.bonnDiscoveryResults(fixture,lat,lon,60000),RangeError);
for(const country of ["ES","DE",null]){
 for(const offerCountry of ["ES","DE",undefined]){
  for(const confirmed of [true,false,undefined]){
   assert.equal(i.priceAllowed({country:offerCountry,localAvailabilityConfirmed:confirmed},country),!!country&&offerCountry===country&&confirmed===true);
  }
 }
}
console.log("Malformed discovery and country isolation matrix passed");

// Geographic pilot selection must never infer a market from language.
for(const [lat,lon,expected] of [[39.57,2.65,"ES"],[50.737,7.098,"DE"],[48.8566,2.3522,null],[52.52,13.405,null],[NaN,7.1,null],[null,2.65,null],["39.57",2.65,null]])assert.equal(i.pilotMarket(lat,lon),expected);
console.log("Geographic pilot checks passed");

const germanOffer={country:"DE",localAvailabilityConfirmed:true,chain:"REWE",branchId:"fixture-bonn",name:"Mineralwasser",currency:"EUR",unit:"l",quantity:1.5,priceCents:49,depositCents:25,validFrom:"2026-12-17",validUntil:"2026-12-20",sourceUrl:"https://www.rewe.de/angebote/"};
const allowed=(offer,branch="fixture-bonn",day="2026-12-19")=>i.germanOfferAllowed(offer,branch,day);
assert.equal(allowed(germanOffer),true);
assert.equal(allowed(germanOffer,"fixture-other"),false);
for(const day of ["2026-12-16","2026-12-21","2026-02-30","invalid"])assert.equal(allowed(germanOffer,"fixture-bonn",day),false);
for(const day of ["2026-12-17","2026-12-20"])assert.equal(allowed(germanOffer,"fixture-bonn",day),true);
for(const patch of [{country:"ES"},{localAvailabilityConfirmed:false},{chain:"Mercadona"},{branchId:""},{name:""},{currency:"USD"},{unit:"unknown"},{quantity:0},{quantity:Infinity},{priceCents:0},{priceCents:49.5},{depositCents:undefined},{depositCents:-1},{sourceUrl:"https://rewe.de.example.org/"},{sourceUrl:"http://rewe.de/"},{sourceUrl:"https://user@rewe.de/"},{validFrom:"2026-02-30"}])assert.equal(allowed({...germanOffer,...patch}),false,JSON.stringify(patch));
assert.equal(allowed({...germanOffer,depositCents:0}),true);
console.log("German branch offer validation checks passed");

(async()=>{
 const session=i.createMarketSession(),prefs={language:"de",market:null};
 assert.equal(session.effective(prefs),null);
 const geo=(latitude,longitude,accuracy=50)=>({getCurrentPosition:ok=>ok({coords:{latitude,longitude,accuracy}})});
 assert.equal(await session.detect(geo(39.57,2.65)),"ES");
 assert.equal(session.effective(prefs),"ES");
 assert.equal(session.effective({...prefs,market:"DE"}),"DE");
 assert.equal(await session.detect(geo(50.737,7.098)),"DE");
 assert.equal(await session.detect(geo(48.85,2.35)),null);
 assert.equal(session.effective(prefs),null);
 assert.equal(await session.detect(geo(39.57,2.65,20000)),null);
 assert.equal(await session.detect({getCurrentPosition:(ok,fail)=>fail(Error("denied"))}),null);
 let late;const pending=session.detect({getCurrentPosition:ok=>late=ok});
 session.reset();late({coords:{latitude:39.57,longitude:2.65,accuracy:50}});await pending;
 assert.equal(session.effective(prefs),null);
 console.log("Automatic market session, unknown, denial, accuracy and race checks passed");
})().catch(error=>{console.error(error);process.exitCode=1;});

(async()=>{
 const session=i.createMarketSession();
 const prefs={language:"de",market:null};
 assert.equal(i.pilotMarket(37.436,-2.722),"ES");
 assert.equal(i.pilotArea(37.436,-2.722).id,"caniles-baza");
 assert.equal(i.pilotArea(39.57,2.65).id,"palma");
 assert.equal(i.pilotArea(50.737,7.098).id,"bonn");
 assert.equal(i.pilotArea(48.85,2.35),null);
 await session.detect({getCurrentPosition:ok=>ok({coords:{latitude:37.436,longitude:-2.722,accuracy:25}})});
 assert.equal(session.effective(prefs),"ES");
 assert.equal(session.area().label,"Caniles / Baza (Granada)");
 assert.equal(session.effective({...prefs,market:"DE"}),"DE");
 session.reset();assert.equal(session.area(),null);
 console.log("Caniles / Baza pilot and independent language checks passed");
})().catch(error=>{console.error(error);process.exitCode=1;});

(async()=>{
 assert.deepEqual(i.discoveryPlan(5,true),[5,10,20,30,50]);
 assert.deepEqual(i.discoveryPlan(20,true),[20,30,50]);assert.deepEqual(i.discoveryPlan(30,false),[30]);
 let calls=[];let r=await i.progressiveDiscovery({lookup:async km=>{calls.push(km);return {complete:true,rows:km>=20?[1,2,3]:[1]};},enough:s=>s.rows.length>=3});
 assert.deepEqual(calls,[5,10,20]);assert.equal(r.last.radius,20);
 calls=[];r=await i.progressiveDiscovery({lookup:async km=>{calls.push(km);if(km===10)throw Error("503");return {complete:true,rows:[1]};}});
 assert.deepEqual(calls,[5,10]);assert.equal(r.last.radius,5);assert.equal(r.failedRadius,10);
 calls=[];r=await i.progressiveDiscovery({lookup:async km=>{calls.push(km);return {complete:false,rows:[1]};}});
 assert.deepEqual(calls,[5]);assert.equal(r.incomplete,true);
 calls=[];r=await i.progressiveDiscovery({lookup:async km=>{calls.push(km);return {complete:true,rows:[]};}});
 assert.deepEqual(calls,[5,10,20,30,50]);assert.equal(r.last.radius,50);
 const ctrl=new AbortController();await assert.rejects(i.progressiveDiscovery({signal:ctrl.signal,lookup:async()=>{ctrl.abort();return {complete:true,rows:[]}}}),/Cancelled/);
 assert.match(i.bonnDiscoveryQuery(50.737,7.098,50000),/ISO3166-1"="DE/);
 console.log("Progressive rural discovery stops on sufficiency, failure, partial response and cancellation");
})().catch(error=>{console.error(error);process.exitCode=1;});

for(const [lat,lon] of [[40.4168,-3.7038],[41.3874,2.1686],[43.263,-2.935],[36.7213,-4.4214],[39.715,3.35],[39.89,4.26],[28.13,-15.43],[35.89,-5.31],[35.29,-2.94]])assert.equal(i.pilotMarket(lat,lon),'ES');
for(const [lat,lon] of [[38.72,-9.14],[42.70,2.89],[35.759,-5.834],[39.6,1.8]])assert.equal(i.pilotMarket(lat,lon),null);
console.log("Spanish country detection: mainland, Balearics, Canaries, Ceuta/Melilla and neighbouring countries");
