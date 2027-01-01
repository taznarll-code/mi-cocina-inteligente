const initial = { inventory: [], shopping: [], saved: [] };
const clean = v => typeof v === 'string' ? v.trim().slice(0,100) : '';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
function reducer(state, action) {
 switch(action.type) {
  case 'load': return action.value;
  case 'add': {
   const name=clean(action.name); if(!name || !['inventory','shopping'].includes(action.list)) return state;
   return {...state,[action.list]:[{id:uid(),name,category:clean(action.category)||'Otros',done:false},...state[action.list]]};
  }
  case 'toggle': return {...state,shopping:state.shopping.map(i=>i.id===action.id?{...i,done:!i.done}:i)};
  case 'remove': return ['inventory','shopping'].includes(action.list)?{...state,[action.list]:state[action.list].filter(i=>i.id!==action.id)}:state;
  case 'save': return {...state,saved:state.saved.includes(action.id)?state.saved.filter(i=>i!==action.id):[...state.saved,action.id]};
  case 'reset': return {...initial};
  default:return state;
 }
}
function parse(raw) {
 if(!raw) return initial;
 const x=JSON.parse(raw);
 const validRow=r=>r&&typeof r.id==='string'&&r.id.length>0&&typeof r.name==='string'&&r.name.trim().length>0&&typeof r.category==='string'&&typeof r.done==='boolean';
 if(!x||!Array.isArray(x.inventory)||!Array.isArray(x.shopping)||!Array.isArray(x.saved)||!x.inventory.every(validRow)||!x.shopping.every(validRow)||!x.saved.every(id=>typeof id==='string')) throw Error('Datos locales inválidos');
 return {inventory:x.inventory,shopping:x.shopping,saved:x.saved};
}
function routeFromUrl(url) {
 const routes={inicio:'Inicio',despensa:'Despensa',recetas:'Recetas',compra:'Compra',novedades:'Novedades'};
 const match=typeof url==='string'&&/^micocinalab:\/\/(inicio|despensa|recetas|compra|novedades)\/?$/i.exec(url);
 return match?routes[match[1].toLowerCase()]:null;
}
module.exports={initial,reducer,parse,routeFromUrl};
