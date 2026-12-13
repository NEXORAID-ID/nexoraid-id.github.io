import {lstat,readFile,realpath} from 'node:fs/promises';
import path from 'node:path';
import {productImagePath} from '../catalog.js';
import {imageMime} from '../v4/collaboration.mjs';
const MAX_BYTES=512*1024;
const dimensions=(w,h)=>Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=4096&&h<=4096&&w*h<=16777216;
// Validate RIFF chunk boundaries and a static image frame, not just four magic bytes.
function validWebp(bytes){
 if(bytes.length<20||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)+8!==bytes.length)return false;
 let p=12,frame=false,canvas=null;
 while(p+8<=bytes.length){
  const type=bytes.toString('ascii',p,p+4),size=bytes.readUInt32LE(p+4),start=p+8,end=start+size,next=end+(size&1);
  if(end>bytes.length||next>bytes.length||((size&1)&&bytes[end]!==0))return false;
  if(type==='ANIM'||type==='ANMF')return false;
  if(type==='VP8X'){
   if(p!==12||size!==10||canvas||frame||bytes[start]&2)return false;
   canvas=[1+bytes.readUIntLE(start+4,3),1+bytes.readUIntLE(start+7,3)];if(!dimensions(...canvas))return false;
  }else if(type==='VP8 '||type==='VP8L'){
   if(frame)return false;
   let w,h;
   if(type==='VP8 '){
    if(size<=10||(bytes[start]&1)||bytes[start+3]!==0x9d||bytes[start+4]!==1||bytes[start+5]!==0x2a)return false;
    w=bytes.readUInt16LE(start+6)&0x3fff;h=bytes.readUInt16LE(start+8)&0x3fff;
   }else{
    if(size<=5||bytes[start]!==0x2f)return false;
    const bits=bytes.readUInt32LE(start+1);if(bits>>>29)return false;
    w=(bits&0x3fff)+1;h=((bits>>>14)&0x3fff)+1;
   }
   if(!dimensions(w,h)||canvas&&(canvas[0]!==w||canvas[1]!==h))return false;frame=true;
  }
  p=next;
 }
 return p===bytes.length&&frame;
}
export function rasterSignatureMatches(name,bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length>MAX_BYTES)return false;
 if(name.endsWith('.png'))return imageMime(bytes)==='image/png'&&dimensions(bytes.readUInt32BE(16),bytes.readUInt32BE(20));
 if(name.endsWith('.jpg')){
  if(imageMime(bytes)!=='image/jpeg')return false;
  let p=2;while(p<bytes.length){while(bytes[p]===255)p++;const marker=bytes[p++],size=bytes.readUInt16BE(p);
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker))return dimensions(bytes.readUInt16BE(p+5),bytes.readUInt16BE(p+3));
   p+=size;
  }return false;
 }
 if(name.endsWith('.webp'))return validWebp(bytes);
 return false;
}
export async function validateProductImages(services,root,{stat=lstat,resolve=realpath,read=readFile}={}){
 const seen=new Set(),base=await resolve(root);
 for(const s of services){
  if(s.product_image==null)continue;
  const relative=productImagePath(s);
  if(!relative||seen.has(relative))throw Error('Invalid or duplicate product image: '+s.id);
  seen.add(relative);
  const full=path.join(base,relative),meta=await stat(full);
  if(!meta.isFile()||meta.isSymbolicLink()||meta.size<4||meta.size>MAX_BYTES||await resolve(full)!==full)throw Error('Unsafe or oversized product image: '+s.id);
  if(!rasterSignatureMatches(relative,await read(full)))throw Error('Product image format mismatch: '+s.id);
 }
 return seen.size;
}
