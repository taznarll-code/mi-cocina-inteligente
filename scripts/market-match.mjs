// Conservative candidate matching; never asserts nutritional or commercial equivalence.
const rules=[
 ['Aceite de oliva','l',/\baceite de oliva\b/,/\b(?:mezcla|girasol|aromatizado|spray)\b/],
 ['Cebolla','kg',/\bcebollas?\b/,/\b(?:roja|morada|frita|crujiente|polvo|deshidratada|caramelizada|salsa|troceada)\b/],
 ['Patata','kg',/\b(?:patatas?|papas?)\b/,/\b(?:fritas?|chips|congeladas?|pure|cocidas?|tortilla|snack|guiso)\b/],
 ['Tomate','kg',/\btomates?\b/,/\b(?:frito|triturado|salsa|conserva|seco|pelado|ketchup|concentrado|ramellet|zumo)\b/],
 ['Ajo','kg',/\bajos?\b/,/\b(?:polvo|granulado|salsa|negro|picado|deshidratado|pasta)\b/],
 ['Zanahoria','kg',/\bzanahorias?\b/,/\b(?:zumo|rallada|cocida|congelada|pure)\b/],
 ['Huevo','unidad',/\bhuevos?\b/,/\b(?:chocolate|codorniz|liquido|cocidos?|clara|yema|pasta)\b/],
 ['Pimiento','kg',/\bpimientos?\b/,/\b(?:rojo|verde|asado|frito|conserva|piquillo|polvo|salsa)\b/],
 ['Arroz cocido','kg',/\barroz\s+(?:cocido|precocido)\b/,/\b(?:con|salsa|ensalada)\b/],
 ['Arroz','kg',/\barroz\b/,/\b(?:cocido|precocido|preparado|vasitos?|paella|ensalada|harina|bebida|fideos|papel|con)\b/],
 ['Garbanzo cocido','kg',/\bgarbanzos?\s+cocidos?\b/,/\b(?:con|hummus|ensalada)\b/],
 ['Garbanzo seco','kg',/\bgarbanzos?\s+secos?\b/,/\b(?:cocido|harina|con)\b/],
 ['Tomate triturado','kg',/\btomate\s+triturado\b/,/\b(?:frito|salsa|con)\b/],
 ['Espinaca','kg',/\bespinacas?\b/,/\b(?:crema|salsa|tortilla|pure)\b/],
 ['Calabacín','kg',/\bcalabacin(?:es)?\b/,/\b(?:crema|pure|relleno|salsa)\b/],
 ['Berenjena','kg',/\bberenjenas?\b/,/\b(?:crema|rellenas?|fritas?|encurtidas?)\b/],
 ['Champiñón','kg',/\bchampinon(?:es)?\b/,/\b(?:crema|salsa|conserva|lata)\b/],
 ['Judía verde','kg',/\bjudias?\s+verdes?\b/,/\b(?:ensalada|conserva)\b/],
 ['Brócoli','kg',/\bbrocoli\b/,/\b(?:crema|pure|salsa)\b/],
 ['Coliflor','kg',/\bcoliflor\b/,/\b(?:crema|pure|salsa)\b/],
 ['Pechuga de pollo','kg',/\bpechugas?\s+de\s+pollo\b/,/\b(?:fiambre|empanada|rellena|marinada|cocida|asada|adobada)\b/],
 ['Merluza','kg',/\bmerluza\b/,/\b(?:rebozada|empanada|salsa|preparada)\b/],
 ['Salmón','kg',/\bsalmon\b/,/\b(?:ahumado|marinado|salsa|conserva|teriyaki)\b/],
 ['Tofu','kg',/\btofu\b/,/\b(?:ahumado|marinado|salsa)\b/],
 ['Aceite de girasol','l',/\baceite de girasol\b/,/\b(?:mezcla|oliva|spray)\b/],
 ['Leche','l',/\bleche\s+(?:entera|de vaca)\b/,/\b(?:coco|avena|soja|almendra|evaporada|condensada|polvo|chocolate|preparado)\b/],
 ['Yogur natural','kg',/\byogur(?:es)?\s+natural(?:es)?\b/,/\b(?:azucarado|edulcorado|sabor|vegetal|soja)\b/],
 ['Lenteja cocida','kg',/\blentejas?\s+cocidas?\b/,/\b(?:guiso|ensalada)\b/],
 ['Lenteja seca','kg',/\blentejas?\s+secas?\b/,/\b(?:cocidas?|harina)\b/],
 ['Avena','kg',/\bcopos de avena\b/,/\b(?:chocolate|muesli|granola)\b/],
 ['Comino','kg',/\bcomino\b/,/\b(?:mezcla|salsa)\b/],
 ['Pimentón dulce','kg',/\bpimenton dulce\b/,/\b(?:picante|mezcla)\b/],
 ['Pasta seca','kg',/\b(?:macarrones|espaguetis|spaghetti|fusilli|penne)\b/,/\b(?:cocidos?|frescos?|fresca|rellenos?|salsa|preparados?)\b/]
];
export function matchMarketIngredient(name,basis){
 const s=String(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/\b(?:con|sabor|relleno|rellena|preparado|preparada|ensalada|guiso|surtido|mezcla|pizza|tortilla|hamburguesa|croquetas?|sopa|crema)\b/.test(s))return {ingredient:null,matchStatus:'unmatched_or_ambiguous'};
 const matches=rules.filter(([,b,yes,no])=>basis===b&&yes.test(s)&&!no.test(s));
 return matches.length===1?{ingredient:matches[0][0],matchStatus:'candidate_review'}:{ingredient:null,matchStatus:'unmatched_or_ambiguous'};
}
