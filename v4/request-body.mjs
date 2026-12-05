// Keep the existing object-or-null contract for website and Discord callers.
const MAX_JSON_BYTES=4096;
export async function readJsonObject(request){
 const media=(request.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase();
 if(media!=='application/json')return null;
 const declared=request.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>MAX_JSON_BYTES))return null;
 if(request.bodyUsed||!request.body||request.body.locked)return null;
 let reader;let size=0;const chunks=[];
 try{
  reader=request.body.getReader();
  while(true){
   const {value,done}=await reader.read();if(done)break;
   size+=value.length;
   if(size>MAX_JSON_BYTES){void reader.cancel().catch(()=>{});return null;}
   chunks.push(value);
  }
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return value&&typeof value==='object'&&!Array.isArray(value)?value:null;
 }catch{return null;}finally{reader?.releaseLock();}
}
