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
 ['Tomate triturado','kg',/\btomate\s+triturado\b/,/\b(?:frito|salsa|con)\b/]
];
export function matchMarketIngredient(name,basis){
 const s=String(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const matches=rules.filter(([,b,yes,no])=>basis===b&&yes.test(s)&&!no.test(s));
 return matches.length===1?{ingredient:matches[0][0],matchStatus:'candidate_review'}:{ingredient:null,matchStatus:'unmatched_or_ambiguous'};
}
