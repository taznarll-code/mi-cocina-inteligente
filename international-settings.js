/* Preview settings component. Does not change the live commercial catalogue. */
(function(root){
"use strict";
function mount(container,api,storage,deviceLanguage){
 const doc=container.ownerDocument;
 let prefs=api.readPreferences(storage,deviceLanguage);
 const panel=doc.createElement("section");
 const heading=doc.createElement("h3");
 const langLabel=doc.createElement("label"),marketLabel=doc.createElement("label");
 const lang=doc.createElement("select"),market=doc.createElement("select");
 const status=doc.createElement("p");status.setAttribute("role","status");
 const names={es:"Español",de:"Deutsch",en:"English",fr:"Français"};
 function option(select,value,label){const el=doc.createElement("option");el.value=value;el.textContent=label;select.append(el);}
 for(const code of api.languages)option(lang,code,names[code]);
 option(market,"","—");option(market,"ES","España · Palma");option(market,"DE","Deutschland · Bonn");
 lang.value=prefs.language;market.value=prefs.market||"";
 function refresh(){
  panel.lang=prefs.language;
  heading.textContent=({es:"Preferencias internacionales",de:"Internationale Einstellungen",en:"International preferences",fr:"Préférences internationales"})[prefs.language];
  langLabel.firstChild.textContent=api.translate(prefs.language,"language")+" ";
  marketLabel.firstChild.textContent=api.translate(prefs.language,"market")+" ";
 }
 function changed(){
  prefs={language:api.language(lang.value),market:api.market(market.value)};
  const saved=api.savePreferences(storage,prefs);refresh();
  status.textContent=({es:saved?"Preferencias guardadas. Vista previa; no cambia el catálogo.":"No se pudieron guardar las preferencias.",de:saved?"Gespeichert. Vorschau; Katalog unverändert.":"Speichern fehlgeschlagen.",en:saved?"Saved. Preview; catalogue unchanged.":"Unable to save preferences.",fr:saved?"Enregistré. Aperçu ; catalogue inchangé.":"Impossible d’enregistrer."})[prefs.language];
 }
 langLabel.append(doc.createTextNode(""),lang);marketLabel.append(doc.createTextNode(""),market);
 lang.addEventListener("change",changed);market.addEventListener("change",changed);
 panel.append(heading,langLabel,marketLabel,status);refresh();container.replaceChildren(panel);
 return panel;
}
root.KitchenInternationalSettings=Object.freeze({mount});
})(globalThis);
