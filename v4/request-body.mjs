// Keep the existing object-or-null contract for website and Discord callers.
const MAX_JSON_BYTES=4096;
export async function readJsonObject(request,{maxBytes=MAX_JSON_BYTES,timeoutMs=10000}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16384||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)return null;
 const media=(request.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase();
 if(media!=='application/json')return null;
 const declared=request.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>maxBytes))return null;
 if(request.bodyUsed||!request.body||request.body.locked)return null;
 let reader,timer;let size=0;const chunks=[];
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('body_timeout')),timeoutMs);});
 try{
  reader=request.body.getReader();
  while(true){
   const {value,done}=await Promise.race([reader.read(),deadline]);if(done)break;
   size+=value.length;
   if(size>maxBytes){void reader.cancel().catch(()=>{});return null;}
   chunks.push(value);
  }
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return value&&typeof value==='object'&&!Array.isArray(value)?value:null;
 }catch{if(reader)void reader.cancel().catch(()=>{});return null;}finally{clearTimeout(timer);reader?.releaseLock();}
}
