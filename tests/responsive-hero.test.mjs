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
test('storefront category navigation is accessible, non-repetitive and uses internal category links',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
 const nav=html.match(/<nav class="ticker" aria-label="Kategori layanan utama">([\s\S]*?)<\/nav>/);
 assert.ok(nav);assert.doesNotMatch(nav[0],/role="marquee"/);
 const copy=nav[1].match(/<div class="ticker-group ticker-copy" aria-hidden="true" inert>([\s\S]*?)<\/div>/);
 assert.ok(copy);assert.doesNotMatch(copy[1],/<a\b/);
 assert.deepEqual([...copy[1].matchAll(/<span>([^<]+)<\/span>/g)].map(m=>m[1]),['GAMING','AKUN GAME','SOFTWARE','MOBILE']);
 const links=[...nav[1].matchAll(/<a href="layanan\.html\?category=([a-z]+)">/g)].map(m=>m[1]);
 assert.deepEqual(links,['gaming','accounts','software','mobile']);
});
