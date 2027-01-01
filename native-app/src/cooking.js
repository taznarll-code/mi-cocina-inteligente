const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
// Keep the imported instructions intact. Only split at sentence boundaries.
function preparationSteps(preparation){
 const value=typeof preparation==='string'?preparation.trim():'';
 if(!value)return [];
 const pieces=value.split(/([.!?])\s+(?=[A-ZÁÉÍÓÚÜÑ¿¡])/u);
 const result=[];for(let i=0;i<pieces.length;i+=2)result.push(pieces[i]+(pieces[i+1]??''));return result.filter(Boolean);
}
function ingredientAvailability(ingredients,inventory){
 const names=new Set(inventory.map(i=>normalize(i.name)));
 return ingredients.map(i=>({...i,inPantry:names.has(normalize(i.name))}));
}
function missingForShopping(ingredients,inventory,shopping){
 const existing=new Set(shopping.filter(i=>!i.done).map(i=>normalize(i.name)));
 return ingredientAvailability(ingredients,inventory).filter(i=>{
   const name=normalize(i.name);if(i.inPantry||!name||existing.has(name))return false;
   existing.add(name);return true;
 });
}
function timerRemaining(deadline,now){
 return Number.isFinite(deadline)&&Number.isFinite(now)?Math.max(0,Math.ceil((deadline-now)/1000)):0;
}
function timerText(seconds){
 const t=Math.max(0,Math.floor(seconds));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
module.exports={preparationSteps,ingredientAvailability,missingForShopping,timerRemaining,timerText};
