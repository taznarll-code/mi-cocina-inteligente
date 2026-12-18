/* International preferences: independent of GPS and commercial price evidence. */
(function(root){
"use strict";
const languages=Object.freeze(["es","de","en","fr"]);
const markets=Object.freeze({
 ES:Object.freeze({locale:"es-ES",currency:"EUR",timezone:"Europe/Madrid",pilot:"Palma",chains:Object.freeze(["Mercadona","Lidl","Aldi","Carrefour","Eroski","Alcampo"])}),
 DE:Object.freeze({locale:"de-DE",currency:"EUR",timezone:"Europe/Berlin",pilot:"Bonn",chains:Object.freeze(["ALDI SÜD","REWE","EDEKA","Lidl","PENNY","Netto","Kaufland","Norma"])})
});
const strings={
 es:{language:"Idioma",market:"País comercial",pantry:"Despensa",recipes:"Recetas",shopping:"Lista de compra",stores:"Supermercados",settings:"Ajustes",unverified:"Precio local sin confirmar"},
 de:{language:"Sprache",market:"Einkaufsland",pantry:"Vorräte",recipes:"Rezepte",shopping:"Einkaufsliste",stores:"Supermärkte",settings:"Einstellungen",unverified:"Lokaler Preis nicht bestätigt"},
 en:{language:"Language",market:"Shopping country",pantry:"Pantry",recipes:"Recipes",shopping:"Shopping list",stores:"Supermarkets",settings:"Settings",unverified:"Local price not confirmed"},
 fr:{language:"Langue",market:"Pays d’achat",pantry:"Réserves",recipes:"Recettes",shopping:"Liste de courses",stores:"Supermarchés",settings:"Paramètres",unverified:"Prix local non confirmé"}
};
const navigation=Object.freeze({
 es:Object.freeze({inicio:"Inicio",despensa:"Despensa",escaner:"Escáner",recetas:"Recetas",compra:"Compra",perfil:"Perfil",ajustes:"Ajustes"}),
 de:Object.freeze({inicio:"Start",despensa:"Vorräte",escaner:"Scanner",recetas:"Rezepte",compra:"Einkauf",perfil:"Profil",ajustes:"Einstellungen"}),
 en:Object.freeze({inicio:"Home",despensa:"Pantry",escaner:"Scanner",recetas:"Recipes",compra:"Shopping",perfil:"Profile",ajustes:"Settings"}),
 fr:Object.freeze({inicio:"Accueil",despensa:"Réserves",escaner:"Scanner",recetas:"Recettes",compra:"Courses",perfil:"Profil",ajustes:"Paramètres"})
});
function navigationLabel(lang,tab){return Object.hasOwn(navigation[language(lang)],tab)?navigation[language(lang)][tab]:null;}
function language(value){const code=String(value||"").toLowerCase().split(/[-_]/)[0];return languages.includes(code)?code:"es";}
function market(value){const code=String(value||"").toUpperCase();return Object.hasOwn(markets,code)?code:null;}
function translate(lang,key){return Object.hasOwn(strings[language(lang)],key)?strings[language(lang)][key]:String(key);}
function priceAllowed(offer,country){const selected=market(country);return !!selected&&offer?.country===selected&&offer?.localAvailabilityConfirmed===true;}
function germanChain(tags){
 const normalize=value=>String(value||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ").trim();
 for(const value of [tags?.brand,tags?.name,tags?.operator]){
  const n=normalize(value);
  if(/^aldi sud(?: |$)/.test(n))return "ALDI SÜD";
  if(/^rewe(?: |$)/.test(n))return "REWE";
  if(/^edeka(?: |$)/.test(n))return "EDEKA";
  if(/^lidl(?: |$)/.test(n))return "Lidl";
  if(/^penny(?: |$)/.test(n))return "PENNY";
  if(/^netto(?: |$)/.test(n))return "Netto";
  if(/^kaufland(?: |$)/.test(n))return "Kaufland";
  if(/^norma(?: |$)/.test(n))return "Norma";
 }
 return null;
}
const preferenceKey="mi-cocina-international-v1";
function readPreferences(storage,deviceLanguage){
 let raw={};try{raw=JSON.parse(storage.getItem(preferenceKey)||"{}")||{};}catch{}
 return {language:language(raw.language||deviceLanguage),market:market(raw.market)};
}
function savePreferences(storage,prefs){
 const next={language:language(prefs.language),market:market(prefs.market)};
 try{storage.setItem(preferenceKey,JSON.stringify(next));return true;}catch{return false;}
}
const api=Object.freeze({languages,markets,language,market,translate,priceAllowed,readPreferences,savePreferences,navigationLabel,germanChain});
if(typeof module==="object"&&module.exports)module.exports=api;else root.KitchenInternational=api;
})(globalThis);
