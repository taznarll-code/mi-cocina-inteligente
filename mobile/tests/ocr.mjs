import {createWorker} from 'tesseract.js';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const langPath=fileURLToPath(new URL('../www/ocr/lang/',import.meta.url));
const lines=['MERCADONA, S.A.','07600 PALMA','19/12/2026','1 BAGUETTE          0,57','TOTAL               0,57'];
const source=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="700"><rect width="100%" height="100%" fill="white"/>'+lines.map((l,i)=>'<text x="75" y="'+(95+i*100)+'" font-family="DejaVu Sans" font-size="48" xml:space="preserve">'+l+'</text>').join('')+'</svg>');
const png=await sharp(source).png().toBuffer();
const worker=await createWorker('spa',1,{langPath,gzip:false,cacheMethod:'none'});
try{
 await worker.setParameters({tessedit_pageseg_mode:"6"});
 const {data}=await worker.recognize(png);
 assert.match(data.text,/BAGUETTE/i);assert.match(data.text,/07600/);assert.match(data.text,/0[,.]57/);
 console.log('PASS: Spanish OCR recognizes the synthetic receipt using the packaged language model');
}finally{await worker.terminate()}
