// Dependency-free build-only resampling of the existing non-interlaced RGBA8 hero.
// Preserve the full original PNG for social cards and archival use. No network or new artwork.
import {inflateSync,deflateSync} from 'node:zlib';
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const table=Uint32Array.from({length:256},(_,i)=>{for(let n=0;n<8;n++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
function crc(b){let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length,0);type.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc(out.subarray(4,8+data.length)),8+data.length);return out;}
function paeth(a,b,c){const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);return da<=db&&da<=dc?a:db<=dc?b:c;}
export function decodeRGBA(input){
 if(!input.subarray(0,8).equals(signature))throw Error('Hero PNG signature mismatch');
 let width,height,parts=[],end=false;
 for(let offset=8;offset+12<=input.length;){
  const n=input.readUInt32BE(offset),type=input.toString('ascii',offset+4,offset+8),start=offset+8,next=start+n+4;
  if(next>input.length||crc(input.subarray(offset+4,start+n))!==input.readUInt32BE(start+n))throw Error('Corrupt hero PNG chunk');
  const d=input.subarray(start,start+n);
  if(type==='IHDR'){if(n!==13||width||d[8]!==8||d[9]!==6||d[10]||d[11]||d[12])throw Error('Expected non-interlaced RGBA8 hero');width=d.readUInt32BE(0);height=d.readUInt32BE(4);if(!width||!height||width>4096||height>4096)throw Error('Hero dimension limit');}
  else if(type==='IDAT')parts.push(d);else if(type==='IEND'){end=true;break;}
  offset=next;
 }
 if(!end||!width||!parts.length)throw Error('Incomplete hero PNG');
 const stride=width*4,raw=inflateSync(Buffer.concat(parts),{maxOutputLength:(stride+1)*height});
 if(raw.length!==(stride+1)*height)throw Error('Unexpected hero data length');
 const pixels=Buffer.alloc(stride*height);
 for(let y=0;y<height;y++){
  const k=y*(stride+1),filter=raw[k];if(filter>4)throw Error('Invalid PNG row filter');
  for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=4?pixels[i-4]:0,b=y?pixels[i-stride]:0,c=y&&x>=4?pixels[i-stride-4]:0;
   pixels[i]=(raw[k+1+x]+(filter===0?0:filter===1?a:filter===2?b:filter===3?((a+b)>>1):paeth(a,b,c)))&255;}
 }
 return {width,height,pixels};
}
export function resizeSquare({width,height,pixels},size){
 if(width!==height||!Number.isInteger(size)||size<1||size>width)throw Error('Invalid square resize');
 const dst=Buffer.alloc(size*size*4),ratio=width/size;
 // Area average with alpha-weighted color, avoiding black fringes around glow.
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const x0=x*ratio,x1=(x+1)*ratio,y0=y*ratio,y1=(y+1)*ratio;
  let a=0,r=0,g=0,b=0,w=0;
  for(let sy=Math.floor(y0);sy<Math.min(height,Math.ceil(y1));sy++)for(let sx=Math.floor(x0);sx<Math.min(width,Math.ceil(x1));sx++){
   const weight=(Math.min(x1,sx+1)-Math.max(x0,sx))*(Math.min(y1,sy+1)-Math.max(y0,sy)),i=(sy*width+sx)*4,alpha=pixels[i+3]*weight;
   w+=weight;a+=alpha;r+=pixels[i]*alpha;g+=pixels[i+1]*alpha;b+=pixels[i+2]*alpha;
  }
  const i=(y*size+x)*4;dst[i+3]=Math.round(a/w);
  if(dst[i+3]&&a){dst[i]=Math.round(r/a);dst[i+1]=Math.round(g/a);dst[i+2]=Math.round(b/a);}
 }
 return {width:size,height:size,pixels:dst};
}
export function encodeRGBA({width,height,pixels}){
 const stride=width*4,raw=Buffer.alloc((stride+1)*height);
 const candidates=Array.from({length:5},()=>Buffer.alloc(stride));
 for(let y=0;y<height;y++){
  const scores=[0,0,0,0,0],offset=y*stride;
  for(let x=0;x<stride;x++){const i=offset+x,a=x>=4?pixels[i-4]:0,b=y?pixels[i-stride]:0,c=y&&x>=4?pixels[i-stride-4]:0;const prediction=[0,a,b,(a+b)>>1,paeth(a,b,c)];for(let k=0;k<5;k++){const v=(pixels[i]-prediction[k])&255;candidates[k][x]=v;scores[k]+=Math.min(v,256-v);}}
  let best=0;for(let k=1;k<5;k++)if(scores[k]<scores[best])best=k;raw[y*(stride+1)]=best;candidates[best].copy(raw,y*(stride+1)+1);
 }
 const h=Buffer.alloc(13);h.writeUInt32BE(width,0);h.writeUInt32BE(height,4);h[8]=8;h[9]=6;
 return Buffer.concat([signature,chunk('IHDR',h),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
export function responsiveHero(input){const original=decodeRGBA(input);return [480,768].map(size=>({size,bytes:encodeRGBA(resizeSquare(original,size))}));}
