const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const handlers={},cached=new Map();
const scope="https://example.test/kitchen/";
let installed=[];
const cache={addAll:async requests=>{installed=requests.map(r=>r.url);},match:async req=>cached.get(req.url||req)};
const context={URL,Request,Response,self:{registration:{scope},location:{origin:"https://example.test"},addEventListener:(name,fn)=>handlers[name]=fn},caches:{open:async()=>cache},fetch:async()=>{throw Error("offline")}};
vm.runInNewContext(fs.readFileSync("sw.js","utf8"),context);
(async()=>{
 let pending;handlers.install({waitUntil:p=>pending=p});await pending;
 for(const name of ["index.html","international.js","international-settings.js","bonn-beta.html"])assert(installed.includes(scope+name),name);
 for(const name of ["international.js","international-settings.js","bonn-beta.html"]){
  const url=scope+name;cached.set(url,new Response(name));
  let response;handlers.fetch({request:new Request(url),respondWith:p=>response=p});
  assert.equal(await (await response).text(),name);
 }
 console.log("International shell cache and offline fallback passed");
})().catch(e=>{console.error(e);process.exitCode=1;});
