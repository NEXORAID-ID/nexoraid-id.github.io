import http from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import {mkdirSync,realpathSync,existsSync} from 'node:fs';
import {resolve,extname,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {isIP} from 'node:net';
import {DatabaseSync} from 'node:sqlite';
import worker from '../v4/worker.mjs';
import {openDatabase} from './sqlite.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.csv':'text/csv; charset=utf-8','.txt':'text/plain; charset=utf-8','.xml':'application/xml'};
export async function createApp(config=process.env){
 const origin=new URL(config.PUBLIC_ORIGIN);
 if(origin.protocol!=='https:'||origin.origin!==config.PUBLIC_ORIGIN||origin.username||origin.password)throw Error('PUBLIC_ORIGIN must be exact HTTPS origin');
 for(const k of ['OWNER_DISCORD_ID','DISCORD_CLIENT_ID'])if(!/^\d{17,20}$/.test(config[k]||''))throw Error('Missing '+k);
 for(const k of ['DISCORD_CLIENT_SECRET','DISCORD_MEMBERSHIP_BOT_TOKEN'])if(!config[k])throw Error('Missing '+k);
 for(const k of ['NEXORAID_BOT_API_KEY','NEXORAID_TICKET_MACHINE_KEY'])if(!/^[a-f0-9]{64}$/i.test(config[k]||''))throw Error('Invalid '+k);
 if(config.NEXORAID_BOT_API_KEY===config.NEXORAID_TICKET_MACHINE_KEY)throw Error('Machine and actor keys must differ');
 const assets=await realpath(resolve(root,'dist'));
 const data=resolve(config.NEXORAID_DATA_DIR||resolve(root,'../nexoraid-private-data'));
 if(data===assets||data.startsWith(assets+sep)||data===root||data.startsWith(root+sep))throw Error('Data must be outside application and document root');
 mkdirSync(data,{recursive:true,mode:0o700});
 if(realpathSync(data)!==data)throw Error('Use a real non-symlink private data directory');
 const file=resolve(data,'nexoraid.sqlite');
 if(config.NEXORAID_ALLOW_FRESH_DB==='true'&&existsSync(file))throw Error('Fresh initialization only permitted for absent database; unset flag after initialization');
 process.umask(0o077);
 const {db,close}=openDatabase(file,{allowFresh:config.NEXORAID_ALLOW_FRESH_DB==='true'});
 const rate=new DatabaseSync(resolve(data,'edge-limit.sqlite'));
 rate.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS limits(lane TEXT, key TEXT, bucket INTEGER, n INTEGER, PRIMARY KEY(lane,key,bucket))');
 function limiter(lane,max){return {async limit({key}){
  const bucket=Math.floor(Date.now()/60000);
  rate.prepare('DELETE FROM limits WHERE bucket<?').run(bucket-1);
  const r=rate.prepare('INSERT INTO limits VALUES(?,?,?,1) ON CONFLICT(lane,key,bucket) DO UPDATE SET n=n+1 RETURNING n').get(lane,key,bucket);
  return {success:r.n<=max};
 }}}
 const env={...config,DB:db,PUBLIC_RATE_LIMIT_REQUIRED:'true',PUBLIC_CATALOG_LIMIT:limiter('catalog',120),PUBLIC_OAUTH_LIMIT:limiter('oauth',20),MAINTENANCE_MODE:config.MAINTENANCE_MODE==='false'?'false':'true',DIRECT_CHECKOUT_ENABLED:config.DIRECT_CHECKOUT_ENABLED==='true'?'true':'false',ASSETS:{async fetch(req){
  try{
   const p=decodeURIComponent(new URL(req.url).pathname);
   if(p.includes('\\')||p.split('/').some(s=>s.startsWith('.')))return new Response(null,{status:404});
   const target=await realpath(resolve(assets,'.'+p));
   if(!target.startsWith(assets+sep)||!mime[extname(target)]||!(await stat(target)).isFile())return new Response(null,{status:404});
   return new Response(req.method==='HEAD'?null:await readFile(target),{headers:{'content-type':mime[extname(target)],'x-content-type-options':'nosniff','cache-control':'no-cache'}});
  }catch{return new Response(null,{status:404});}
 }}};
 const server=http.createServer(async(req,res)=>{
  try{
   if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\')){res.writeHead(400).end();return;}
   const url=new URL(req.url,origin);
   if(url.origin!==origin.origin){res.writeHead(400).end();return;}
   const headers=new Headers();
   for(const [k,v] of Object.entries(req.headers))if(v!==undefined&&!['cf-connecting-ip','x-forwarded-for','x-real-ip','forwarded','connection','transfer-encoding'].includes(k))headers.set(k,Array.isArray(v)?v.join(', '):v);
   // Never trust arbitrary client IP headers. Behind Passenger default is shared proxy IP.
   const ip=req.socket.remoteAddress||'';
   if(!isIP(ip)){res.writeHead(503).end();return;}
   headers.set('cf-connecting-ip',ip);
   const chunks=[];let size=0;
   if(!['GET','HEAD'].includes(req.method)){
    for await(const chunk of req){size+=chunk.length;if(size>600000){res.writeHead(413).end();return;}chunks.push(chunk);}
   }
   const request=new Request(url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
   const response=await worker.fetch(request,env);
   const h={};for(const [k,v] of response.headers)if(k!=='set-cookie')h[k]=v;
   const cookies=response.headers.getSetCookie();if(cookies.length)h['set-cookie']=cookies;
   res.writeHead(response.status,h);
   if(req.method==='HEAD'||!response.body)res.end();else Readable.fromWeb(response.body).pipe(res);
  }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 server.on('close',()=>{close();rate.close()});
 return server;
}
export async function start(){
 const server=await createApp();
 const port=Number(process.env.PORT||3000);
 server.listen(port,()=>console.log('NEXORAID Node server ready'));
}
