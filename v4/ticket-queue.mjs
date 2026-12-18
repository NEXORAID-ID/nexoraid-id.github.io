import {assignmentAccessSnapshot} from './assignment-access-snapshot.mjs';
import {machineOwnerCommands} from './owner-ticket-commands.mjs';
import {closureStatus} from './ticket-closure-status.mjs';
import {closureFence} from './ticket-closure-fence.mjs';
import {ticketLifecycle,ticketLifecycleMode,ticketLifecycleReadiness} from './ticket-lifecycle.mjs';
import {services} from '../services-data.js';
import {dispatchAvailableOrder,persistentPresenceSQL,workerCapacitySQL,PRESENCE_TTL} from './worker-dispatch.mjs';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const err=(error,status)=>json({error},status);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const snow=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const guild='1487728359482851348';
export async function ticketQueue({db,r,m,readBody,clock=()=>Math.floor(Date.now()/1000),token=()=>crypto.randomUUID(),maintenance=false,owner,verifyWorker,exclusive=false,autoInvoice=false,maxTickets=1,paymentFirst=false}){
 if(m!=='POST')return err('Metode tidak diizinkan.',405);
 const b=await readBody(r),t=clock();
 if(b?.action==='health'){const probe=await db.prepare('SELECT COUNT(*) AS probe FROM web_ticket_outbox WHERE 0').first();return probe?.probe===0?json({ok:true}):err('Queue tidak siap.',503);}
 if(b?.action==='ticket-lifecycle-readiness'){const result=await ticketLifecycleReadiness(db,b,guild,owner,t);return json(result.body,result.status);}
 if(b?.action==='ticket-lifecycle-capability')return json({ok:true,read_only:true,mode:ticketLifecycleMode});
 if(b?.action==='dispatch-policy')return json({ok:true,read_only:true,random_assignment_exclusive:exclusive===true});
 if(b?.action==='assignment-access-capability')return json({ok:true,read_only:true,mode:'scoped_v1',maintenance:Boolean(maintenance),random_assignment_exclusive:exclusive===true});
 if(b?.action==='operational-status'){
  // Machine-authenticated, read-only roster: display names and attendance only.
  const summary=b.roster_summary===1,paged=b.roster_page!==undefined,page=paged?b.roster_page:1,pageSize=paged?20:50;
  if(b.roster_summary!==undefined&&!summary||paged&&(!summary||!Number.isSafeInteger(page)||page<1||page>1000))return err('Parameter roster tidak valid.',400);
  const rosterSQL=`SELECT u.id AS roster_id,u.display_name AS name,
   CASE WHEN p.available=1 AND p.updated_at<=? AND (p.updated_at>? OR ${persistentPresenceSQL('p')}) THEN 1 ELSE 0 END AS online,
   ${workerCapacitySQL('u',maxTickets)} AS capacity,
   (SELECT COUNT(DISTINCT o.customer_id) FROM orders o WHERE o.assigned_to=u.id AND o.status IN ('claimed','confirmed','processing')) AS active
   FROM users u LEFT JOIN worker_presence p ON p.worker_id=u.id
   WHERE u.role='worker' AND u.id<>?
   AND NOT EXISTS(SELECT 1 FROM account_suspensions a WHERE a.user_id=u.id)
   `;
  const rosterQuery=summary?`WITH roster AS MATERIALIZED (${rosterSQL}) SELECT name,online,capacity,active,COUNT(*) OVER() AS roster_total,SUM(online) OVER() AS roster_online,SUM(CASE WHEN online=1 AND active<capacity THEN 1 ELSE 0 END) OVER() AS roster_available,SUM(CASE WHEN name IS NULL OR trim(name)='' OR online NOT IN (0,1) OR capacity NOT BETWEEN 1 AND 5 OR active<0 THEN 1 ELSE 0 END) OVER() AS roster_invalid FROM roster ORDER BY online DESC,name COLLATE NOCASE,roster_id LIMIT ${pageSize} OFFSET ?`:rosterSQL+' ORDER BY u.display_name COLLATE NOCASE,u.id LIMIT 51';
  const rosterArgs=summary?[t,t-PRESENCE_TTL,owner||'',(page-1)*pageSize]:[t,t-PRESENCE_TTL,owner||''];
  const {results:rows}=await db.prepare(rosterQuery).bind(...rosterArgs).all();
  if(!Array.isArray(rows))return err('Status operasional tidak valid.',503);
  if(paged&&page>1&&!rows.length)return err('Halaman roster tidak ditemukan.',404);
  if(rows.length>(summary?pageSize:50)||rows.some(x=>typeof x.name!=='string'||!x.name.trim()||![0,1].includes(x.online)||!Number.isSafeInteger(x.capacity)||x.capacity<1||x.capacity>5||!Number.isSafeInteger(x.active)||x.active<0))return err('Status operasional tidak valid.',503);
  const workers=rows.map(x=>({name:x.name.trim().slice(0,64),online:x.online===1,available:x.online===1&&x.active<x.capacity}));
  const local={total:workers.length,online:workers.filter(x=>x.online).length,available:workers.filter(x=>x.available).length};
  const counts=summary&&rows.length?{total:rows[0].roster_total,online:rows[0].roster_online,available:rows[0].roster_available}:local;
  const expectedRows=summary?Math.max(0,Math.min(pageSize,counts.total-(page-1)*pageSize)):Math.min(50,counts.total);
  if(summary&&(!Object.values(counts).every(n=>Number.isSafeInteger(n)&&n>=0)||counts.available>counts.online||counts.online>counts.total||workers.length!==expectedRows||counts.online<local.online||counts.available<local.available||counts.total-counts.online<local.total-local.online||counts.online-counts.available<local.online-local.available||rows.some(x=>x.roster_invalid!==0||x.roster_total!==counts.total||x.roster_online!==counts.online||x.roster_available!==counts.available)))return err('Status operasional tidak valid.',503);
  return json({ok:true,read_only:true,maintenance:Boolean(maintenance),...counts,workers,...(summary?{roster_summary:1,roster_omitted:counts.total-workers.length,...(paged?{roster_page:page,roster_page_size:pageSize,roster_pages:Math.max(1,Math.ceil(counts.total/pageSize))}:{})}:{})});
 }
 if(b?.action==='ticket-monitor'){
  // Separate order counts from Discord ticket counts: one ticket can contain multiple orders.
  const start=Math.floor((t+25200)/86400)*86400-25200,summary=b.roster_summary===1;
  const rosterSQL=`SELECT u.id AS roster_id,u.display_name AS name,
    (SELECT COUNT(DISTINCT o.customer_id) FROM orders o WHERE o.assigned_to=u.id AND o.status IN ('claimed','confirmed','processing')) AS active
    FROM users u WHERE u.role='worker' AND u.id<>?
    AND NOT EXISTS(SELECT 1 FROM account_suspensions s WHERE s.user_id=u.id)`;
  const [stats,roster]=await db.batch([
   db.prepare(`WITH active AS (
    SELECT o.id,o.status,o.assigned_to,
    EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=o.id AND f.state='paid') AS paid,
    EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=o.id) AS invoiced,
    EXISTS(SELECT 1 FROM order_work w WHERE w.order_id=o.id AND w.worker_id=o.assigned_to) AS evidence
    FROM orders o WHERE o.status NOT IN ('completed','cancelled')
   ), stages AS (
    SELECT CASE WHEN evidence=1 AND paid=1 THEN 'review'
    WHEN status='processing' AND paid=1 THEN 'working'
    WHEN paid=1 AND assigned_to IS NULL THEN 'waiting'
    WHEN paid=1 THEN 'assigned'
    WHEN invoiced=1 THEN 'payment'
    ELSE 'quote' END AS stage FROM active
   ) SELECT COUNT(*) AS active,
    COUNT(CASE WHEN stage='quote' THEN 1 END) AS quote,
    COUNT(CASE WHEN stage='payment' THEN 1 END) AS payment,
    COUNT(CASE WHEN stage='waiting' THEN 1 END) AS waiting,
    COUNT(CASE WHEN stage='assigned' THEN 1 END) AS assigned,
    COUNT(CASE WHEN stage='working' THEN 1 END) AS working,
    COUNT(CASE WHEN stage='review' THEN 1 END) AS review,
    (SELECT COUNT(DISTINCT s.order_id) FROM all_order_settlements s JOIN orders o ON o.id=s.order_id WHERE o.status='completed' AND s.created_at>=? AND s.created_at<=?) AS completed_today
    FROM stages`).bind(start,t),
   db.prepare(summary?`WITH roster AS MATERIALIZED (${rosterSQL}) SELECT name,active,COUNT(*) OVER() AS roster_total,SUM(CASE WHEN name IS NULL OR trim(name)='' OR active<0 THEN 1 ELSE 0 END) OVER() AS roster_invalid FROM roster ORDER BY active DESC,name COLLATE NOCASE,roster_id LIMIT 50`:rosterSQL+' ORDER BY u.display_name COLLATE NOCASE,u.id LIMIT 51').bind(owner||'')
  ]);
  const counts=stats?.results?.[0],rows=roster?.results;
  const keys=['active','quote','payment','waiting','assigned','working','review','completed_today'];
  if(!counts||!keys.every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0)||counts.active!==keys.slice(1,7).reduce((n,k)=>n+counts[k],0)||!Array.isArray(rows)||rows.length>50||rows.some(w=>typeof w.name!=='string'||!w.name.trim()||!Number.isSafeInteger(w.active)||w.active<0))return err('Data monitor belum valid.',503);
  const total=summary&&rows.length?rows[0].roster_total:rows.length;
  if(summary&&(!Number.isSafeInteger(total)||total<0||rows.length!==Math.min(50,total)||rows.some(x=>x.roster_total!==total||x.roster_invalid!==0)))return err('Data monitor belum valid.',503);
  return json({ok:true,read_only:true,maintenance:Boolean(maintenance),...Object.fromEntries(keys.map(k=>[k,counts[k]])),workers:rows.map(w=>({name:w.name.trim().slice(0,64),active:w.active})),...(summary?{roster_summary:1,roster_total:total,roster_omitted:total-rows.length}:{})});
 }
 if(b?.action==='readiness'){
  // Single read-only snapshot: never lease, backfill, mutate orders, or expose customer IDs.
  const counts=await db.prepare(`SELECT
   (SELECT COUNT(*) FROM orders o WHERE o.status NOT IN ('completed','cancelled')) AS active,
   (SELECT COUNT(*) FROM orders o LEFT JOIN web_ticket_outbox q ON q.order_id=o.id WHERE o.status NOT IN ('completed','cancelled') AND q.order_id IS NULL) AS historicalUnqueued,
   (SELECT COUNT(*) FROM web_ticket_outbox q JOIN orders o ON o.id=q.order_id WHERE o.status NOT IN ('completed','cancelled') AND q.delivered_at IS NULL) AS pending,
   (SELECT COUNT(*) FROM web_ticket_outbox q JOIN orders o ON o.id=q.order_id WHERE o.status NOT IN ('completed','cancelled') AND q.delivered_at IS NULL AND q.next_attempt<=? AND (q.lease_until IS NULL OR q.lease_until<=?)) AS eligible,
   (SELECT COUNT(*) FROM web_ticket_outbox q JOIN orders o ON o.id=q.order_id WHERE o.status NOT IN ('completed','cancelled') AND q.delivered_at IS NULL AND q.lease_until>?) AS leased,
   (SELECT COUNT(*) FROM web_ticket_outbox q WHERE q.delivered_at IS NOT NULL) AS delivered,
   (SELECT COUNT(*) FROM web_ticket_outbox q JOIN orders o ON o.id=q.order_id LEFT JOIN order_ticket_links l ON l.order_id=q.order_id WHERE q.delivered_at IS NOT NULL AND (l.order_id IS NULL OR l.guild_id IS NOT ? OR l.customer_id IS NOT o.customer_id OR l.channel_id IS NOT q.channel_id OR q.channel_id IS NULL OR q.message_id IS NULL)) AS inconsistent,
   (SELECT COUNT(*) FROM (SELECT l.customer_id FROM order_ticket_links l JOIN orders o ON o.id=l.order_id WHERE l.guild_id=? AND o.status NOT IN ('completed','cancelled') GROUP BY l.customer_id HAVING COUNT(DISTINCT l.channel_id)>1 OR COUNT(DISTINCT l.ticket_id)>1)) AS splitActive
  `).bind(t,t,t,guild,guild).first();
  const countKeys=['active','historicalUnqueued','pending','eligible','leased','delivered','inconsistent','splitActive'];
  if(!counts||!countKeys.every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0)||counts.eligible+counts.leased>counts.pending||counts.pending+counts.historicalUnqueued>counts.active)return err('Pemeriksaan antrean tidak valid.',503);
  return json({ok:true,read_only:true,maintenance:Boolean(maintenance),...counts});
 }
 if(b?.action==='missing-status'){
  if(!snow(b.customer_id)||!snow(b.channel_id)||typeof b.ticket_id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.ticket_id))return err('Identitas tiket tidak valid.',400);
  // No transcript is fabricated, no D1 link/fence is changed. Only a fully
  // cancelled, acknowledged mapping without an existing fence may be retired locally.
  const row=await db.prepare(`WITH i(guild,customer,channel,ticket) AS (VALUES(?,?,?,?)) SELECT
   (SELECT COUNT(*) FROM order_ticket_links l JOIN orders o ON o.id=l.order_id AND o.customer_id=l.customer_id JOIN web_ticket_outbox q ON q.order_id=o.id AND q.channel_id=l.channel_id CROSS JOIN i WHERE l.guild_id=i.guild AND l.customer_id=i.customer AND l.channel_id=i.channel AND l.ticket_id=i.ticket AND q.delivered_at IS NOT NULL AND q.message_id IS NOT NULL AND o.status='cancelled') AS cancelled,
   (SELECT COUNT(*) FROM order_ticket_links l CROSS JOIN i WHERE l.guild_id=i.guild AND (l.channel_id=i.channel OR l.ticket_id=i.ticket)) AS mapped,
   (SELECT COUNT(*) FROM orders o CROSS JOIN i WHERE o.customer_id=i.customer AND o.status NOT IN ('cancelled','completed')) AS active,
   (SELECT COUNT(*) FROM ticket_closure_fences f CROSS JOIN i WHERE f.guild_id=i.guild AND (f.channel_id=i.channel OR f.ticket_id=i.ticket OR (f.customer_id=i.customer AND f.closed_at IS NULL))) AS fences
  `).bind(guild,b.customer_id,b.channel_id,b.ticket_id).first();
  if(!row||Object.values(row).some(v=>!Number.isSafeInteger(v)||v<0))return err('Pemeriksaan recovery tidak valid.',503);
  return json({ok:true,read_only:true,...row,eligible:row.cancelled>0&&row.cancelled===row.mapped&&row.active===0&&row.fences===0});
 }
 if(b?.action==='assignment-access-snapshot'){
  const result=await assignmentAccessSnapshot(db,b,guild,maintenance);
  return json(result.body,result.status);
 }
 if(b?.action==='message-status'){
  if(!snow(b.customer_id)||!snow(b.channel_id)||typeof b.ticket_id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.ticket_id))return err('Identitas tiket tidak valid.',400);
  // A single bounded snapshot avoids granting or editing from inconsistent pages.
  const v2=b.snapshot_version===2,limit=v2?500:100;
  if(b.snapshot_version!==undefined&&!v2)return err('Versi snapshot tidak valid.',400);
  const rows=(await db.prepare(`SELECT o.id,o.status,o.updated_at,q.message_id,o.assigned_to,plan.priority,plan.due_at,
   EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>q.order_id AND d.message_id=q.message_id) AS duplicate_message,
   EXISTS(SELECT 1 FROM order_ticket_links x WHERE x.order_id<>l.order_id AND x.channel_id=l.channel_id AND (x.guild_id<>l.guild_id OR x.customer_id<>l.customer_id OR x.ticket_id<>l.ticket_id)) AS conflicting_channel,
   f.amount AS invoice_amount,COALESCE(pt.received,0) AS received_amount,
   CASE WHEN EXISTS(SELECT 1 FROM payment_claims c WHERE c.order_id=o.id) THEN (SELECT MAX(a.id) FROM audit_events a WHERE a.target_id=o.id AND a.action='payment:claim') ELSE NULL END AS payment_claim_revision,
   CASE WHEN f.amount IS NULL OR o.status='cancelled' THEN NULL ELSE MAX(0,f.amount-COALESCE(pt.received,0)) END AS outstanding_amount,
   EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout') AS direct_checkout,
   CASE
    WHEN EXISTS(SELECT 1 FROM order_refunds r WHERE r.order_id=o.id) OR EXISTS(SELECT 1 FROM completed_refunds r WHERE r.order_id=o.id) OR EXISTS(SELECT 1 FROM receipt_refunds r WHERE r.order_id=o.id AND r.kind='partial_cancel') THEN 'refund_recorded'
    WHEN f.state='paid' THEN 'verified'
    WHEN o.status='cancelled' THEN 'cancelled'
    WHEN EXISTS(SELECT 1 FROM payment_claims c WHERE c.order_id=o.id) THEN 'reported'
    WHEN COALESCE(pt.received,0)>0 THEN 'partial'
    WHEN f.state='quoted' THEN 'awaiting'
    ELSE 'unquoted'
   END AS payment_status FROM order_ticket_links l
   JOIN orders o ON o.id=l.order_id AND o.customer_id=l.customer_id
   JOIN web_ticket_outbox q ON q.order_id=o.id AND q.channel_id=l.channel_id
   LEFT JOIN order_finance f ON f.order_id=o.id LEFT JOIN order_payment_totals pt ON pt.order_id=o.id
   LEFT JOIN order_plans plan ON plan.order_id=o.id
   WHERE l.guild_id=? AND l.customer_id=? AND l.channel_id=? AND l.ticket_id=? AND q.delivered_at IS NOT NULL AND q.message_id IS NOT NULL
   ORDER BY o.id LIMIT ${limit+1}`).bind(guild,b.customer_id,b.channel_id,b.ticket_id).all()).results;
  const validPlan=x=>(x.priority==null&&x.due_at==null)||(['normal','high','urgent'].includes(x.priority)&&Number.isSafeInteger(x.due_at)&&x.due_at>0&&x.due_at<=253402300799);
  if(!Array.isArray(rows)||rows.length>limit||rows.some(x=>!x||typeof x!=='object')||new Set(rows.map(x=>String(x.id).toLowerCase())).size!==rows.length||new Set(rows.map(x=>x.message_id)).size!==rows.length||rows.some(x=>(x.duplicate_message!==undefined&&x.duplicate_message!==0)||(x.conflicting_channel!==undefined&&x.conflicting_channel!==0)||(v2&&(x.duplicate_message!==0||x.conflicting_channel!==0))||!validPlan(x)||(x.payment_claim_revision!=null&&(!Number.isSafeInteger(x.payment_claim_revision)||x.payment_claim_revision<1))||!uuid(x.id)||!snow(x.message_id)||!['requested','claimed','confirmed','processing','completed','cancelled'].includes(x.status)||(!Number.isSafeInteger(x.updated_at)||x.updated_at<0)||(x.assigned_to!=null&&!snow(x.assigned_to))||!['refund_recorded','verified','cancelled','reported','partial','awaiting','unquoted'].includes(x.payment_status)))return err('Pemetaan pesan memerlukan pemeriksaan.',409);
  return json({ok:true,read_only:true,maintenance:Boolean(maintenance),random_assignment_exclusive:exclusive,...(v2?{snapshot_version:2,snapshot_count:rows.length}:{}),orders:rows.map(({duplicate_message,conflicting_channel,...row})=>({...row,priority:row.priority??null,due_at:row.due_at??null,ticket_completion_mode:ticketLifecycleMode}))});
 }
 if(maintenance)return err('Antrean dalam pemeliharaan.',503);
 if(['owner-ticket-commands','owner-ticket-claim','owner-ticket-result'].includes(b?.action))return machineOwnerCommands(db,b,t);
 if(['ticket-lifecycle-close','ticket-lifecycle-reopen','ticket-lifecycle-prepare','ticket-lifecycle-finish'].includes(b?.action)){const result=await ticketLifecycle(db,b,guild,owner,t);return json(result.body,result.status);}
 if(b?.action==='dispatch'){if(typeof verifyWorker!=='function')return err('Verifikasi penjoki belum siap.',503);return json(await dispatchAvailableOrder(db,{now:t,owner,verifyWorker,clock,autoInvoice,maxTickets,paymentFirst}));}
 if(['closure-begin','closure-finish','closure-state','closure-cancel-unfenced'].includes(b?.action)){
  const result=await closureFence(db,b,guild,t);
  return json(result.body,result.status);
 }
 if(b?.action==='closure-status'){
  if(!snow(b.customer_id)||!snow(b.channel_id)||typeof b.ticket_id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.ticket_id))return err('Identitas tiket tidak valid.',400);
  return json(await closureStatus(db,b,guild));
 }
 if(b?.action==='lease'){
  const lease=token();
  const result=await db.prepare("UPDATE web_ticket_outbox SET lease_token=?,lease_until=?,attempts=attempts+1 WHERE order_id=(SELECT q.order_id FROM web_ticket_outbox q JOIN orders o ON o.id=q.order_id WHERE q.delivered_at IS NULL AND q.next_attempt<=? AND (q.lease_until IS NULL OR q.lease_until<=?) AND o.status NOT IN ('completed','cancelled') ORDER BY q.next_attempt,o.created_at,o.id LIMIT 1) RETURNING order_id").bind(lease,t+180,t,t).first();
  if(!result)return json({order:null});
  const o=await db.prepare('SELECT id,customer_id,service_id,quantity,estimate,status,created_at FROM orders WHERE id=?').bind(result.order_id).first();
  if(!o||!uuid(o.id)||!snow(o.customer_id)||typeof o.service_id!=='string')return err('Order antrean memerlukan pemeriksaan.',503);
  let serviceName=services.find(s=>s.id===o.service_id)?.name;
  if(!serviceName&&/^(?:gta-)?custom-[a-z0-9-]+$/.test(o.service_id)){const table=await db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name='catalog_product_registry'").first();if(table?.n===1)serviceName=(await db.prepare('SELECT name FROM catalog_product_registry WHERE service_id=?').bind(o.service_id).first())?.name;}
  return json({order:{...o,ticket_completion_mode:ticketLifecycleMode,service_name:serviceName||o.service_id},lease_token:lease,lease_until:t+180,random_assignment_exclusive:exclusive===true});
 }
 if(!uuid(b?.order_id)||!uuid(b?.lease_token))return err('Order atau lease tidak valid.',400);
 if(b.action==='renew'){
  const result=await db.prepare("UPDATE web_ticket_outbox SET lease_until=?+180 WHERE order_id=? AND lease_token=? AND lease_until>? AND delivered_at IS NULL AND EXISTS(SELECT 1 FROM orders o WHERE o.id=web_ticket_outbox.order_id AND o.status NOT IN ('completed','cancelled')) RETURNING lease_until").bind(t,b.order_id,b.lease_token,t).first();
  return result?json({ok:true,lease_until:result.lease_until}):err('Lease sudah berakhir.',409);
 }
 if(b.action==='check'){
  const active=await db.prepare("SELECT q.order_id FROM web_ticket_outbox q JOIN orders o ON o.id=q.order_id WHERE q.order_id=? AND q.lease_token=? AND q.lease_until>? AND q.delivered_at IS NULL AND o.status NOT IN ('completed','cancelled')").bind(b.order_id,b.lease_token,t).first();
  return active?json({ok:true}):err('Order atau lease tidak aktif.',409);
 }
 if(b.action==='retry'){
  const res=await db.prepare("UPDATE web_ticket_outbox SET lease_token=NULL,lease_until=NULL,next_attempt=?+MIN(3600,30*(1 << MIN(attempts,7))) WHERE order_id=? AND lease_token=? AND lease_until>? AND delivered_at IS NULL").bind(t,b.order_id,b.lease_token,t).run();
  return res.meta.changes?json({ok:true}):err('Lease sudah berakhir.',409);
 }
 if(b.action!=='ack'||!snow(b.channel_id)||!snow(b.message_id)||typeof b.ticket_id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.ticket_id))return err('Data tiket tidak valid.',400);
 const previous=await db.prepare('SELECT q.channel_id,q.message_id,l.ticket_id,l.guild_id,l.channel_id AS linked_channel,l.customer_id,o.customer_id AS order_customer FROM web_ticket_outbox q LEFT JOIN order_ticket_links l ON l.order_id=q.order_id JOIN orders o ON o.id=q.order_id WHERE q.order_id=? AND q.delivered_at IS NOT NULL').bind(b.order_id).first();
 if(previous){
  if(previous.channel_id!==b.channel_id||previous.message_id!==b.message_id||previous.ticket_id!==b.ticket_id||previous.guild_id!==guild||previous.linked_channel!==b.channel_id||previous.customer_id!==previous.order_customer)return err('Tiket sudah tercatat.',409);
  const conflict=await db.prepare('SELECT 1 AS bad FROM web_ticket_outbox WHERE order_id<>? AND message_id=? UNION ALL SELECT 1 FROM order_ticket_links WHERE order_id<>? AND channel_id=? AND guild_id<>? LIMIT 1').bind(b.order_id,b.message_id,b.order_id,b.channel_id,guild).first();
  return conflict?err('Pemetaan pesan memerlukan pemeriksaan.',409):json({ok:true,replayed:true});
 }
 const blocked=await db.prepare('SELECT closure_id FROM ticket_closure_fences WHERE guild_id=? AND (channel_id=? OR ticket_id=?)').bind(guild,b.channel_id,b.ticket_id).first();
 if(blocked)return err('Tiket sedang atau sudah ditutup.',409);
 let results;try{results=await db.batch([
 db.prepare("INSERT INTO order_ticket_links(order_id,customer_id,guild_id,channel_id,ticket_id,linked_at) SELECT o.id,o.customer_id,?,?,?,? FROM orders o JOIN web_ticket_outbox q ON q.order_id=o.id WHERE o.id=? AND q.lease_token=? AND q.lease_until>? AND q.delivered_at IS NULL AND o.status NOT IN ('completed','cancelled') AND NOT EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>o.id AND d.message_id=?) AND NOT EXISTS(SELECT 1 FROM order_ticket_links z WHERE z.channel_id=? AND z.guild_id<>?) AND NOT EXISTS(SELECT 1 FROM order_ticket_links x JOIN orders xo ON xo.id=x.order_id WHERE x.guild_id=? AND x.order_id<>o.id AND (((x.channel_id=? OR x.ticket_id=?) AND (x.customer_id<>o.customer_id OR x.channel_id<>? OR x.ticket_id<>?)) OR (x.customer_id=o.customer_id AND xo.status NOT IN ('completed','cancelled') AND (x.channel_id<>? OR x.ticket_id<>?)))) ON CONFLICT(order_id) DO NOTHING").bind(guild,b.channel_id,b.ticket_id,t,b.order_id,b.lease_token,t,b.message_id,b.channel_id,guild,guild,b.channel_id,b.ticket_id,b.channel_id,b.ticket_id,b.channel_id,b.ticket_id),
 db.prepare("UPDATE web_ticket_outbox SET channel_id=?,message_id=?,delivered_at=?,lease_token=NULL,lease_until=NULL WHERE order_id=? AND lease_token=? AND lease_until>? AND delivered_at IS NULL AND EXISTS(SELECT 1 FROM orders o WHERE o.id=web_ticket_outbox.order_id AND o.status NOT IN ('completed','cancelled')) AND EXISTS(SELECT 1 FROM order_ticket_links l WHERE l.order_id=web_ticket_outbox.order_id AND l.guild_id=? AND l.channel_id=? AND l.ticket_id=? AND l.customer_id=(SELECT customer_id FROM orders WHERE id=web_ticket_outbox.order_id)) AND NOT EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>web_ticket_outbox.order_id AND d.message_id=?) AND NOT EXISTS(SELECT 1 FROM order_ticket_links z WHERE z.channel_id=? AND z.guild_id<>?) AND NOT EXISTS(SELECT 1 FROM order_ticket_links x JOIN orders xo ON xo.id=x.order_id JOIN orders o ON o.id=web_ticket_outbox.order_id WHERE x.guild_id=? AND x.order_id<>o.id AND (((x.channel_id=? OR x.ticket_id=?) AND (x.customer_id<>o.customer_id OR x.channel_id<>? OR x.ticket_id<>?)) OR (x.customer_id=o.customer_id AND xo.status NOT IN ('completed','cancelled') AND (x.channel_id<>? OR x.ticket_id<>?))))").bind(b.channel_id,b.message_id,t,b.order_id,b.lease_token,t,guild,b.channel_id,b.ticket_id,b.message_id,b.channel_id,guild,guild,b.channel_id,b.ticket_id,b.channel_id,b.ticket_id,b.channel_id,b.ticket_id)
 ]);}catch(e){if(String(e.message).includes('ticket_closure_relink'))return err('Tiket sedang atau sudah ditutup.',409);throw e;}
 return results[1].meta.changes?json({ok:true}):err('Lease atau hubungan tiket tidak sesuai.',409);
}
