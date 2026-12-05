const CACHE='nexo-portal-offline-v3',FALLBACK='/portal-offline.html',MARKER='nexo-static-offline-v3';
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const response=await fetch(FALLBACK,{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes('text/html'))throw Error('Offline shell unavailable');
 // Only the public, bounded, explicitly marked offline document is cached.
 const html=await response.clone().text();
 if(html.length>16384||!html.includes('content="'+MARKER+'"')||!html.includes('Koneksi terputus')||/<(?:script|form|iframe)\b/i.test(html))throw Error('Unexpected offline shell');
 const c=await caches.open(CACHE);await c.put(FALLBACK,response);
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>k.startsWith('nexo-portal-offline-')&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim();})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||e.request.mode!=='navigate'||u.origin!==self.location.origin||u.pathname!=='/portal.html')return;e.respondWith(fetch(e.request,{cache:'no-store'}).catch(async()=>{const c=await caches.open(CACHE);return await c.match(FALLBACK)||Response.error();}));});
