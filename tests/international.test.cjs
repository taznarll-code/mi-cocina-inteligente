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
