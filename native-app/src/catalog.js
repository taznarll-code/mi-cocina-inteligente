const recipes=require('./catalog.json');
const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('es');
const searchIndex=new Map(recipes.map(r=>[r.id,normalize([r.title,r.category,r.cuisine,...r.ingredients.map(i=>i.name)].join(' '))]));
function searchRecipes(query='',saved=null,category='Todas'){
 const words=normalize(query).split(/\s+/).filter(Boolean);const savedSet=saved?new Set(saved):null;
 return recipes.filter(r=>(!savedSet||savedSet.has(r.id))&&(category==='Todas'||r.category===category)&&words.every(w=>searchIndex.get(r.id).includes(w)));
}
const latestRecipes=(limit=15)=>recipes.slice(-Math.max(0,limit)).reverse().slice(0,Math.max(0,limit));
const recipeCategories=['Todas',...new Set(recipes.map(r=>r.category))];
const formatIngredient=i=>`${i.name} · ${i.quantity.toLocaleString('es')} ${i.unit}`;
module.exports={recipes,searchRecipes,latestRecipes,recipeCategories,formatIngredient};
