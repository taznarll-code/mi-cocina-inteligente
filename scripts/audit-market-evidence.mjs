import fs from 'node:fs';
import {auditPriceEvidence} from './market-price-evidence.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const catalog=read('../data/market-branch-prices.json'),directory=read('../data/market-branches.json');
if(catalog.schema!==1||directory.schema!==1||!Array.isArray(catalog.observations)||!Array.isArray(directory.branches))throw Error('Invalid schema');
const invalid=auditPriceEvidence(catalog.observations,directory.branches);
console.log(JSON.stringify({observations:catalog.observations.length,invalid},null,2));
if(invalid.length)process.exitCode=1;
