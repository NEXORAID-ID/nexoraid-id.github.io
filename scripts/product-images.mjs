import {lstat,readFile} from 'node:fs/promises';
import path from 'node:path';
import {productImagePath} from '../catalog.js';
const MAX_BYTES=512*1024;
export function rasterSignatureMatches(name,bytes){
 if(name.endsWith('.png'))return bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.subarray(12,16).toString('ascii')==='IHDR';
 if(name.endsWith('.jpg'))return bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217;
 if(name.endsWith('.webp'))return bytes.length>=16&&bytes.subarray(0,4).toString('ascii')==='RIFF'&&bytes.subarray(8,12).toString('ascii')==='WEBP';
 return false;
}
export async function validateProductImages(services,root){
 const seen=new Set();
 for(const s of services){
  if(s.product_image==null)continue;
  const relative=productImagePath(s);
  if(!relative||seen.has(relative))throw Error('Invalid or duplicate product image: '+s.id);
  seen.add(relative);
  const full=path.join(root,relative),meta=await lstat(full);
  if(!meta.isFile()||meta.isSymbolicLink()||meta.size<4||meta.size>MAX_BYTES)throw Error('Unsafe or oversized product image: '+s.id);
  if(!rasterSignatureMatches(relative,await readFile(full)))throw Error('Product image format mismatch: '+s.id);
 }
 return seen.size;
}
