/* Language and market controls; automatic detection is session-only. */
(function(root){
"use strict";
function mount(container,api,storage,deviceLanguage){
 const doc=container.ownerDocument;
 const session=api.marketSession;
 let prefs=api.readPreferences(storage,deviceLanguage);
 const panel=doc.createElement("section");
 const heading=doc.createElement("h3");
 const langLabel=doc.createElement("label"),marketLabel=doc.createElement("label");
 const lang=doc.createElement("select"),market=doc.createElement("select");
 const status=doc.createElement("p");status.setAttribute("role","status");
 const names={es:"Español",de:"Deutsch",en:"English",fr:"Français"};
 function option(select,value,label){const el=doc.createElement("option");el.value=value;el.textContent=label;select.append(el);}
 for(const code of api.languages)option(lang,code,names[code]);
 option(market,"","Auto · GPS");option(market,"ES","España");option(market,"DE","Deutschland · Bonn");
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
  status.textContent=({es:saved?"Preferencias guardadas.":"No se pudieron guardar las preferencias.",de:saved?"Gespeichert.":"Speichern fehlgeschlagen.",en:saved?"Saved.":"Unable to save preferences.",fr:saved?"Enregistré.":"Impossible d’enregistrer."})[prefs.language];
 }
 langLabel.append(doc.createTextNode(""),lang);marketLabel.append(doc.createTextNode(""),market);
 lang.addEventListener("change",changed);market.addEventListener("change",changed);
 const discovery=doc.createElement("section"),notice=doc.createElement("p"),button=doc.createElement("button"),results=doc.createElement("div"),marketWarning=doc.createElement("p");
 marketWarning.setAttribute("role","note");
 const warnings={es:"Bonn: búsqueda de supermercados disponible. Los precios locales todavía están en validación.",de:"Bonn: Supermarktsuche verfügbar. Lokale Preise werden noch geprüft.",en:"Bonn: supermarket search available. Local prices are still being verified.",fr:"Bonn : recherche de supermarchés disponible. Les prix locaux sont encore en cours de vérification."};
 button.type="button";results.setAttribute("role","status");
 const copy={
 es:["Buscar supermercados en Bonn","Al pulsar, autorizas enviar tu ubicación aproximada a Overpass (OpenStreetMap). Solo distancias aproximadas; sin precios verificados.","Buscando…","No se encontraron establecimientos.","No se pudo completar la búsqueda."],
 de:["Supermärkte in Bonn suchen","Beim Antippen wird dein ungefährer Standort an Overpass (OpenStreetMap) übermittelt. Nur ungefähre Entfernungen; keine bestätigten Preise.","Suche läuft…","Keine Märkte gefunden.","Suche fehlgeschlagen."],
 en:["Find supermarkets in Bonn","By tapping, you allow your approximate location to be sent to Overpass (OpenStreetMap). Approximate distances only; no verified prices.","Searching…","No stores found.","Search failed."],
 fr:["Chercher des supermarchés à Bonn","En appuyant, vous autorisez l’envoi de votre position approximative à Overpass (OpenStreetMap). Distances approximatives, sans prix vérifiés.","Recherche…","Aucun magasin trouvé.","Échec de la recherche."]
 };
 const demo=doc.createElement("button");demo.type="button";
 const radiusLabel=doc.createElement("label"),radiusSelect=doc.createElement("select"),expandLabel=doc.createElement("label"),expand=doc.createElement("input");
 expand.type="checkbox";expand.checked=true;for(const km of api.searchRadii)option(radiusSelect,String(km),km+" km");radiusSelect.value="5";
 radiusLabel.append(doc.createTextNode(""),radiusSelect);expandLabel.append(expand,doc.createTextNode(""));
 const ruralCopy={es:["Radio inicial "," Ampliar hasta 50 km si faltan tiendas","Radio consultado: ","No se pudo ampliar la búsqueda; se conservan resultados anteriores."],de:["Anfangsradius "," Bis 50 km erweitern, wenn Märkte fehlen","Suchradius: ","Erweiterung nicht verfügbar; bisherige Ergebnisse bleiben erhalten."],en:["Starting radius "," Expand up to 50 km when stores are scarce","Searched radius: ","Could not expand the search; previous results are retained."],fr:["Rayon initial "," Étendre jusqu’à 50 km si peu de magasins","Rayon consulté : ","Impossible d’élargir la recherche ; résultats précédents conservés."]};
 const demoCopy={es:["Probar desde el centro de Bonn","Distancias desde el centro de Bonn, no desde tu ubicación.","Estás fuera de la zona piloto de Bonn. Puedes usar la demostración."],de:["Vom Bonner Zentrum testen","Entfernungen ab Bonn-Zentrum, nicht von deinem Standort.","Du bist außerhalb des Bonner Pilotgebiets. Nutze die Demo."],en:["Try from central Bonn","Distances from central Bonn, not your location.","You are outside the Bonn pilot area. Try the demo."],fr:["Tester depuis le centre de Bonn","Distances depuis le centre de Bonn, pas votre position.","Vous êtes hors de la zone pilote. Essayez la démo."]};
 const detect=doc.createElement("button");detect.type="button";
 const geoCopy={es:["Detectar mercado por ubicación","Mercado detectado: ","Ubicación fuera de las zonas piloto o no disponible."],de:["Einkaufsland per Standort erkennen","Erkanntes Land: ","Standort außerhalb der Pilotgebiete oder nicht verfügbar."],en:["Detect market by location","Detected market: ","Location outside pilot areas or unavailable."],fr:["Détecter le marché par localisation","Marché détecté : ","Position hors des zones pilotes ou indisponible."]};
 const activeMarket=()=>session.effective(prefs);
 const unknownCopy={es:"Mercado sin identificar. Selecciona un país o permite la ubicación. No se mostrarán precios españoles por defecto.",de:"Einkaufsland unbekannt. Wähle ein Land oder erlaube den Standort. Keine spanischen Preise als Standard.",en:"Market unknown. Select a country or allow location. Spanish prices are not shown by default.",fr:"Marché inconnu. Choisissez un pays ou autorisez la localisation. Aucun prix espagnol par défaut."};
 function marketStatus(){
  const code=activeMarket();
  if(prefs.market)return;
  status.textContent=code?geoCopy[prefs.language][1]+code+" · "+(session.area()?.label||api.markets[code].pilot):unknownCopy[prefs.language];
 }
 async function automatic(){
  if(market.disabled)return;
  market.value="";prefs={language:api.language(lang.value),market:null};
  api.savePreferences(storage,prefs);
  detect.disabled=true;resetDiscovery();marketStatus();
  const pending=session.detect(root.navigator?.geolocation);
  container.dispatchEvent(new Event("kitchen-market-change",{bubbles:true}));
  await pending;
  if(container.isConnected&&!prefs.market){detect.disabled=false;resetDiscovery();marketStatus();}
  if(!api.readPreferences(storage,deviceLanguage).market)doc.dispatchEvent(new Event("kitchen-market-change"));
 }
 detect.addEventListener("click",automatic);
 market.addEventListener("change",()=>{
  session.reset();detect.disabled=false;
  if(!prefs.market)automatic();else marketStatus();
 });
 lang.addEventListener("change",marketStatus);
 let request=null;
 function updateDiscovery(){detect.textContent=geoCopy[prefs.language][0];detect.hidden=market.disabled;marketWarning.textContent=warnings[prefs.language];discovery.hidden=activeMarket()!=="DE";notice.textContent=copy[prefs.language][1];button.textContent=copy[prefs.language][0];demo.textContent=demoCopy[prefs.language][0];radiusLabel.firstChild.textContent=ruralCopy[prefs.language][0];expandLabel.lastChild.textContent=ruralCopy[prefs.language][1];}
 function resetDiscovery(){request?.abort();request=null;button.disabled=false;demo.disabled=false;results.replaceChildren();updateDiscovery();}
 lang.addEventListener("change",resetDiscovery);market.addEventListener("change",resetDiscovery);radiusSelect.addEventListener("change",resetDiscovery);expand.addEventListener("change",resetDiscovery);
 async function search(isDemo){
  if(activeMarket()!=="DE"||(!isDemo&&!root.navigator?.geolocation)||!api.fetchBonnStores){results.textContent=copy[prefs.language][4];return;}
  request?.abort();const current=new AbortController();request=current;button.disabled=true;demo.disabled=true;results.textContent=copy[prefs.language][2];
  try{
   const position=isDemo?{coords:{latitude:50.737,longitude:7.098}}:await new Promise((resolve,reject)=>root.navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:15000,maximumAge:60000}));
   if(current.signal.aborted||!container.isConnected)return;
   const latitude=Math.round(position.coords.latitude*1000)/1000,longitude=Math.round(position.coords.longitude*1000)/1000;
   if(latitude<50.60||latitude>50.82||longitude<6.95||longitude>7.30){results.textContent=demoCopy[prefs.language][2];return;}
   const searchResult=await api.progressiveDiscovery({
    start:Number(radiusSelect.value),automatic:expand.checked,signal:current.signal,
    lookup:async(km)=>({complete:true,rows:await api.fetchBonnStores(latitude,longitude,km*1000,{signal:current.signal})}),
    enough:stage=>new Set(stage.rows.map(x=>x.chain||x.name)).size>=3,
    onResult:stage=>{if(!current.signal.aborted&&container.isConnected)results.textContent=copy[prefs.language][2]+" "+stage.radius+" km";}
   });
   const rows=searchResult.last?.rows||[];
   if(!searchResult.last)throw Error("Unavailable");
   if(current.signal.aborted||!container.isConnected)return;
   results.replaceChildren();
   if(isDemo){const p=doc.createElement("p");p.textContent=demoCopy[prefs.language][1];results.append(p);}
   const summary=doc.createElement("p");summary.textContent=ruralCopy[prefs.language][2]+searchResult.last.radius+" km";results.append(summary);
   if(searchResult.incomplete){const p=doc.createElement("p");p.textContent=ruralCopy[prefs.language][3];results.append(p);}
   if(!rows.length){const p=doc.createElement("p");p.textContent=copy[prefs.language][3];results.append(p);}
   for(const row of rows){const p=doc.createElement("p");p.textContent=row.name+" · "+new Intl.NumberFormat(prefs.language,{maximumFractionDigits:2}).format(row.distanceKm)+" km";results.append(p);}
   if(rows.length){const p=doc.createElement("p");p.textContent=api.translate(prefs.language,"unverified");results.append(p);}
  }catch{if(!current.signal.aborted&&container.isConnected)results.textContent=copy[prefs.language][4];}
  finally{if(request===current){request=null;button.disabled=false;demo.disabled=false;}}
 }
 button.addEventListener("click",()=>search(false));demo.addEventListener("click",()=>search(true));
 discovery.append(marketWarning,notice,radiusLabel,expandLabel,button,demo,results);updateDiscovery();
 panel.append(heading,langLabel,marketLabel,status,discovery,detect);refresh();container.replaceChildren(panel);marketStatus();
 return panel;
}
root.KitchenInternationalSettings=Object.freeze({mount});
})(globalThis);
