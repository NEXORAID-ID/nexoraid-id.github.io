import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir,writeFile,rm,symlink,realpath} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {productImagePath,productImageHTML} from '../catalog.js';import {validateProductImages,rasterSignatureMatches} from '../scripts/product-images.mjs';
async function linkFixture(target,link,png,kind){
 try{await symlink(target,link,kind);return {};}
 catch(error){
  if(process.platform!=='win32'||error.code!=='EPERM')throw error;
  if(kind==='dir'){
   await mkdir(link);await writeFile(path.join(link,'product-fixture.png'),png);
   const root=await realpath(path.dirname(link)),file=path.join(root,'assets','product-fixture.png');
   return {resolve:p=>p===file?Promise.resolve(path.join(target,'product-fixture.png')):realpath(p)};
  }
  await writeFile(link,png);
  return {stat:async()=>({isFile:()=>true,isSymbolicLink:()=>true,size:png.length})};
 }
}
const s={id:'fixture',name:'Example <unsafe>',product_image:'assets/product-fixture.png'};
test('approved images must match exact SKU and use local raster path',()=>{assert.equal(productImagePath(s),s.product_image);assert.match(productImageHTML(s),/Example &lt;unsafe&gt;/);for(const v of ['https://example.com/x.png','assets/../fixture.png','assets/product-other.png','assets/product-fixture.svg','assets/product-fixture.png?x=1']){assert.equal(productImagePath({...s,product_image:v}),null);assert.equal(productImageHTML({...s,product_image:v}),'');}assert.equal(productImageHTML({id:'fixture',name:'fixture'}),'');});
test('build image checks reject unapproved paths, missing, symbolic and oversized assets',async()=>{const root=await mkdtemp(path.join(tmpdir(),'nexo-img-'));try{await mkdir(path.join(root,'assets'));const file=path.join(root,s.product_image);assert.equal(await validateProductImages([{id:'fixture'}],root),0);await assert.rejects(validateProductImages([s],root));await writeFile(file,Buffer.alloc(24));await assert.rejects(validateProductImages([s],root),/format mismatch/);const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC','base64');await writeFile(file,png);assert.equal(await validateProductImages([s],root),1);await writeFile(file,Buffer.alloc(512*1024+1));await assert.rejects(validateProductImages([s],root),/oversized/);await rm(file);await writeFile(path.join(root,'outside.png'),png);const io=await linkFixture(path.join(root,'outside.png'),file,png);await assert.rejects(validateProductImages([s],root,io),/Unsafe/);}finally{await rm(root,{recursive:true,force:true});}});

test('raster validation rejects truncated PNG and malformed or animated WebP',()=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGOsMIpiYGBgYmBgYGBgAAAMeAEIOmMEmQAAAABJRU5ErkJggg==','base64');
 const webp=Buffer.from('UklGRjQAAABXRUJQVlA4ICgAAABwAQCdASoCAAIAAUAmJZgCdAFAAAD+82mNaTSLz/8Q5/W3/cpmAAAA','base64');
 assert.equal(rasterSignatureMatches('fixture.png',png),true);assert.equal(rasterSignatureMatches('fixture.png',png.subarray(0,24)),false);
 const corrupt=Buffer.from(png);corrupt[30]^=1;assert.equal(rasterSignatureMatches('fixture.png',corrupt),false);
 assert.equal(rasterSignatureMatches('fixture.webp',webp),true);
 for(const change of [b=>b.writeUInt32LE(0,4),b=>b.writeUInt32LE(9999,16),b=>b.write('ANIM',12),b=>b.writeUInt16LE(8192,26)]){
  const bad=Buffer.from(webp);change(bad);assert.equal(rasterSignatureMatches('fixture.webp',bad),false);
 }
});
test('catalog image cannot escape through a symlinked assets directory',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'nexo-link-')),outside=await mkdtemp(path.join(tmpdir(),'nexo-out-'));try{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGOsMIpiYGBgYmBgYGBgAAAMeAEIOmMEmQAAAABJRU5ErkJggg==','base64');
 await writeFile(path.join(outside,'product-fixture.png'),png);const io=await linkFixture(outside,path.join(root,'assets'),png,'dir');
 await assert.rejects(validateProductImages([s],root,io),/Unsafe/);
 }finally{await rm(root,{recursive:true,force:true});await rm(outside,{recursive:true,force:true});}
});
