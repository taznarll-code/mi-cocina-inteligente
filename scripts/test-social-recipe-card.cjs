const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const assert=require('node:assert/strict');const sharp=require('sharp');
const {renderRecipeCard,renderCards,titleLayout}=require('./social-recipe-card.cjs');
(async()=>{
 const logo=fs.readFileSync('assets/icon.svg');const sample=await sharp(logo).resize(960,720).png().toBuffer();const photo={image:'https://thumb.wikimedia.org/example.jpg',author:'Example author',license:'CC BY 4.0'};
 const rows=[{key:'test-photo',title:'Guiso de garbanzos con judías verdes',photo},{key:'test-missing',title:'Tostada con melocotón y queso fresco',photo:null},{key:'test-unavailable',title:'Receta sin descarga',photo:{...photo,image:'https://thumb.wikimedia.org/unavailable.jpg'}}];
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mci-social-test-'));
 try{
 const out=await renderCards(rows,dir,logo,p=>p.image.endsWith('unavailable.jpg')?null:sample);
 assert.deepEqual(Object.keys(out).sort(),['test-missing','test-photo']);assert.equal(out['test-photo'].withPhoto,true);assert.equal(out['test-missing'].withPhoto,false);assert.equal(fs.existsSync(path.join(dir,'test-unavailable.jpg')),false);
 for(const name of Object.keys(out)){const m=await sharp(path.join(dir,name+'.jpg')).metadata();assert.equal(m.format,'jpeg');assert.equal(m.width,1200);assert.equal(m.height,630);}
 const invalid=await renderRecipeCard({title:'No foto',photo,photoBytes:Buffer.from('not an image'),logo});assert.equal(invalid.withPhoto,false);
 for(const name of JSON.parse(fs.readFileSync('data/recipe-baseline.json','utf8'))){const t=titleLayout(name);assert.ok(t.lines.length<=3);assert.equal(t.lines.join(' '),name);}
 console.log('PASS corporate social template, dimensions, full names, source and unavailable image fallbacks');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exit(1)});
