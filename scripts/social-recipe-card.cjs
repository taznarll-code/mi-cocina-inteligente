const fs=require('node:fs');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const sharp=require('sharp');
const run=promisify(execFile);
const W=1200,H=630;
const xml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(x,y,s,size,color='#f8f6ec',weight=700,family='DejaVu Sans')=>`<text x="${x}" y="${y}" fill="${color}" font-family="${family}" font-size="${size}" font-weight="${weight}">${xml(s)}</text>`;
const canvas=body=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`);
// Conservative sizing based on wide glyphs; never truncate catalog recipe names.
function wrap(s,max){const lines=[];let line='';for(const word of String(s).split(/\s+/)){const next=line?line+' '+word:word;if(next.length>max&&line){lines.push(line);line=word}else line=next;}if(line)lines.push(line);return lines;}
function titleLayout(title){for(const size of [62,56,50,44,38]){const lines=wrap(title,Math.floor(580/(size*.68)));if(lines.length<=3)return {lines,size};}throw Error('Recipe name cannot fit card: '+title);}
async function renderRecipeCard({title,photo,photoBytes,logo}){
 const overlays=[];
 const icon=await sharp(logo).resize(92,92).png().toBuffer();overlays.push({input:icon,left:48,top:25});
 let sourceImage=null;
 if(photo&&photoBytes){try{sourceImage=await sharp(photoBytes,{limitInputPixels:30000000}).rotate().resize({width:462,height:530,fit:'inside',withoutEnlargement:false}).flatten({background:'#f8f6ec'}).png().toBuffer();}catch{sourceImage=null;}}
 const {lines,size}=titleLayout(title);const lineHeight=Math.round(size*1.22),titleY=170+Math.round((250-lines.length*lineHeight)/2)+size;
 let body=`<rect width="1200" height="630" fill="#244e3b"/><path d="M0 581h1200v49H0z" fill="#173b2b"/>${text(160,63,'Mi Cocina',42)}${text(160,110,'Inteligente',42)}<path d="M48 143h575" stroke="#8ca592" stroke-width="2"/>`;
 lines.forEach((line,i)=>{body+=text(48,titleY+i*lineHeight,line,size,'#f8f6ec',700,'DejaVu Serif')});
 body+=`<rect x="48" y="461" width="250" height="68" rx="34" fill="#f8f6ec"/>${text(79,504,'Ver receta',28,'#244e3b')}`;
 if(sourceImage){
  body+='<rect x="662" y="23" width="515" height="542" rx="24" fill="#f8f6ec"/>';
  const m=await sharp(sourceImage).metadata();overlays.push({input:sourceImage,left:662+Math.round((515-m.width)/2),top:23+Math.round((542-m.height)/2)});
  const credit='Foto orientativa: '+(photo.author?photo.author+' · ':'')+photo.license;
  const rows=wrap(credit,110);if(rows.length>2)throw Error('Photo credit too long');rows.forEach((s,i)=>{body+=text(48,rows.length===1?611:600+i*19,s,16,'#e1eadc',400)});
 }else{
  // No invented dish photo; the authentic app icon serves as the artwork.
  body+='<rect x="662" y="23" width="515" height="542" rx="24" fill="#e6ece2"/>';
  const big=await sharp(logo).resize(260,260).png().toBuffer();overlays.push({input:big,left:789,top:131});
  body+=text(766,449,'Fotografía pendiente',28,'#244e3b',600);
 }
 const buffer=await sharp(canvas(body)).composite(overlays).jpeg({quality:87,mozjpeg:true}).toBuffer();
 return {buffer,withPhoto:!!sourceImage};
}
async function fetchPhoto(p){
 if(!p||!/^https:\/\/(?:upload|thumb)\.wikimedia\.org\//.test(p.image))return null;
 try{const {stdout}=await run('curl',['--fail','--silent','--show-error','--location','--proto','=https','--proto-redir','=https','--max-time','20','--retry','1','--retry-delay','1','--max-filesize','8000000','--user-agent','Mi Cocina Inteligente social cards/1.0 (https://mi-cocina-inteligente.taznarll.workers.dev/) ',p.image],{encoding:'buffer',maxBuffer:8000000,timeout:45000});return stdout;}catch{return null;}
}
async function renderCards(rows,dir,logo,fetcher=fetchPhoto,approvedDir=null){
 fs.mkdirSync(dir,{recursive:true});let i=0,photos=0,missing=0,failed=0;const cache=new Map(),status={};
 async function worker(){for(;;){const n=i++;if(n>=rows.length)return;const r=rows[n];
 const approved=approvedDir&&r.photo?path.join(approvedDir,r.key+'.jpg'):null;
 if(approved&&fs.existsSync(approved)){const b=fs.readFileSync(approved),m=await sharp(b).metadata();if(m.width!==W||m.height!==H||m.format!=='jpeg')throw Error('Invalid approved card '+r.key);fs.writeFileSync(path.join(dir,r.key+'.jpg'),b);status[r.key]={withPhoto:true};photos++;continue;}
 let bytes=null;if(r.photo){if(!cache.has(r.photo.image))cache.set(r.photo.image,Promise.resolve().then(()=>fetcher(r.photo)));bytes=await cache.get(r.photo.image);}
 const card=await renderRecipeCard({title:r.title,photo:r.photo,photoBytes:bytes,logo});
 if(card.withPhoto)photos++;else if(r.photo)failed++;else missing++;
 // A transient source failure must retain the existing public photograph preview,
 // not incorrectly imply that there is no photograph for that recipe.
 if(!r.photo||card.withPhoto){fs.writeFileSync(path.join(dir,r.key+'.jpg'),card.buffer);status[r.key]={withPhoto:card.withPhoto};}
 }}
 await Promise.all(Array.from({length:5},worker));
 console.log(`Social cards: ${photos} with photo, ${missing} branded without photo, ${failed} external-photo fallbacks`);
 return status;
}
module.exports={renderRecipeCard,renderCards,titleLayout,wrap};
