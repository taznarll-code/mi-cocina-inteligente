const {test}=require('node:test');
const assert=require('node:assert/strict');
const {initial,reducer,parse,routeFromUrl}=require('../src/model');
test('empty names do not add items',()=>assert.equal(reducer(initial,{type:'add',list:'shopping',name:'   '}),initial));
test('pantry and shopping are separate',()=>{let x=reducer(initial,{type:'add',list:'inventory',name:'Tomate',category:'Verduras'});assert.equal(x.inventory.length,1);assert.equal(x.shopping.length,0);});
test('shopping toggles and removes item',()=>{let x=reducer(initial,{type:'add',list:'shopping',name:'Pan'});let id=x.shopping[0].id;x=reducer(x,{type:'toggle',id});assert.equal(x.shopping[0].done,true);x=reducer(x,{type:'remove',list:'shopping',id});assert.equal(x.shopping.length,0);});
test('favorite toggles',()=>{let x=reducer(initial,{type:'save',id:'tortilla'});assert.deepEqual(x.saved,['tortilla']);assert.deepEqual(reducer(x,{type:'save',id:'tortilla'}).saved,[]);});
test('malformed persistence fails closed',()=>assert.throws(()=>parse('{"inventory":[]}')));
test('local data round trip',()=>assert.deepEqual(parse(JSON.stringify(initial)),initial));

test('malformed nested persistence is rejected',()=>assert.throws(()=>parse(JSON.stringify({inventory:[null],shopping:[],saved:[]}))));
test('native deep links navigate only to recognized public tabs',()=>{for(const t of ['Inicio','Despensa','Recetas','Compra','Novedades']) assert.equal(routeFromUrl('micocinalab://'+t.toLowerCase()),t);for(const x of ['https://example.com','micocinalab://admin','micocinalab://recetas?token=abc',null])assert.equal(routeFromUrl(x),null);});
test('batch adds names once and excludes open shopping items',()=>{let x=reducer(initial,{type:'add',list:'shopping',name:'Limón'});x=reducer(x,{type:'addMany',list:'shopping',names:[' limon ','Tomate','tomate',null,'   ']});assert.deepEqual(x.shopping.map(i=>i.name),['Tomate','Limón']);assert.equal(reducer(x,{type:'addMany',list:'inventory',names:['Pasta']}),x);});
