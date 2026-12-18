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
function language(value){const code=String(value||"").toLowerCase().split(/[-_]/)[0];return languages.includes(code)?code:"es";}
function market(value){const code=String(value||"").toUpperCase();return Object.hasOwn(markets,code)?code:null;}
function translate(lang,key){return Object.hasOwn(strings[language(lang)],key)?strings[language(lang)][key]:String(key);}
function priceAllowed(offer,country){const selected=market(country);return !!selected&&offer?.country===selected&&offer?.localAvailabilityConfirmed===true;}
const api=Object.freeze({languages,markets,language,market,translate,priceAllowed});
if(typeof module==="object"&&module.exports)module.exports=api;else root.KitchenInternational=api;
})(globalThis);
