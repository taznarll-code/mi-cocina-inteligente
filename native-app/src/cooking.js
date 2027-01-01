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
// All timer transitions use the same wall clock, including after app suspension.
const MAX_TIMER=10800;
function cookingTimer(state,action,now){
 if(!Number.isFinite(now))return state;
 const left=state.deadline===null?state.left:timerRemaining(state.deadline,now);
 switch(action.type){
  case 'start': return state.deadline===null&&left>0?{left,deadline:now+left*1000}:state;
  case 'pause': return state.deadline!==null&&left>0?{left,deadline:null}:state;
  case 'adjust': {
   if(![-300,-60,60,300].includes(action.seconds)||left===0)return state;
   const next=Math.max(1,Math.min(MAX_TIMER,left+action.seconds));
   return {left:next,deadline:state.deadline===null?null:Math.max(now+1000,Math.min(now+MAX_TIMER*1000,state.deadline+action.seconds*1000))};
  }
  case 'reset': return {left:300,deadline:null};
  default:return state;
 }
}
function togglePrepared(indices,index,count){
 if(!Number.isInteger(index)||index<0||index>=count)return indices;
 return indices.includes(index)?indices.filter(i=>i!==index):[...indices,index];
}
module.exports={preparationSteps,ingredientAvailability,missingForShopping,timerRemaining,timerText,cookingTimer,togglePrepared};
