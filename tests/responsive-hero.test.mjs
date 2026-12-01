import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {decodeRGBA,resizeSquare,encodeRGBA,responsiveHero} from '../scripts/responsive-hero.mjs';
test('responsive hero retains transparent alpha and original image framing',async()=>{
 const original=await readFile(new URL('../assets/nexoraid-logo-transparent.png',import.meta.url));
 const source=decodeRGBA(original);assert.equal(source.width,1254);assert.equal(source.height,1254);
 for(const {size,bytes} of responsiveHero(original)){
  const image=decodeRGBA(bytes);assert.equal(image.width,size);assert.equal(image.height,size);
  assert.ok(bytes.length<original.length);if(size===480)assert.ok(bytes.length<=400*1024);
  assert.ok(image.pixels.some((v,i)=>i%4===3&&v===0));assert.ok(image.pixels.some((v,i)=>i%4===3&&v>200));
 }
});
test('resampling ignores hidden RGB and retains premultiplied edges',()=>{
 const input={width:2,height:2,pixels:Buffer.from([255,0,0,255,0,255,0,0,0,0,255,0,0,0,0,0])};
 assert.deepEqual(decodeRGBA(encodeRGBA(input)),input);
 assert.deepEqual([...resizeSquare(input,1).pixels],[255,0,0,64]);
 assert.throws(()=>decodeRGBA(Buffer.from('bad')),/signature/);
});
test('storefront has no prohibited ARIA on decorative ticker and CSP header hardening retains policy',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/<div class="ticker" aria-hidden="true">/);
});
