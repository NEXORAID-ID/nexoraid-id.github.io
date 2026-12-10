import {lowInvoiceReadySQL} from './low-invoice-policy.mjs';
import {canonicalCartItems,matchesCartSnapshot} from './cart-shape.mjs';
import {sharedCartEnabled} from './shared-cart-policy.mjs';
import {sharedCart} from './shared-cart.mjs';
import {services} from '../services-data.js';
import {registryEnabled,registryReady,registryServices} from './candidates/catalog-product-registry.mjs';
import {fixedPriceValue,catalogParentId,mabarQuantityExtra} from '../catalog.js';
import {directInvoiceStatements,directCheckoutEnabled,serviceFeeSQL,allocateCheckoutFee} from './direct-checkout.mjs';
import {checkoutTotals} from './checkout-fee.mjs';
import {csvText} from './portal-ui.mjs';
import {inventoryEnabled,inventoryReady} from './catalog-inventory.mjs';
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const err=(error,s=400)=>json({error},s);
export function normalizeCart(items,available=services){
 const normalized=canonicalCartItems(items);
 return normalized&&normalized.every(x=>available.some(s=>s.id===x.service_id&&s.orderable!==false))?normalized:null;
}
// All D1 order entry points share the same per-customer request namespace.
async function legacyOrderId(customerId,key){
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(customerId+':'+key))),n=>n.toString(16).padStart(2,'0')).join('');
 return [digest.slice(0,8),digest.slice(8,12),'4'+digest.slice(13,16),'8'+digest.slice(17,20),digest.slice(20,32)].join('-');
}
export async function createCheckout({env,user,items,key,single=false,cartRevision,recoveryOnly=false,expectedPrices}){
 const db=env.DB;
 items=canonicalCartItems(items);
 if(!items||typeof key!=='string'||!/^[a-zA-Z0-9_-]{16,80}$/.test(key)||single&&items.length!==1)return err('Layanan, jumlah atau ID permintaan tidak valid.');
 if(cartRevision!==undefined&&(single||typeof cartRevision!=='string'||cartRevision!==key||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(cartRevision)))return err('Revisi keranjang tidak valid.');
 if(typeof recoveryOnly!=='boolean')return err('Mode pemulihan tidak valid.');
 const signature=JSON.stringify(items),legacyId=await legacyOrderId(user.id,key);
 // Candidate-only preview. Never expose this as a payable invoice.
 const preview=env.CHECKOUT_FEE_PREVIEW==='true';
 // Do not commit an order if preview is requested against an unmigrated
 // database: a post-commit lookup failure would make the result ambiguous.
 if(preview){
  try{
   const schema=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='checkout_service_fees'").first();
   const trigger=await db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name='checkout_service_fee_snapshot'").first();
   if(schema?.name!=='checkout_service_fees'||trigger?.name!=='checkout_service_fee_snapshot')return err('Estimasi biaya layanan belum siap.',503);
  }catch{return err('Estimasi biaya layanan belum siap.',503);}
 }
 const response=async(id,rows,replayed,legacy=false)=>{
  let pricing={};
  if(preview){
   const snapshot=legacy?null:await db.prepare('SELECT amount FROM checkout_service_fees WHERE checkout_id=?').bind(id).first();
   pricing={checkout_pricing:{...checkoutTotals(rows,{fee:snapshot?.amount??0}),status:'estimate_only',fee_snapshot_present:Boolean(snapshot)}};
  }
  if(!preview&&rows.some(o=>o.service_fee===500))pricing={checkout_pricing:{status:rows.every(o=>Number.isSafeInteger(o.invoice_amount))?'payable':'quote_pending',service_fee:500,total:rows.every(o=>Number.isSafeInteger(o.invoice_amount))?rows.reduce((n,o)=>n+o.invoice_amount,0):null}};
  return json(single?{order:rows[0],...pricing,...(replayed?{replayed:true}:{})}:{checkout_id:id,orders:rows,...pricing,...(replayed?{replayed:true}:{})},replayed?200:201);
 };
 const replay=async(replayed=true)=>{
  const g=await db.prepare('SELECT id,signature FROM checkout_groups WHERE customer_id=? AND request_id=?').bind(user.id,key).first();
  if(g){
   if(g.signature!==signature)return err('ID permintaan sudah digunakan untuk order lain.',409);
   const rows=(await db.prepare("SELECT o.id,o.service_id,o.quantity,o.catalog_price,o.estimate,o.status,f.amount AS invoice_amount,f.state AS payment_state,EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout') AS direct_checkout,"+serviceFeeSQL+" AS service_fee FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id JOIN checkout_items i ON i.order_id=o.id WHERE i.checkout_id=? AND o.customer_id=? ORDER BY o.service_id").bind(g.id,user.id).all()).results;
   if(!matchesCartSnapshot(rows,signature))throw Error('checkout_integrity');
   return response(g.id,rows,replayed);
  }
  // Existing single orders predate the shared registry. Preserve their ID and
  // never create another order if that historical request is retried via cart.
  const old=await db.prepare("SELECT o.id,o.service_id,o.quantity,o.catalog_price,o.estimate,o.status,f.amount AS invoice_amount,f.state AS payment_state,EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout') AS direct_checkout,"+serviceFeeSQL+" AS service_fee FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id WHERE o.id=? AND o.customer_id=?").bind(legacyId,user.id).first();
  if(!old)return null;
  if(items.length!==1||old.service_id!==items[0].service_id||old.quantity!==items[0].quantity)return err('ID permintaan sudah digunakan untuk order lain.',409);
  return response(old.id,[old],true,true);
 };
 // Previously committed orders remain recoverable after catalogue retirement.
 const old=await replay();if(old)return old;
 if(recoveryOnly)return err('Pesanan belum ditemukan. Tidak ada pesanan baru yang dibuat melalui pemulihan.',404);
 if(expectedPrices!==undefined&&(!Array.isArray(expectedPrices)||expectedPrices.length!==items.length||expectedPrices.some(p=>!p||Object.keys(p).length!==2||!Object.hasOwn(p,'unit_amount')||!items.some(i=>i.service_id===p.service_id)||!(p.unit_amount===null||Number.isSafeInteger(p.unit_amount)&&p.unit_amount>0&&p.unit_amount<=999999999))||new Set(expectedPrices.map(p=>p.service_id)).size!==items.length))return err('Snapshot harga tidak valid.');
 const registry=registryEnabled(env);if(registry&&!await registryReady(db))return err('Registry produk belum siap.',503);
 const available=registry?[...services,...await registryServices(db)]:services;
 if(!normalizeCart(items,available))return err('Layanan atau jumlah tidak valid.');
 if(items.some(i=>available.find(s=>s.id===i.service_id)?.registry_product)&&expectedPrices===undefined)return err('Konfirmasi harga produk terbaru diperlukan.',409);
 if(cartRevision!==undefined&&!sharedCartEnabled(env))return err('Keranjang akun belum tersedia.',503);
 if(inventoryEnabled(env)&&!await inventoryReady(db))return err('Inventory belum siap.',503);
 // Owner policy 2026-12-01: authenticated customers can order without guild membership.
 // The transactional outbox persists until Discord delivery is possible; role checks remain separate.
 const id=crypto.randomUUID(),t=Math.floor(Date.now()/1000);
 // Check the account draft inside the same write transaction. A stale revision
 // violates the mandatory signature column before any order/outbox can be created.
 const group=cartRevision===undefined?db.prepare('INSERT INTO checkout_groups VALUES(?,?,?,?,?,?)').bind(id,user.id,key,signature,items.length,t):db.prepare('INSERT INTO checkout_groups VALUES(?,?,?,CASE WHEN EXISTS(SELECT 1 FROM customer_cart_drafts WHERE user_id=? AND revision=? AND items=?) THEN ? ELSE NULL END,?,?)').bind(id,user.id,key,user.id,cartRevision,signature,signature,items.length,t);
 const statements=[group],orderIds=[];
 for(const item of items){
  const service=available.find(s=>s.id===item.service_id),orderId=items.length===1?legacyId:crypto.randomUUID();
  // Evaluate the CURRENT override and price inside the same D1 transaction as
  // the quota trigger, order, ticket outbox and audit. No pre-read pricing.
  if(service.registry_product){
   statements.push(db.prepare(`INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at)
    SELECT ?,?,service_id,?,CASE WHEN unit IS NULL THEN 'Sesuai Request' ELSE 'Rp'||replace(printf('%,d',unit),',','.') END,unit*?,?,? FROM (
     SELECT r.service_id,r.kind,CASE WHEN r.unit_amount IS NULL THEN NULL ELSE MAX(1,r.unit_amount*(100-CASE WHEN p.promo_start<=? AND ?<p.promo_end AND ?>=p.promo_min_quantity THEN p.promo_percent ELSE 0 END)/100) END AS unit
     FROM catalog_product_registry r LEFT JOIN service_policies p ON p.service_id=r.service_id WHERE r.service_id=? AND r.state='active' AND r.revision=?
    ) WHERE unit IS ? AND (kind='joki' OR unit IS NULL OR unit>=10000 OR ${lowInvoiceReadySQL})`).bind(orderId,user.id,item.quantity,item.quantity,t,t,t,t,item.quantity,item.service_id,service.revision,expectedPrices.find(p=>p.service_id===item.service_id).unit_amount),db.prepare('INSERT INTO checkout_items VALUES(?,?)').bind(id,orderId),db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,'order:create',?,?)").bind(user.id,orderId,t));orderIds.push(orderId);continue;
  }
  statements.push(db.prepare(`INSERT INTO orders(id,customer_id,service_id,quantity,catalog_price,estimate,created_at,updated_at)
   SELECT ?,?,?,?,CASE WHEN unit IS NULL THEN ? ELSE 'Rp'||replace(printf('%,d',unit),',','.') END,unit*?+CASE WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type='view' AND name='mabar_bonus_policy_v35') THEN ? ELSE 0 END,?,?
   FROM (SELECT CASE WHEN COALESCE(c.amount,base.amount) IS NULL THEN NULL
    ELSE MAX(1,COALESCE(c.amount,base.amount)*(100-CASE WHEN p.service_id IS NULL THEN COALESCE(c.promo_percent,0) WHEN p.promo_start<=base.at AND base.at<p.promo_end AND base.quantity>=p.promo_min_quantity THEN p.promo_percent ELSE 0 END)/100) END AS unit
    FROM (SELECT ? AS amount,? AS at,? AS quantity,? AS service_id) base LEFT JOIN catalog_overrides c ON c.service_id=base.service_id LEFT JOIN service_policies p ON p.service_id=base.service_id)
   WHERE NOT EXISTS(SELECT 1 FROM catalog_overrides parent WHERE parent.service_id=? AND parent.enabled=0)
   AND (?=0 OR unit IS ?)`)
   .bind(orderId,user.id,item.service_id,item.quantity,service.price,item.quantity,mabarQuantityExtra(item.service_id,item.quantity),t,t,fixedPriceValue(service.price),t,item.quantity,item.service_id,catalogParentId(service),expectedPrices===undefined?0:1,expectedPrices?.find(p=>p.service_id===item.service_id)?.unit_amount??null),
   db.prepare('INSERT INTO checkout_items VALUES(?,?)').bind(id,orderId),
   db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) VALUES(?,'order:create',?,?)").bind(user.id,orderId,t));
  orderIds.push(orderId);
 }
 if(directCheckoutEnabled(env)){
  statements.push(allocateCheckoutFee(db,{checkoutId:id,owner:env.OWNER_DISCORD_ID,time:t}));
 }
 // Assert the exact persisted estimate plus its actual fee can fit the invoice.
 // checkout_items.order_id is NOT NULL: a violating checkout rolls back the whole batch.
 statements.push(db.prepare("INSERT INTO checkout_items(checkout_id,order_id) SELECT ?,NULL WHERE EXISTS(SELECT 1 FROM checkout_items i JOIN orders o ON o.id=i.order_id WHERE i.checkout_id=? AND o.estimate IS NOT NULL AND (typeof(o.estimate)<>'integer' OR o.estimate<1 OR o.estimate>999999999-("+serviceFeeSQL+")))").bind(id,id));
 if(directCheckoutEnabled(env))for(const orderId of orderIds)statements.push(...directInvoiceStatements(db,{id:orderId,owner:env.OWNER_DISCORD_ID,time:t}));
 try{await db.batch(statements);}catch(e){
  const existing=await replay();if(existing)return existing;
  const reason=String(e?.message);
  if(cartRevision!==undefined&&reason.includes('NOT NULL constraint failed: checkout_groups.signature'))return err('Keranjang akun berubah. Muat ulang sebelum checkout.',409);
  if(reason.includes('ticket_closure_pending'))return err('Tiket sebelumnya sedang ditutup. Coba kembali setelah proses selesai.',409);
  if(reason.includes('NOT NULL constraint failed: checkout_items.order_id'))return err('Nominal pesanan melebihi batas invoice. Kurangi jumlah atau hubungi Owner.',409);
  if(reason.includes('checkout_quota'))return err('Maksimal lima permintaan per jam.',429);
  if(reason.includes('rental_stock_unavailable'))return err('Stok sewa tidak tersedia.',409);
  if(reason.includes('catalog_stock_unavailable'))return err('Stok produk tidak tersedia. Muat ulang katalog.',409);
  if(reason.includes('mabar_bonus_invalid'))return err('Harga Mabar tidak mencakup tambahan Penjoki. Hubungi admin.',409);
  if(reason.includes('catalog_disabled'))return err('Layanan sedang tidak tersedia.',409);
  // A guarded insert can omit the order; checkout_items' mandatory FK then rolls back the whole batch.
  if(reason.includes('FOREIGN KEY constraint failed')&&expectedPrices!==undefined)return err('Harga atau katalog berubah. Muat ulang katalog sebelum checkout.',409);
  if(reason.includes('FOREIGN KEY constraint failed')&&items.some(item=>catalogParentId(services.find(s=>s.id===item.service_id))))return err('Katalog berubah atau layanan sedang tidak tersedia. Muat ulang katalog.',409);
  throw e;
 }
 const committed=await replay(false);if(!committed)throw Error('checkout_commit_missing');return committed;
}
export function historyExportPeriod(params){
 const year=params.get('year'),month=params.get('month');
 if([...params.keys()].some(k=>!['year','month'].includes(k))||params.getAll('year').length>1||params.getAll('month').length>1||year!==null&&month!==null)return null;
 if(year===null&&month===null)return {start:null,end:null,label:''};
 const value=month??year,pattern=month!==null?/^\d{4}-(0[1-9]|1[0-2])$/:/^\d{4}$/;
 if(!pattern.test(value)||value.slice(0,4)<'2000'||value.slice(0,4)>'2100')return null;
 const y=Number(value.slice(0,4)),m=month!==null?Number(month.slice(5))-1:0;
 return {start:Date.UTC(y,m,1)/1000-25200,end:Date.UTC(y,m+(month!==null?1:12),1)/1000-25200,label:value};
}
export function deviceLabel(ua=''){return (/Android/i.test(ua)?'Android':/iPhone|iPad/i.test(ua)?'iOS':/Windows/i.test(ua)?'Windows':/Macintosh/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'Perangkat lain')+' · '+(/Edg\//i.test(ua)?'Edge':/Firefox|FxiOS/i.test(ua)?'Firefox':/Chrome|CriOS/i.test(ua)?'Chrome':/Safari/i.test(ua)?'Safari':'Browser');}
export async function customer({p,m,user,env,r,readBody,sessionHash}){
 const db=env.DB,t=Math.floor(Date.now()/1000);
 if(p==='/api/customer/history.csv'&&m==='GET'){
  // This export always represents the authenticated customer's own purchases,
  // regardless of staff privileges. Do not export staff, receipts or private notes.
  const params=new URL(r.url).searchParams,period=historyExportPeriod(params);
  if(!period)return err('Periode ekspor tidak valid.');
  const bind=[user.id];let where='o.customer_id=?';
  if(period.start!==null){where+=' AND o.created_at>=? AND o.created_at<?';bind.push(period.start,period.end);}
  const rows=(await db.prepare('SELECT o.id,o.service_id,o.quantity,o.catalog_price,o.status,o.created_at,f.amount AS invoice_amount,f.state AS payment_state FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id WHERE '+where+' ORDER BY o.created_at DESC,o.id DESC LIMIT 5001').bind(...bind).all()).results;
  if(rows.length>5000)return err('Riwayat melebihi 5000 transaksi. Gunakan parameter tahun (?year=YYYY) atau bulan (?month=YYYY-MM).',413);
  const status={requested:'Menunggu',claimed:'Ditugaskan',confirmed:'Dikonfirmasi',processing:'Dikerjakan',completed:'Selesai',cancelled:'Dibatalkan'};
  const payments={quoted:'Belum lunas',paid:'Lunas',refunded:'Dikembalikan'};
  const wib=t=>new Date(t*1000+25200000).toISOString().slice(0,19).replace('T',' ');
  const data=[['ID pesanan','Layanan','Jumlah','Harga katalog','Tagihan (Rp)','Status pembayaran','Status pesanan','Waktu WIB'],...rows.map(o=>[o.id,o.service_id,o.quantity,o.catalog_price,o.invoice_amount,payments[o.payment_state]||o.payment_state||'Belum ada tagihan',status[o.status]||o.status,wib(o.created_at)])];
  return new Response(csvText(data),{headers:{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="NEXORAID-riwayat'+(period.label?'-'+period.label:'')+'.csv"','cache-control':'no-store, private','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
 }
 if(p==='/api/customer/cart'){
  if(!sharedCartEnabled(env))return err('Keranjang akun belum tersedia.',503);
  const registry=registryEnabled(env);if(registry&&!await registryReady(db))return err('Registry produk belum siap.',503);
  const available=registry&&m==='POST'?[...services,...await registryServices(db)]:services;
  return sharedCart({db,user,m,readBody:()=>readBody(r),normalize:items=>normalizeCart(items,available)});
 }
 if(p==='/api/customer/saved'&&m==='GET'){
  const params=new URL(r.url).searchParams,after=params.get('after');
  if(params.getAll('after').length>1||[...params.keys()].some(k=>k!=='after')||after!==null&&!/^[a-zA-Z0-9_-]{1,128}$/.test(after))return err('Cursor favorit tidak valid.');
  const rows=(await db.prepare('SELECT service_id FROM saved_services WHERE user_id=? AND service_id>? ORDER BY service_id LIMIT 51').bind(user.id,after??'').all()).results;
  return json({saved:rows.slice(0,50).map(x=>x.service_id),next:rows.length>50?rows[49].service_id:null});
 }
 if(p==='/api/customer/saved'&&m==='POST'){
  const b=await readBody(r);if(typeof b?.saved!=='boolean'||typeof b.service_id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(b.service_id))return err('Layanan tidak valid.');
  // Removing a private saved ID never depends on registry availability or publication.
  if(!b.saved){await db.prepare('DELETE FROM saved_services WHERE user_id=? AND service_id=?').bind(user.id,b.service_id).run();return json({ok:true});}
  const registry=registryEnabled(env);if(registry&&!await registryReady(db))return err('Registry produk belum siap.',503);
  const available=registry?[...services,...await registryServices(db)]:services;
  if(!available.some(s=>s.id===b.service_id))return err('Layanan tidak valid.');
  await db.prepare('INSERT INTO saved_services VALUES(?,?,?) ON CONFLICT(user_id,service_id) DO NOTHING').bind(user.id,b.service_id,t).run();return json({ok:true});
 }
 if(p==='/api/customer/sessions'&&m==='GET'){const params=new URL(r.url).searchParams,before=params.get('before')??'';if(params.getAll('before').length>1||before&&!/^[a-f0-9-]{32,36}$/i.test(before))return err('Cursor sesi tidak valid.');const rows=(await db.prepare("WITH active AS (SELECT m.public_id,m.device,m.created_at,s.expires_at,s.token_hash FROM sessions s JOIN session_metadata m ON m.token_hash=s.token_hash WHERE s.user_id=? AND s.expires_at>?) SELECT * FROM active a WHERE (?='' OR EXISTS(SELECT 1 FROM active b WHERE b.public_id=? AND (a.created_at<b.created_at OR (a.created_at=b.created_at AND a.public_id>b.public_id)))) ORDER BY created_at DESC,public_id LIMIT 101").bind(user.id,t,before,before).all()).results;return json({sessions:rows.slice(0,100).map(({token_hash,...x})=>({...x,current:token_hash===sessionHash})),next:rows.length>100?rows[99].public_id:null});}
 if(p==='/api/customer/sessions/revoke'&&m==='POST'){const b=await readBody(r);if(typeof b?.id!=='string'||!/^[a-f0-9-]{32,36}$/i.test(b.id))return err('Sesi tidak valid.');const row=await db.prepare('SELECT s.token_hash FROM sessions s JOIN session_metadata m ON m.token_hash=s.token_hash WHERE m.public_id=? AND s.user_id=?').bind(b.id,user.id).first();if(!row)return err('Sesi tidak ditemukan.',404);if(row.token_hash===sessionHash)return err('Gunakan tombol keluar untuk sesi aktif.',409);await db.prepare('DELETE FROM sessions WHERE token_hash=? AND user_id=?').bind(row.token_hash,user.id).run();return json({ok:true});}
 if(p!=='/api/customer/checkout'||m!=='POST')return null;
 const b=await readBody(r);
 return createCheckout({env,user,items:b?.items,key:b?.request_id,cartRevision:b?.cart_revision,recoveryOnly:b?.recovery_only===undefined?false:b.recovery_only,expectedPrices:b?.expected_prices});
}
