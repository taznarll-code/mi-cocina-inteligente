import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export function mergeMarketMemory(previous,current,now=new Date().toISOString()){
 if(previous.schema!==1||!Array.isArray(previous.observations)||!Array.isArray(current.observations))throw Error('Invalid observation archive');
 const records=new Map();
 for(const x of [...previous.observations,...current.observations]){
  if(!Number.isSafeInteger(x.id)||x.id<=0||x.territory?.country!=='ES'||x.status!=='external_observation_review'||x.territory.currentPriceConfirmed!==false)throw Error('Invalid historical observation');
  records.set(x.id,x);
 }
 return {schema:1,attribution:current.attribution||previous.attribution,updatedAt:now,note:'Historical external observations only. Not current or verified local prices.',observations:[...records.values()].sort((a,b)=>a.id-b.id)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [prior,input,out]=process.argv.slice(2);
 if(!prior||!input||!out)throw Error('Expected previous archive, audit input, output');
 const previous=fs.existsSync(prior)?JSON.parse(fs.readFileSync(prior,'utf8')):{schema:1,observations:[]};
 const current=JSON.parse(fs.readFileSync(input,'utf8'));
 const merged=mergeMarketMemory(previous,current);
 fs.writeFileSync(out+'.tmp',JSON.stringify(merged,null,2));
 fs.renameSync(out+'.tmp',out);
 console.log(JSON.stringify({previous:previous.observations.length,incoming:current.observations.length,total:merged.observations.length}));
}
