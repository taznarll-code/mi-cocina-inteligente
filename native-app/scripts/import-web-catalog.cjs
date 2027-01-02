// Static import from a trusted checkout of Mi Cocina's own public app. No web script execution.
const fs=require('node:fs');const crypto=require('node:crypto');const parser=require('@babel/parser');
const input=process.argv[2];if(!input)throw Error('Usage: node scripts/import-web-catalog.cjs /path/to/index.html');
const html=fs.readFileSync(input,'utf8');const script=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].find(m=>m[1].includes('const recipes=['))?.[1];if(!script)throw Error('Missing recipe script');
const ast=parser.parse(script);const limit=script.indexOf('const recipeCatalogStatus=');if(limit<0)throw Error('Missing catalog boundary');
function literal(n){switch(n.type){case 'StringLiteral':case 'NumericLiteral':case 'BooleanLiteral':return n.value;case 'NullLiteral':return null;case 'ArrayExpression':return n.elements.map(literal);case 'ObjectExpression':return Object.fromEntries(n.properties.map(p=>{if(p.type!=='ObjectProperty'||p.computed)throw Error('Unexpected property');return [p.key.name??p.key.value,literal(p.value)]}));default:throw Error('Nonliteral '+n.type)}}
const events=[];function visit(n){if(!n||typeof n!=='object'||n.start>=limit)return;if(n.type==='VariableDeclarator'&&n.id.type==='Identifier'){const name=n.id.name;if(name==='recipes')events.push({name,at:n.start,value:literal(n.init)});else if(['detailed','revised','times','oven'].includes(name)&&n.init?.type==='ObjectExpression')events.push({name,at:n.start,value:literal(n.init)});}
if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&n.callee.object.name==='recipes'&&n.callee.property.name==='push')events.push({name:'push',at:n.start,value:n.arguments.flatMap(a=>a.type==='SpreadElement'?literal(a.argument):[literal(a)])});for(const k of Object.keys(n))if(k!=='loc')if(Array.isArray(n[k]))n[k].forEach(visit);else visit(n[k]);}visit(ast);
let rows=[];for(const {name,value} of events.sort((a,b)=>a.at-b.at)){if(name==='recipes'||name==='push'){rows.push(...value);continue;}for(const r of rows){if(!Object.hasOwn(value,r.name))continue;const v=value[r.name];if(name==='times')r.minutes=v;else if(name==='oven')Object.assign(r,v);else r.steps=v;}}
function readPhotoMap(name){
 const line=html.split('\n').find(l=>l.startsWith('const '+name+'='));
 if(!line)throw Error('Missing '+name);
 const declaration=parser.parse(line).program.body[0].declarations.find(d=>d.id.name===name);
 return literal(declaration.init);
}
const dishPhotos=readPhotoMap('dishPhotos'),photoMetadata=readPhotoMap('pinterestPhotoCatalog');
const demo=JSON.parse(fs.readFileSync('src/recipes.json','utf8'));
function photoFields(title,photoId){
 const file=dishPhotos[title]?.[0],entry=photoMetadata[file];
 if(!entry)return {};
 const [uri,author,license,source,licenseUrl]=entry;
 if(!/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(uri)||!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(source)||!author||!license||!licenseUrl)throw Error('Invalid photo metadata '+title);
 return {photo:uri,attribution:{author,license,source,licenseUrl},...(photoId&&demo.find(d=>d.id===photoId)?.attribution.source===source?{photoId}:{})};
}
const photoIds={'Tortilla de patatas':'tortilla','Ensalada de garbanzos':'garbanzos','Pasta al pesto':'pasta'};const seen=new Set();const result=rows.map(r=>{const title=r.name.trim();const key=title.normalize('NFKC').toLocaleLowerCase('es');if(seen.has(key))throw Error('Duplicate '+title);seen.add(key);if(!Array.isArray(r.ingredients)||!r.ingredients.length||typeof r.steps!=='string'||!r.steps.trim()||!Number.isFinite(r.minutes)||r.minutes<=0||typeof r.category!=='string')throw Error('Invalid recipe '+title);const photoId=photoIds[title];const id=photoId||'r-'+crypto.createHash('sha256').update(key).digest('hex').slice(0,20);const ingredients=r.ingredients.map(([name,quantity,unit])=>{if(typeof name!=='string'||!name.trim()||typeof quantity!=='number'||!Number.isFinite(quantity)||quantity<=0||typeof unit!=='string')throw Error('Invalid ingredient '+title);return {name,quantity,unit};});return {id,title,category:r.category,cuisine:r.cuisine||null,minutes:r.minutes,ingredients,preparation:r.steps,...photoFields(title,photoId)}});
if(new Set(result.map(r=>r.id)).size!==result.length)throw Error('Duplicate ids');fs.writeFileSync('src/catalog.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({recipes:result.length,photos:result.filter(r=>r.photo).length,revisions:events.filter(e=>!['recipes','push'].includes(e.name)).length,sourceSha256:crypto.createHash('sha256').update(html).digest('hex')},null,2));
