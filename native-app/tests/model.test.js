const {test}=require('node:test');
const assert=require('node:assert/strict');
const {initial,reducer,parse}=require('../src/model');
test('empty names do not add items',()=>assert.equal(reducer(initial,{type:'add',list:'shopping',name:'   '}),initial));
test('pantry and shopping are separate',()=>{let x=reducer(initial,{type:'add',list:'inventory',name:'Tomate',category:'Verduras'});assert.equal(x.inventory.length,1);assert.equal(x.shopping.length,0);});
test('shopping toggles and removes item',()=>{let x=reducer(initial,{type:'add',list:'shopping',name:'Pan'});let id=x.shopping[0].id;x=reducer(x,{type:'toggle',id});assert.equal(x.shopping[0].done,true);x=reducer(x,{type:'remove',list:'shopping',id});assert.equal(x.shopping.length,0);});
test('favorite toggles',()=>{let x=reducer(initial,{type:'save',id:'tortilla'});assert.deepEqual(x.saved,['tortilla']);assert.deepEqual(reducer(x,{type:'save',id:'tortilla'}).saved,[]);});
test('malformed persistence fails closed',()=>assert.throws(()=>parse('{"inventory":[]}')));
test('local data round trip',()=>assert.deepEqual(parse(JSON.stringify(initial)),initial));
