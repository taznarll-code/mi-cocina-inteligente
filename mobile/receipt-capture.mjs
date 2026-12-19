const maxBytes=20*1024*1024;
const cancelled=e=>/cancel/i.test(String(e?.code||'')+' '+String(e?.message||''));
export function createReceiptCapture({camera,location,fetcher=fetch}){
 let busy=false;
 return async source=>{
  if(busy)return null;
  if(source!=='camera'&&source!=='gallery')throw Error('Origen de imagen no válido');
  busy=true;
  try{
   const options={quality:95,targetWidth:3200,targetHeight:3200,correctOrientation:true,editable:'no',includeMetadata:false};
   let photo;
   try{
    photo=source==='camera'?await camera.takePhoto({...options,saveToGallery:false}):(await camera.chooseFromGallery({...options,mediaType:0,allowMultipleSelection:false})).results?.[0];
   }catch(e){if(cancelled(e))return null;throw e}
   if(!photo)return null;
   if(photo.type!==0||!photo.webPath)throw Error('No se recibió una fotografía');
   const local=new URL(location),url=new URL(photo.webPath,local);
   if(!['https:','capacitor:'].includes(local.protocol)||url.protocol!==local.protocol||url.host!==local.host||url.username||url.password||!url.pathname.startsWith('/_capacitor_file_/'))throw Error('Ruta de fotografía no local');
   const response=await fetcher(url.href,{credentials:'omit',cache:'no-store',redirect:'error'});
   if(!response.ok)throw Error('No se pudo abrir la fotografía');
   const length=Number(response.headers.get('content-length'));
   if(length>maxBytes)throw Error('Fotografía demasiado grande');
   const blob=await response.blob();
   if(!blob.size||blob.size>maxBytes)throw Error('Fotografía demasiado grande o vacía');
   const bytes=new Uint8Array(await blob.slice(0,8).arrayBuffer());
   const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
   const png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
   if(!jpeg&&!png)throw Error('Formato no compatible. Usa JPEG o PNG.');
   return new File([blob],jpeg?'ticket.jpg':'ticket.png',{type:jpeg?'image/jpeg':'image/png'});
  }finally{busy=false}
 };
}
