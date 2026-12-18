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
