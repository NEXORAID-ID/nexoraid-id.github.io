import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('storefront catalog failure offers a retry and still fences checkout',async()=>{
 const s=await read('app.js');assert.match(s,/retry\.textContent='Coba lagi'/);assert.match(s,/retry\.addEventListener\('click',\(\)=>location\.reload\(\)\)/);assert.match(s,/if\(!catalogue\.live\)/);
});
test('portal timestamps consistently use WIB',async()=>{
 const s=await read('v4/portal.mjs');assert.doesNotMatch(s,/new Date\([^)]*\)\.toLocaleString\('id-ID'\)/);assert.match(s,/timeZone:'Asia\/Jakarta'/);
});
test('order and ticket polling expose transient failures without changing payment state',async()=>{
 const portal=await read('v4/portal.mjs'),ticket=await read('v4/portal-customer-sync.mjs');assert.match(portal,/Status terbaru belum dapat diperiksa/);assert.match(ticket,/data-ticket-poll-error/);assert.match(ticket,/Tautan yang ditampilkan adalah status terakhir/);
});

test('dashboard initialization isolates unavailable catalog and order listing',async()=>{const s=await read('v4/portal.mjs');assert.ok(s.includes('const cat=refreshCatalog().catch(()=>{})'));assert.ok(s.includes("await load().then(()=>status('Terhubung.')).catch(()=>{});await cat"));assert.ok(s.includes('if(!raw||!catalog.length)return !!raw'));assert.ok(s.includes('catch{showLoadError(host,shopView);return;}'));});

test('online event does not claim backend success before an authenticated order read',async()=>{const s=await read('v4/portal.mjs');const connection=s.match(/function syncConnection\(\)\{[^}]*\}/)?.[0];assert.ok(connection);assert.doesNotMatch(connection,/status\(/);assert.ok(s.includes("await load().then(()=>status('Terhubung.')).catch(()=>{})"));});
