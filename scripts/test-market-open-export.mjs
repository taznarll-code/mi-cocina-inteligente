import assert from 'node:assert/strict';
import {importExports,jsonlGzip} from './market-open-export.mjs';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
const l={id:1,type:'OSM',osm_address_country_code:'ES',osm_address_postcode:'07009',osm_brand:'Eroski',osm_address_city:'Palma'};
const p={id:2,product_id:3,location_id:1,currency:'EUR',price_is_discounted:false,price_per:'UNIT',price:2,date:'2026-12-10',product_code:'1234567890123',owner:'private'};
const product={id:3,product_name:'Ajo 500 g',quantity:'500 g'};
const r=await importExports({locations:[l],products:[product],prices:[p,{...p,id:4,location_id:99},{...p,id:5,price_is_discounted:true}],today:'2026-12-12'});
assert.equal(r.scanned,3);assert.equal(r.spanish,2);assert.equal(r.observations.length,1);assert.equal(r.observations[0].region,'Illes Balears');assert.equal(r.observations[0].territory.currentPriceConfirmed,false);assert.equal(r.observations[0].owner,undefined);
const dir=await mkdtemp(join(tmpdir(),'market-export-'));
try{const file=join(dir,'test.gz');await writeFile(file,gzipSync(JSON.stringify(l)+'\n'));const rows=[];for await(const row of jsonlGzip(file))rows.push(row);assert.deepEqual(rows,[l]);await assert.rejects(async()=>{for await(const row of jsonlGzip(file,{maxBytes:1})){}},/limit/);}finally{await rm(dir,{recursive:true,force:true});}
console.log('open export tests passed');

const packaged={...p,type:'PRODUCT',price_per:null};
const result=await importExports({locations:[l],products:[product],prices:[packaged,{...packaged,id:8,type:'CATEGORY'},{...packaged,id:9,product_code:null}],today:'2026-12-12'});
assert.equal(result.observations.length,1);
assert.equal(result.observations[0].amount,.5);
assert.equal(result.observations[0].territory.currentPriceConfirmed,false);
