// CI-only Worker. Never use this entrypoint for a remote deployment.
// Uses real local D1/workerd bindings, synthetic identities, no Discord calls.
import worker from '../v4/worker.mjs';
import {exerciseSeller} from './d1-seller-runtime.mjs';
const origin='https://staging.invalid',owner='111111111111111111',customer='444444444444444444',guild='1487728359482851348',key='b'.repeat(64);
const token='a'.repeat(72);
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),n=>n.toString(16).padStart(2,'0')).join('');
export default {async fetch(request,bindings){
 const url=new URL(request.url);
 if(url.pathname==='/ready')return new Response('ready');
 if(url.pathname!=='/run'||bindings.PUBLIC_ORIGIN!==origin)return new Response('not found',{status:404});
 let checks=0;
 const eq=(actual,expected,label)=>{if(actual!==expected)throw Error(label+': expected '+expected+', got '+actual);checks++;};
 const db=bindings.DB;
 const env={DB:db,CHECKOUT_FEE_PREVIEW:'true',PUBLIC_ORIGIN:origin,OWNER_DISCORD_ID:owner,NEXORAID_BOT_API_KEY:key,DISCORD_MEMBERSHIP_BOT_TOKEN:'synthetic-local',DISCORD_MEMBERSHIP_FETCH:async url=>Response.json({user:{id:url.split('/').at(-1)},roles:[]})};
 const call=(path,body)=>worker.fetch(new Request(origin+path,{method:'POST',headers:{'content-type':'application/json',...(path.startsWith('/api/bot/')?{authorization:'Bearer '+key,'x-discord-user-id':customer,'x-discord-guild-id':guild}:{origin,cookie:'nexo_session='+token})},body:JSON.stringify(body)}),env);
 const single=(request_id,quantity=1,path='/api/orders')=>call(path,{request_id,service_id:'optiwindows',quantity});
 const cart=(request_id,items)=>call('/api/customer/checkout',{request_id,items});
 const item={service_id:'optiwindows',quantity:1};
 const count=async table=>(await db.prepare('SELECT count(*) AS n FROM '+table).first()).n;
 try{
  await db.batch([db.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,1)').bind(owner,'CI owner'),db.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,1)').bind(customer,'CI customer'),db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await hash(token),customer,Math.floor(Date.now()/1000)+600)]);
  const guardedBot=(request_id,unit_amount)=>call('/api/bot/orders',{request_id,service_id:'optiwindows',quantity:1,expected_prices:[{service_id:'optiwindows',unit_amount}]});
  eq((await guardedBot('stale-bot-price-0001',1)).status,409,'stale bot price rejected atomically');
  eq(await count('orders'),0,'stale bot quote creates no order');
  eq(await count('web_ticket_outbox'),0,'stale bot quote creates no ticket');
  const results=await Promise.all([single('cross-route-key-0001'),cart('cross-route-key-0001',[item]),guardedBot('cross-route-key-0001',150000)]);
  eq(results.map(r=>r.status).sort().join(','),'200,200,201','cross-route statuses');
  const data=await Promise.all(results.map(r=>r.json()));const id=data[0].order.id;
  eq(data[1].orders[0].id,id,'cart identity');eq(data[2].order.id,id,'bot identity');
  eq(await count('orders'),1,'only one order');eq(await count('web_ticket_outbox'),1,'only one outbox');
  eq(data.every(x=>x.checkout_pricing?.total===150500&&x.checkout_pricing?.service_fee===500&&x.checkout_pricing?.status==='estimate_only'),true,'website cart and bot fee parity');
  eq(await count('checkout_service_fees'),1,'only one fee snapshot');
  eq((await single('cross-route-key-0001',2)).status,409,'payload conflict');
  eq(await count('checkout_service_fees'),1,'payload conflict does not create fee');
  await db.prepare('INSERT INTO catalog_overrides VALUES(?,?,?,?,?,?)').bind('optiwindows',123456,1,25,owner,1).run();
  const pricing=await (await single('price-snapshot-0001',2)).json();
  eq(pricing.order.estimate,185184,'integer promo');
  eq(pricing.checkout_pricing.total,185684,'fee applied after quantity and promo');
  await db.prepare("UPDATE catalog_overrides SET amount=100000,enabled=0 WHERE service_id='optiwindows'").run();
  eq((await (await single('price-snapshot-0001',2)).json()).order.estimate,185184,'immutable replay');
  eq((await cart('disabled-basket-0001',[{service_id:'gta-heist',quantity:1},item])).status,409,'disabled basket rollback');
  eq(await count('orders'),2,'no partial insert');
  eq(await count('checkout_service_fees'),2,'failed basket rolls back fee');
  await db.prepare("UPDATE catalog_overrides SET enabled=1 WHERE service_id='optiwindows'").run();
  const remaining=await Promise.all(Array.from({length:5},(_,i)=>single('quota-runtime-000'+i)));
  eq(remaining.map(r=>r.status).sort().join(','),'201,201,201,429,429','concurrent quota');
  eq(await count('orders'),5,'rolling limit');
  eq(await count('checkout_service_fees'),5,'quota failures do not create fees');
  eq(await count('order_finance'),0,'preview does not create payable invoice');
  // Fresh synthetic customer: real D1 stock, promo, snapshots and public catalog parity.
  const other='555555555555555555',otherToken='c'.repeat(72);
  await db.batch([db.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,1)').bind(other,'CI rental customer'),db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await hash(otherToken),other,Math.floor(Date.now()/1000)+600)]);
  const order=(request_id,service_id,quantity=1)=>worker.fetch(new Request(origin+'/api/orders',{method:'POST',headers:{'content-type':'application/json',origin,cookie:'nexo_session='+otherToken},body:JSON.stringify({request_id,service_id,quantity})}),env);
  const rental='cherax-rental-standard',catalog=async()=>((await (await worker.fetch(new Request(origin+'/api/catalog'),env)).json()).services.find(s=>s.id===rental));
  eq((await catalog()).availability,'unconfigured','unconfigured stock public');
  eq((await order('rental-unconfigured-01',rental)).status,409,'missing capacity rejected');
  await db.prepare('INSERT INTO rental_capacity VALUES(?,?,?,?,?)').bind(rental,1,'CI only',owner,1).run();
  eq((await catalog()).availability,'available','available stock public');
  const at=Math.floor(Date.now()/1000);
  await db.prepare('INSERT INTO service_policies(service_id,warranty_days,warranty_terms,promo_percent,promo_start,promo_end,promo_terms,promo_min_quantity,actor_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(rental,7,'CI warranty',10,at-60,at+3600,'CI promo',1,owner,at).run();
  const attempts=await Promise.all([order('rental-concurrent-001',rental),order('rental-concurrent-002',rental)]);
  eq(attempts.map(r=>r.status).sort().join(','),'201,409','one real stock reservation');
  const winner=(await attempts.find(r=>r.status===201).json()).order;
  eq(winner.estimate,198000,'scheduled rental price');
  eq((await catalog()).availability,'sold_out','sold out stock public');
  const snapshot=await db.prepare('SELECT warranty_days,promo_percent FROM order_policy_snapshots WHERE order_id=?').bind(winner.id).first();
  eq(snapshot.warranty_days,7,'atomic warranty snapshot');eq(snapshot.promo_percent,10,'atomic promo snapshot');
  await db.prepare("UPDATE service_policies SET promo_percent=0,warranty_days=30 WHERE service_id=?").bind(rental).run();
  eq((await db.prepare('SELECT warranty_days FROM order_policy_snapshots WHERE order_id=?').bind(winner.id).first()).warranty_days,7,'historical warranty unchanged');
  eq((await db.prepare('SELECT estimate FROM orders WHERE id=?').bind(winner.id).first()).estimate,198000,'historical price unchanged');
  await db.prepare("UPDATE orders SET status='cancelled' WHERE id=?").bind(winner.id).run();
  eq((await catalog()).availability,'available','released stock public');
  // Real local D1: actor-confirmed presence, canonical lease/ack, exclusive
  // dispatch, concurrent retries and fixed invoice. No production requests.
  const workerId='666666666666666666',machineKey='d'.repeat(64),workerRole='1511392414516903966';
  await db.prepare("INSERT INTO users(id,display_name,role,created_at) VALUES(?,?,'worker',1)").bind(workerId,'CI worker').run();
  const dispatchEnv={...env,CHECKOUT_FEE_PREVIEW:'false',AUTO_FIXED_INVOICE_ENABLED:'true',WEB_RANDOM_ASSIGNMENT_EXCLUSIVE:'true',NEXORAID_TICKET_MACHINE_KEY:machineKey,DISCORD_MEMBERSHIP_FETCH:async url=>{const id=url.split('/').at(-1);return Response.json({user:{id},roles:id===workerId?[workerRole]:[]});}};
  const machine=async body=>worker.fetch(new Request(origin+'/api/bot/ticket-queue',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+machineKey,'x-discord-guild-id':guild},body:JSON.stringify(body)}),dispatchEnv);
  const actor=(path,body)=>worker.fetch(new Request(origin+'/api/bot/'+path,{method:body===undefined?'GET':'POST',headers:{'content-type':'application/json',authorization:'Bearer '+key,'x-discord-user-id':workerId,'x-discord-guild-id':guild},...(body===undefined?{}:{body:JSON.stringify(body)})}),dispatchEnv);
  const presence=async()=> (await (await actor('workspace/presence')).json()).available;
  eq(await presence(),false,'worker default OFF');
  const leased=await (await machine({action:'lease'})).json();
  eq(Boolean(leased.order?.id&&leased.lease_token),true,'canonical order lease');
  const orderId=leased.order.id;
  eq((await machine({action:'ack',order_id:orderId,lease_token:leased.lease_token,channel_id:'777777777777777777',message_id:'888888888888888888',ticket_id:'9001'})).status,200,'canonical ticket acknowledgment');
  eq((await (await machine({action:'dispatch'})).json()).assigned,false,'no assignment without ON');
  eq((await actor('orders/'+orderId+'/claim',{})).status,409,'exclusive mode blocks manual claim');
  eq((await actor('workspace/presence',{available:true})).status,200,'worker confirms ON');
  eq(await presence(),true,'canonical ON');
  eq((await actor('workspace/presence',{available:false})).status,200,'worker confirms OFF');
  eq((await (await machine({action:'dispatch'})).json()).assigned,false,'OFF excludes worker');
  eq((await actor('workspace/presence',{available:true})).status,200,'worker renews ON');
  const assigned=await Promise.all([machine({action:'dispatch'}),machine({action:'dispatch'})]);
  const responses=await Promise.all(assigned.map(r=>r.json()));
  eq(responses.filter(r=>r.assigned===true).length,1,'concurrent dispatch exactly once');
  const actual=await db.prepare('SELECT assigned_to,status,estimate FROM orders WHERE id=?').bind(orderId).first();
  eq(actual.assigned_to,workerId,'selected worker');
  eq(actual.status,'claimed','claimed status');
  const finance=await db.prepare('SELECT amount,state,paid_by FROM order_finance WHERE order_id=?').bind(orderId).first();
  eq(finance.amount,actual.estimate,'fixed invoice matches atomic price');
  eq(finance.state,'quoted','invoice never auto paid');
  eq(finance.paid_by,null,'no fabricated payer');
  eq((await db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE target_id=? AND action='invoice:auto_quote'").bind(orderId).first()).n,1,'one automatic invoice audit');
  eq(await count('order_finance'),1,'one invoice only');
  // Shared account cart across two independent sessions using actual local D1.
  const sharedUser='911111111111111111',sharedOther='922222222222222222',tokenA='e'.repeat(72),tokenB='f'.repeat(72),tokenOther='9'.repeat(72);
  await db.batch([db.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,1)').bind(sharedUser,'CI shared cart'),db.prepare('INSERT INTO users(id,display_name,created_at) VALUES(?,?,1)').bind(sharedOther,'CI other customer'),...await Promise.all([[sharedUser,tokenA],[sharedUser,tokenB],[sharedOther,tokenOther]].map(async ([id,tok])=>db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await hash(tok),id,Math.floor(Date.now()/1000)+600)))]);
  const sharedEnv={...dispatchEnv,SHARED_CART_CANDIDATE:'true'};
  const sharedCall=(tok,path,body)=>worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{cookie:'nexo_session='+tok,origin,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}),sharedEnv);
  const draft=(tok,body)=>sharedCall(tok,'/api/customer/cart',body);
  eq((await (await draft(tokenA)).json()).revision,null,'new shared account empty');
  const saved=await (await draft(tokenA,{action:'save',revision:null,items:[item]})).json();
  eq(typeof saved.revision,'string','shared cart revision');
  eq((await (await draft(tokenB)).json()).revision,saved.revision,'second session sees saved cart');
  eq((await (await draft(tokenOther)).json()).revision,null,'other account cannot read cart');
  eq((await draft(tokenOther,{action:'save',revision:saved.revision,items:[item]})).status,409,'other account cannot update revision');
  eq((await draft(tokenB,{action:'save',revision:null,items:[item]})).status,409,'stale revision rejected');
  eq((await (await draft(tokenB,{action:'save',revision:saved.revision,items:[item]})).json()).revision,saved.revision,'identical save preserves idempotency key');
  eq((await draft(tokenA,{action:'clear-confirmed',revision:saved.revision})).status,409,'no clearing before receipt');
  const n=await count('orders'),sharedPayload={request_id:saved.revision,cart_revision:saved.revision,items:[item],expected_prices:[{service_id:item.service_id,unit_amount:75000}]};
  const receipts=await Promise.all([sharedCall(tokenA,'/api/customer/checkout',sharedPayload),sharedCall(tokenB,'/api/customer/checkout',sharedPayload)]);
  eq(receipts.map(r=>r.status).sort().join(','),'200,201','two sessions checkout exactly once');
  const [a,b]=await Promise.all(receipts.map(r=>r.json()));
  eq(a.orders[0].id,b.orders[0].id,'same canonical order receipt');
  eq(await count('orders'),n+1,'one new order across both sessions');
  const cleared=await (await draft(tokenA,{action:'clear-confirmed',revision:saved.revision})).json();
  eq(cleared.items.length,0,'confirmed receipt clears account cart');
  eq(cleared.revision!==saved.revision,true,'clearing advances revision');
  eq((await draft(tokenB,{action:'save',revision:saved.revision,items:[item]})).status,409,'stale session cannot resurrect purchased items');
  eq((await (await draft(tokenB)).json()).items.length,0,'second session sees cleared cart');
  // Candidate finite inventory: exercise actual workerd/D1, never remote.
  const stockEnv={...dispatchEnv,CATALOG_INVENTORY_ENABLED:'true'};
  const stockCall=(tok,path,body)=>worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{cookie:'nexo_session='+tok,origin,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}),stockEnv);
  const stockSku='optiwindows',ownerToken='8'.repeat(72);
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await hash(ownerToken),owner,Math.floor(Date.now()/1000)+600).run();
  const stockPath='/api/business/catalog-inventory';
  const publicStock=async()=>((await (await worker.fetch(new Request(origin+'/api/catalog'),stockEnv)).json()).services.find(s=>s.id===stockSku));
  const reserved=(await db.prepare("SELECT COALESCE(SUM(quantity),0) AS n FROM orders WHERE service_id=? AND status IN ('requested','claimed','confirmed','processing')").bind(stockSku).first()).n;
  const config={service_id:stockSku,on_hand:reserved+1,expected_on_hand:null,expected_revision:0,reference:'Synthetic CI inventory',confirmed:true};
  eq((await stockCall(tokenOther,stockPath)).status,403,'private inventory denied to customer');
  eq((await stockCall(ownerToken,stockPath,config)).status,200,'owner configures actual counted pool');
  eq((await stockCall(ownerToken,stockPath,config)).status,409,'stale stock creation rejected');
  eq((await publicStock()).availability,'available','finite stock public availability');
  eq((await publicStock()).on_hand,undefined,'public stock count remains private');
  const initialOrders=await count('orders'),initialOutbox=await count('web_ticket_outbox'),initialGroups=await count('checkout_groups');
  const finite=await Promise.all([stockCall(tokenOther,'/api/orders',{request_id:'finite-stock-single-01',...item}),stockCall(tokenA,'/api/customer/checkout',{request_id:'finite-stock-basket-01',items:[item]})]);
  eq(finite.map(x=>x.status).sort().join(','),'201,409','concurrent finite stock cannot oversell');
  eq(await count('orders'),initialOrders+1,'one finite order');
  eq(await count('web_ticket_outbox'),initialOutbox+1,'one finite order outbox');
  eq(await count('checkout_groups'),initialGroups+1,'failed finite checkout rolls back group');
  eq((await publicStock()).availability,'sold_out','finite stock sold out');
  const finiteReceipt=await finite.find(x=>x.status===201).json(),finiteId=(finiteReceipt.order||finiteReceipt.orders[0]).id;
  await db.prepare("UPDATE orders SET status='cancelled' WHERE id=?").bind(finiteId).run();
  eq((await publicStock()).availability,'available','finite cancellation releases stock');
  const pool=(await (await stockCall(ownerToken,stockPath)).json()).items.find(x=>x.service_id===stockSku);
  eq(pool.available,1,'owner reconciles remaining finite stock');
  // Explicit stale price and recovery-only checks on real local D1.
  const guardedKey='guarded-runtime-price-01',guardedBody={request_id:guardedKey,items:[item]},guarded=extra=>sharedCall(tokenOther,'/api/customer/checkout',{...guardedBody,...extra});
  const beforeOrders=await count('orders'),beforeGroups=await count('checkout_groups'),beforeOutbox=await count('web_ticket_outbox'),beforeInvoices=await count('order_finance');
  eq((await guarded({recovery_only:true})).status,404,'uncommitted recovery-only lookup');
  eq((await guarded({expected_prices:[{service_id:item.service_id,unit_amount:150000}]})).status,409,'stale displayed price rejected');
  eq(await count('orders'),beforeOrders,'price and recovery checks create no orders');
  eq(await count('checkout_groups'),beforeGroups,'stale price rolls back checkout group');
  eq(await count('web_ticket_outbox'),beforeOutbox,'stale price rolls back outbox');
  eq(await count('order_finance'),beforeInvoices,'stale price creates no payable invoice');
  const fresh=await guarded({expected_prices:[{service_id:item.service_id,unit_amount:75000}]});
  eq(fresh.status,201,'current displayed promo accepted');
  const created=await fresh.json(),replayed=await guarded({recovery_only:true});
  eq(replayed.status,200,'committed recovery-only receipt');
  eq((await replayed.json()).orders[0].id,created.orders[0].id,'same canonical order recovered');
  eq(await count('orders'),beforeOrders+1,'recovery creates no duplicate');
  // Opt-in catalog image candidate: actual workerd BLOB storage and concurrent CAS.
  const imageEnv={...stockEnv,CATALOG_IMAGES_ENABLED:'true'};
  const png=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC'),x=>x.charCodeAt(0));
  const imagePath='/api/business/catalog-images/'+stockSku;
  const imageWrite=(tok,revision='none',remove=false,extra={})=>worker.fetch(new Request(origin+imagePath+(remove?'/remove':''),{method:'POST',headers:{origin,cookie:'nexo_session='+tok,'content-type':'image/png','x-catalog-image-revision':revision,'x-catalog-image-approved':'yes'},...(remove?{}:{body:png})}),{...imageEnv,...extra});
  const imageRead=revision=>worker.fetch(new Request(origin+'/api/catalog/images/'+stockSku+'?rev='+revision),imageEnv);
  const imageOrders=await count('orders');
  eq((await imageWrite(tokenOther)).status,403,'catalog upload denied to buyer');
  eq((await imageWrite(ownerToken,'none',false,{MAINTENANCE_MODE:'true'})).status,503,'catalog upload maintenance fence');
  const writes=await Promise.all([imageWrite(ownerToken),imageWrite(ownerToken)]);
  eq(writes.map(r=>r.status).sort().join(','),'200,409','concurrent image creation CAS');
  const firstRevision=(await writes.find(r=>r.status===200).json()).revision;
  const image=await imageRead(firstRevision);
  eq(image.status,200,'public exact revision image');
  eq(image.headers.get('content-type'),'image/png','image MIME');
  eq(Array.from(new Uint8Array(await image.arrayBuffer())).join(','),Array.from(png).join(','),'D1 BLOB roundtrip');
  eq((await (await worker.fetch(new Request(origin+'/api/catalog'),imageEnv)).json()).services.find(s=>s.id===stockSku).image_revision,firstRevision,'public image revision metadata');
  const replacement=await imageWrite(ownerToken,firstRevision);
  eq(replacement.status,200,'owner replaces current image');
  const secondRevision=(await replacement.json()).revision;
  eq((await imageRead(firstRevision)).status,404,'old revision not served');
  eq((await imageWrite(ownerToken,firstRevision,true)).status,409,'stale image removal rejected');
  await db.prepare('UPDATE catalog_overrides SET enabled=0 WHERE service_id=?').bind(stockSku).run();
  eq((await imageRead(secondRevision)).status,404,'disabled SKU image not public');
  await db.prepare('UPDATE catalog_overrides SET enabled=1 WHERE service_id=?').bind(stockSku).run();
  eq((await imageWrite(ownerToken,secondRevision,true)).status,200,'exact revision removal');
  eq((await imageRead(secondRevision)).status,404,'removed image not public');
  eq((await db.prepare("SELECT COUNT(*) n FROM audit_events WHERE target_id=? AND action IN ('catalog:image_published','catalog:image_removed')").bind(stockSku).first()).n,3,'only committed image mutations audited');
  eq(await count('orders'),imageOrders,'image management does not mutate orders');
  // Real web session and Discord actor share the same attendance and capacity.
  // Each fixture actor must have a distinct session token; never bypass the unique hash constraint.
  const workerToken='d'.repeat(72);
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await hash(workerToken),workerId,Math.floor(Date.now()/1000)+600).run();
  const workerWeb=(path,body)=>stockCall(workerToken,path,body);
  const readPresence=async()=> (await (await workerWeb('/api/workspace/presence')).json());
  const startPresence=await readPresence();
  eq(startPresence.available,true,'dashboard sees Discord ON');
  eq(startPresence.active_tickets,1,'dashboard counts existing assigned ticket');
  eq((await workerWeb('/api/workspace/presence',{available:false})).status,200,'dashboard OFF');
  eq(await presence(),false,'Discord sees dashboard OFF');
  eq((await db.prepare('SELECT assigned_to FROM orders WHERE id=?').bind(orderId).first()).assigned_to,workerId,'OFF never removes assigned order');
  eq((await workerWeb('/api/workspace/presence',{available:true})).status,200,'dashboard ON');
  eq(await presence(),true,'Discord sees dashboard ON');
  const attendanceCount=async()=> (await db.prepare("SELECT COUNT(*) n FROM audit_events WHERE actor_id=? AND action IN ('worker:attendance:on','worker:attendance:off')").bind(workerId).first()).n;
  const onEvents=await attendanceCount();
  eq((await actor('workspace/presence',{available:true})).status,200,'idempotent Discord ON');
  eq(await attendanceCount(),onEvents,'repeated ON does not duplicate attendance event');
  eq((await stockCall(tokenOther,'/api/team/capacity',{user_id:workerId,capacity:2})).status,403,'buyer cannot change capacity');
  eq((await stockCall(ownerToken,'/api/team/capacity',{user_id:workerId,capacity:2})).status,200,'Owner adjusts capacity');
  eq((await readPresence()).capacity,2,'web sees Owner capacity');
  eq((await (await actor('workspace/presence')).json()).capacity,2,'Discord sees Owner capacity');
  const timeline=await (await workerWeb('/api/workspace/orders/'+orderId+'/timeline')).json();
  eq(timeline.events.some(e=>e.action==='order:auto_assign'),true,'timeline includes automatic assignment');
  eq(timeline.events.some(e=>e.action==='invoice:auto_quote'),true,'timeline includes automatic invoice');
  await exerciseSeller({db,origin,owner,ownerToken,workerId,hash,eq});
  // Full OAuth callback -> real local D1 session -> five effective roles.
  // Only Discord transport is synthetic; never make an external provider request.
  const oauthIds={owner,worker:'811111111111111111',management:'822222222222222222',seller:'833333333333333333',customer:'844444444444444444',ungranted:'855555555555555555'};
  const staffRoles={worker:'1511392414516903966',management:'1503411734885568653',seller:'1553279763223814204'};
  await db.batch([
   db.prepare("INSERT INTO users(id,display_name,role,created_at) VALUES(?,?,'customer',1)").bind(oauthIds.management,'OAuth fixture management'),
   db.prepare("INSERT INTO management_grants VALUES(?,1)").bind(oauthIds.management),
   db.prepare("INSERT INTO users(id,display_name,role,created_at) VALUES(?,?,'seller',1)").bind(oauthIds.seller,'OAuth fixture seller')
  ]);
  const oauthRoles=new Map([[oauthIds.worker,[staffRoles.worker]],[oauthIds.management,[staffRoles.management]],[oauthIds.seller,[staffRoles.seller]],[oauthIds.ungranted,[staffRoles.seller]]]);
  let providerCalls=0,oauthActor=oauthIds.customer,unavailable=false,verifierExpected='';
  const oauthEnv={...dispatchEnv,DIRECT_CHECKOUT_ENABLED:'true',DISCORD_CLIENT_ID:'222222222222222222',DISCORD_CLIENT_SECRET:'synthetic-ci-only',
   DISCORD_OAUTH_FETCH:async (url,opts)=>{
    providerCalls++;
    if(url==='https://discord.com/api/oauth2/token'){
     const form=new URLSearchParams(opts.body);
     if(opts.method!=='POST'||form.get('code_verifier')!==verifierExpected||form.get('redirect_uri')!==origin+'/api/auth/callback')throw Error('Invalid OAuth fixture exchange');
     return Response.json({access_token:'synthetic-oauth-token'});
    }
    if(opts.headers.authorization!=='Bearer synthetic-oauth-token')throw Error('Invalid OAuth fixture bearer');
    if(url==='https://discord.com/api/v10/users/@me')return Response.json({id:oauthActor,username:'Synthetic account'});
    if(url==='https://discord.com/api/v10/users/@me/guilds/'+guild+'/member')return oauthActor===oauthIds.customer?Response.json({code:10007},{status:404}):Response.json({user:{id:oauthActor},roles:oauthRoles.get(oauthActor)||[]});
    throw Error('Unexpected OAuth fixture transport');
   },
   DISCORD_MEMBERSHIP_FETCH:async url=>{
    const id=url.split('/').at(-1);
    if(url!=='https://discord.com/api/v10/guilds/'+guild+'/members/'+id)throw Error('Unexpected membership fixture transport');
    if(unavailable)return Response.json({},{status:429});
    return id===oauthIds.customer?Response.json({code:10007},{status:404}):Response.json({user:{id},roles:oauthRoles.get(id)||[]});
   }};
  const authCall=(path,cookie='',body,extra={})=>worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{origin,cookie,'content-type':'application/json','user-agent':'CI OAuth fixture'},...(body===undefined?{}:{body:JSON.stringify(body)})}),{...oauthEnv,...extra});
  const cookieValue=(r,name)=>{
   // Workers exposes getAll('Set-Cookie'); Node exposes getSetCookie().
   const values=typeof r.headers.getSetCookie==='function'?r.headers.getSetCookie():r.headers.getAll('Set-Cookie');
   const c=values.find(x=>x.startsWith(name+'='));
   if(!c||!/; HttpOnly; Secure; SameSite=Lax;/.test(c))throw Error('Secure cookie absent: '+name);
   return c.split(';')[0].slice(name.length+1);
  };
  const begin=async()=>{
   const start=await authCall('/api/auth/login');
   if(start.status!==303)throw Error('OAuth entry failed');
   const url=new URL(start.headers.get('location')),state=url.searchParams.get('state');
   verifierExpected=cookieValue(start,'nexo_flow_'+state);
   const challenge=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifierExpected))))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
   if(url.origin!=='https://discord.com'||url.pathname!=='/oauth2/authorize'||url.searchParams.get('state')!==state||url.searchParams.get('code_challenge_method')!=='S256'||url.searchParams.get('code_challenge')!==challenge||url.searchParams.get('redirect_uri')!==origin+'/api/auth/callback'||url.searchParams.get('scope')!=='identify guilds.members.read')throw Error('OAuth PKCE/state/scope mismatch');
   return {state,cookie:'nexo_flow_'+state+'='+verifierExpected};
  };
  const invalid=await begin(),beforeProvider=providerCalls;
  const invalidResponse=await authCall('/api/auth/callback?code=fixture&state=wrong',invalid.cookie);
  eq(invalidResponse.headers.get('location'),'/portal.html?login_error=invalid_state','OAuth real D1 invalid state');
  eq(providerCalls,beforeProvider,'OAuth invalid state no provider call');
  eq((await authCall('/api/auth/login','',undefined,{MAINTENANCE_MODE:'true'})).status,503,'OAuth maintenance denies entry');
  const sessions={};
  for(const [expected,id] of Object.entries(oauthIds)){
   oauthActor=id;const start=await begin();
   const callback=await authCall('/api/auth/callback?code=fixture&state='+start.state,start.cookie);
   eq(callback.status,303,'OAuth callback status '+expected);
   eq(callback.headers.get('location'),'/','OAuth callback accepted '+expected);
   const token=cookieValue(callback,'nexo_session');
   sessions[expected]='nexo_session='+token;
   const sessionRow=await db.prepare('SELECT user_id FROM sessions WHERE token_hash=?').bind(await hash(token)).first();
   eq(sessionRow?.user_id,id,'OAuth session persisted hashed '+expected);
   const me=await authCall('/api/me',sessions[expected]);
   eq((await me.json()).user?.role,expected==='ungranted'?'customer':expected,'OAuth effective role '+expected);
  }
  eq((await (await authCall('/api/me/discord-membership',sessions.customer)).json()).membership,'not_joined','OAuth nonmember accepted without guild join');
  for(const role of ['worker','management','seller','ungranted','customer'])eq((await authCall('/api/business/investors',sessions[role])).status,403,'OAuth denies private investor data '+role);
  eq((await authCall('/api/business/investors',sessions.owner)).status,200,'OAuth explicit Owner private investor access');
  unavailable=true;
  for(const role of ['worker','management','seller'])eq((await (await authCall('/api/me',sessions[role])).json()).user?.role,'customer','OAuth stale staff fails closed '+role);
  eq((await authCall('/api/business/investors',sessions.owner)).status,200,'Explicit Owner unaffected by Discord lookup failure');
  unavailable=false;
  eq((await (await authCall('/api/me',sessions.management)).json()).user?.role,'management','OAuth role restored after verified lookup');
  oauthRoles.set(oauthIds.worker,[]);
  eq((await (await authCall('/api/me',sessions.worker)).json()).user?.role,'customer','OAuth revoked worker access');
  // End-to-end new nonmember customer: use the actual callback-minted
  // session, real local D1, and synthetic payment evidence only.
  const stock=await db.prepare("SELECT on_hand FROM catalog_inventory WHERE service_id='optiwindows'").first();
  eq((await authCall('/api/business/catalog-inventory',sessions.owner,{service_id:'optiwindows',on_hand:stock.on_hand+1,expected_on_hand:stock.on_hand,expected_revision:(await db.prepare("SELECT COALESCE(MAX(id),0) AS n FROM audit_events WHERE target_id='optiwindows' AND action='catalog:inventory'").first()).n,reference:'Synthetic OAuth checkout restock',confirmed:true},{CATALOG_INVENTORY_ENABLED:'true'})).status,200,'OAuth synthetic restock');
  const checkoutBody={request_id:'oauth-nonmember-checkout-001',service_id:'optiwindows',quantity:1};
  const newOrder=await authCall('/api/orders',sessions.customer,checkoutBody);
  eq(newOrder.status,201,'OAuth nonmember session direct checkout');
  const newData=await newOrder.json(),newId=newData.order?.id;
  eq(typeof newId,'string','OAuth nonmember order identity');
  const replay=await authCall('/api/orders',sessions.customer,checkoutBody);
  eq(replay.status,200,'OAuth nonmember idempotent replay');
  eq((await replay.json()).order?.id,newId,'OAuth nonmember replay returns same order');
  const persisted=await db.prepare('SELECT customer_id FROM orders WHERE id=?').bind(newId).first();
  eq(persisted?.customer_id,oauthIds.customer,'OAuth nonmember order owner');
  eq((await db.prepare('SELECT COUNT(*) n FROM web_ticket_outbox WHERE order_id=?').bind(newId).first()).n,1,'OAuth nonmember durable ticket outbox');
  const quoted=await db.prepare('SELECT amount,state,paid_by FROM order_finance WHERE order_id=?').bind(newId).first();
  eq(quoted?.state,'quoted','OAuth nonmember invoice unpaid');
  eq(quoted?.paid_by,null,'OAuth nonmember no invented payment');
  eq((await authCall('/api/orders/'+newId,sessions.ungranted)).status,404,'OAuth different customer cannot read new order');
  eq(quoted.amount,newData.order.estimate+500,'OAuth exact invoice includes one service fee');
  const payment={amount:quoted.amount,reference:'fixture-oauth-nonmember-receipt'};
  eq((await authCall('/api/orders/'+newId+'/payment',sessions.owner,payment)).status,409,'OAuth Owner cannot verify without proof');
  const proof=await worker.fetch(new Request(origin+'/api/collaboration/orders/'+newId+'/attachment/payment',{method:'POST',headers:{origin,cookie:sessions.customer,'content-type':'image/png'},body:png}),oauthEnv);
  eq(proof.status,200,'OAuth nonmember uploads synthetic payment proof');
  eq((await authCall('/api/orders/'+newId+'/payment',sessions.customer,payment)).status,403,'OAuth buyer cannot verify own payment');
  eq((await authCall('/api/orders/'+newId+'/payment',sessions.management,payment)).status,403,'OAuth management cannot verify payment');
  eq((await authCall('/api/orders/'+newId+'/payment',sessions.owner,payment)).status,200,'OAuth Owner records synthetic receipt');
  eq((await db.prepare('SELECT state FROM order_finance WHERE order_id=?').bind(newId).first()).state,'paid','OAuth synthetic invoice paid');
  eq((await authCall('/api/orders/'+newId+'/payment',sessions.owner,payment)).status,409,'OAuth repeated receipt rejected');
  eq((await db.prepare('SELECT COUNT(*) n FROM order_receipts WHERE order_id=?').bind(newId).first()).n,1,'OAuth one immutable synthetic receipt');
  eq((await authCall('/api/auth/logout',sessions.customer,{})).status,200,'OAuth logout');
  eq((await authCall('/api/me',sessions.customer)).status,401,'OAuth logged-out cookie denied');

  return Response.json({ok:true,checks});
 }catch(e){return Response.json({ok:false,checks,error:String(e.message).slice(0,400)},{status:500});}
}};
