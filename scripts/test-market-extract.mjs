import assert from 'node:assert/strict';
import {extractMarketCandidates,inferMarketFormat} from './market-extract.mjs';
const html=x=>'<script type="application/ld+json">'+JSON.stringify(x)+'</script>';
const p={'@type':'Product',name:'Patatas 1 kg',offers:{'@type':'Offer',price:'1.99',priceCurrency:'EUR',priceValidUntil:'2026-12-20'}};
const extract=x=>extractMarketCandidates(html(x),'https://example.test','2026-12-12T00:00:00Z');
assert.equal(extract({'@graph':[p,p]}).length,1);
assert.equal(extract(p)[0].price,1.99);
assert.equal(extract(p)[0].amount,1);
assert.equal(extract(p)[0].status,'review_required');
assert.equal(extract({...p,offers:{...p.offers,priceCurrency:'USD'}}).length,0);
assert.equal(extract({...p,offers:{...p.offers,price:'0'}}).length,0);
assert.equal(extract({...p,offers:{...p.offers,priceValidUntil:'2026-02-31'}})[0].declaredValidUntil,null);
assert.equal(extractMarketCandidates('<script type="application/ld+json">broken</script>','x','y').length,0);
console.log('Market extraction tests passed');
for(const [name,amount,basis] of [['Leche 6 x 1 l',6,'l'],['Ajo 250 g',0.25,'kg'],['Huevos 12 unidades',12,'unidad'],['Aceite 750 ml',0.75,'l'],['Agua 1,5 litros',1.5,'l'],['Patata granel 1 kg',null,null],['Pollo 1 kg aprox',null,null],['Atún 3 x 80 g escurrido 52 g',null,null],['Pack de 6 leche 1 l',null,null],['Producto 500 g / 1 kg',null,null]]){const f=inferMarketFormat(name);assert.equal(f.amount,amount,name);assert.equal(f.basis,basis,name)}

assert.equal(extract(p)[0].ingredient,'Patata');
assert.equal(extract({...p,name:'Patatas fritas 1 kg'})[0].ingredient,null);
assert.equal(extract({...p,name:'Arroz cocido 250 g'})[0].ingredient,'Arroz cocido');
