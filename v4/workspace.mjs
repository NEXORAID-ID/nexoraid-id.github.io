import {refundPolicyReady,refundCommissionReport,refundEligibleMargin} from './refund-commission-policy.mjs';
import {financialReport} from './financial-report.mjs';
import {sellerFinancialReconciliation} from './seller-financial-reconciliation.mjs';
import {sellerManualPayoutEnabled,sellerManualPayoutReady} from './seller-payout-manual.mjs';
import {payoutOverview} from './payout-overview.mjs';
import {activePresence,PRESENCE_TTL,persistentPresenceSQL,workerCapacitySQL} from './worker-dispatch.mjs';
// Workspace records are manual attestations; no bank transfer or payment gateway is called.
const staff=u=>['owner','management'].includes(u.role),owner=u=>u.role==='owner';
const idRe=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const amount=n=>Number.isSafeInteger(n)&&n>=1&&n<=999999999;
const str=(s,min,max)=>typeof s==='string'&&s.trim().length>=min&&s.trim().length<=max?s.trim():null;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
const err=(error,status=400)=>json({error},status),deny=()=>err('Akses tidak diizinkan.',403);
const epoch=()=>Math.floor(Date.now()/1000);
async function write(db,stmt,user,action,id,t){
 try{
  const [result]=await db.batch([stmt,db.prepare('INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,?,? WHERE changes()=1').bind(user.id,action,id,t)]);
  return result.meta.changes?json({ok:true,id}):err('Syarat belum terpenuhi atau data sudah berubah.',409);
 }catch(e){
  if(/cash_reference_conflict|cash_period_closed|payout_approval_required|payout_not_pending|refund_commission_balance|insufficient_balance|refund_not_allowed|refund_duplicate_reference/.test(String(e.message)))return err('Referensi sudah digunakan, periode kas ditutup, atau status pencairan berubah. Periksa dan rekonsiliasi dahulu.',409);
  throw e;
 }
}
async function page(db,url,table,fields,where,args){
 const cursor=url.searchParams.get('before')||'';
 if(url.searchParams.getAll('before').length>1||cursor&&!idRe.test(cursor))return err('Cursor tidak valid.');
 const rows=(await db.prepare('SELECT '+fields+' FROM '+table+' WHERE '+where+' AND id>? ORDER BY id LIMIT 51').bind(...args,cursor).all()).results;
 return json({items:rows.slice(0,50),next:rows.length>50?rows[49].id:null});
}
// WIB boundaries: inclusive start, exclusive end. Annual reports use the
// same ledger, role checks and money definitions as monthly reports.
export function reportPeriod(params,now){
 const keys=['year','month','day','week'],present=keys.filter(k=>params.has(k));
 if(present.length>1||keys.some(k=>params.getAll(k).length>1))return null;
 const kind=present[0]||'month',annual=kind==='year';
 const value=params.get(kind)??new Date(now*1000+25200000).toISOString().slice(0,7);
 if(kind==='day'||kind==='week'){
  if(!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)||value<'2000-01-01'||value>'2100-12-31')return null;
  const utc=Date.parse(value+'T00:00:00Z');
  if(!Number.isFinite(utc)||new Date(utc).toISOString().slice(0,10)!==value)return null;
  const day=utc/1000-25200,start=kind==='week'?day-((new Date(utc).getUTCDay()+6)%7)*86400:day;
  return {value:new Date((start+25200)*1000).toISOString().slice(0,10),annual:false,kind,start,end:start+(kind==='week'?7:1)*86400};
 }
 if(annual?!/^\d{4}$/.test(value)||value<'2000'||value>'2100':!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)||value<'2000-01'||value>'2100-12')return null;
 const [y,mo=1]=value.split('-').map(Number);
 return {value,annual,start:Date.UTC(y,mo-1,1)/1000-25200,end:Date.UTC(y,annual?12:mo,1)/1000-25200};
}
export async function workspace({p,m,url,user,env,readBody,r}){
 const db=env.DB,t=epoch(),get=m==='GET',post=m==='POST';
 if(p==='/api/workspace/payouts'&&(get||post)){
  const entitled=user.role==='worker'||user.worker_access||Boolean(await db.prepare('SELECT order_id FROM all_order_settlements WHERE worker_id=? LIMIT 1').bind(user.id).first());if(!owner(user)&&!entitled)return deny();
  if(get){
   const cursor=url.searchParams.get('before')||'';
   if(url.searchParams.getAll('before').length>1||cursor&&!idRe.test(cursor))return err('Cursor tidak valid.');
   return json(await payoutOverview(db,user,cursor,await refundPolicyReady(db)));
  }
  if(owner(user)||!entitled)return deny();
  const b=await readBody(r);if(!amount(b?.amount))return err('Nominal pencairan tidak valid.');
  const id=crypto.randomUUID();
  const earnedSource=await refundPolicyReady(db)?'commission_eligible_settlements':'all_order_settlements';
  return write(db,db.prepare("INSERT INTO payout_requests(id,worker_id,amount,created_at) SELECT ?,?,?,? WHERE ? <= (SELECT COALESCE(SUM(worker_share),0) FROM "+earnedSource+" WHERE worker_id=?) - (SELECT COALESCE(SUM(amount),0) FROM payout_requests WHERE worker_id=? AND state IN ('pending','paid'))").bind(id,user.id,b.amount,t,b.amount,user.id,user.id),user,'payout:request',id,t);
 }
 const payout=p.match(/^\/api\/workspace\/payouts\/([a-f0-9-]{36})$/);
 if(payout&&post&&idRe.test(payout[1])){
  if(!owner(user))return deny();
  const b=await readBody(r),ref=str(b?.reference,4,80),id=payout[1];
  if(!ref||!['approved','paid','rejected'].includes(b?.state))return err('Status dan referensi / alasan wajib.');
  if(b.state==='approved')return write(db,db.prepare("INSERT INTO payout_approvals SELECT id,?,?,? FROM payout_requests WHERE id=? AND state='pending' ON CONFLICT(payout_id) DO NOTHING").bind(user.id,t,ref,id),user,'payout:approved',id,t);
  if(b.state==='paid'&&!await db.prepare('SELECT payout_id FROM payout_approvals WHERE payout_id=?').bind(id).first())return err('Pencairan harus disetujui terlebih dahulu.',409);
  return write(db,db.prepare("UPDATE payout_requests SET state=?,reviewed_at=?,reviewed_by=?,reference=? WHERE id=? AND state='pending' AND (?<>'paid' OR (EXISTS(SELECT 1 FROM payout_approvals WHERE payout_id=payout_requests.id) AND NOT EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=?)))").bind(b.state,t,user.id,ref,id,b.state,ref),user,'payout:'+b.state,id,t);
 }
 if(p==='/api/workspace/expenses'&&(get||post)){
  if(!owner(user))return deny();
  if(get)return page(db,url,'operating_expenses','id,category,amount,note,reference,created_at','1=1',[]);
  const b=await readBody(r),note=str(b?.note,3,200),ref=str(b?.reference,4,80);
  if(!amount(b?.amount)||!note||!ref||!['hosting','supplier','marketing','tools','other'].includes(b?.category))return err('Data biaya tidak valid.');
  const id=crypto.randomUUID();
  return write(db,db.prepare('INSERT INTO operating_expenses(id,category,amount,note,reference,actor_id,created_at) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM operating_expenses WHERE reference=?)').bind(id,b.category,b.amount,note,ref,user.id,t,ref),user,'expense:record',id,t);
 }
 if(p==='/api/workspace/report'&&get){
  if(!staff(user))return deny();
  const period=reportPeriod(url.searchParams,t);if(!period)return err('Periode tidak valid.');
  const {value:month,annual,start,end}=period;
  const raw=url.searchParams.get('workers_after'),parts=raw?.split(':')||[];
  if(url.searchParams.getAll('workers_after').length>1||raw!==null&&(parts.length!==2||!/^\d{1,12}$/.test(parts[0])||!Number.isSafeInteger(Number(parts[0]))||!/^[a-zA-Z0-9_-]{1,80}$/.test(parts[1])))return err('Cursor laporan tidak valid.');
  const page=(await db.prepare("WITH roster AS (SELECT u.id,u.display_name,CASE WHEN p.available=1 AND p.updated_at<=? AND (p.updated_at>? OR "+persistentPresenceSQL('p')+") THEN 1 ELSE 0 END AS available,COUNT(o.id) AS completed FROM users u LEFT JOIN worker_presence p ON p.worker_id=u.id LEFT JOIN orders o ON o.assigned_to=u.id AND o.status='completed' AND o.updated_at>=? AND o.updated_at<? WHERE u.role='worker' GROUP BY u.id), page AS (SELECT * FROM roster "+(raw===null?"":"WHERE completed<? OR (completed=? AND id>?) ")+"ORDER BY completed DESC,id LIMIT 101), attendance AS (SELECT actor_id,action,created_at,LEAD(created_at) OVER(PARTITION BY actor_id ORDER BY created_at,id) AS next_at FROM audit_events WHERE action IN ('worker:attendance:on','worker:attendance:off') AND actor_id=target_id AND created_at<=? AND actor_id IN (SELECT id FROM page)), duration AS (SELECT actor_id,SUM(MAX(0,MIN(COALESCE(next_at,?),?,?)-MAX(created_at,?))) AS seconds FROM attendance WHERE action='worker:attendance:on' AND created_at<? GROUP BY actor_id), assignments AS (SELECT actor_id,COUNT(DISTINCT target_id) AS n FROM audit_events WHERE action='order:auto_assign' AND created_at>=? AND created_at<? AND actor_id IN (SELECT id FROM page) GROUP BY actor_id), jobs AS (SELECT assigned_to,COUNT(*) AS n FROM orders WHERE status IN ('claimed','confirmed','processing') AND assigned_to IN (SELECT id FROM page) GROUP BY assigned_to) SELECT page.*,COALESCE(duration.seconds,0) AS attendance_seconds,COALESCE(assignments.n,0) AS auto_assigned,COALESCE(jobs.n,0) AS active FROM page LEFT JOIN duration ON duration.actor_id=page.id LEFT JOIN assignments ON assignments.actor_id=page.id LEFT JOIN jobs ON jobs.assigned_to=page.id ORDER BY page.completed DESC,page.id").bind(t,t-PRESENCE_TTL,start,end,...(raw===null?[]:[Number(parts[0]),Number(parts[0]),parts[1]]),t,t,end,t,start,end,start,end).all()).results;
  const workerData={workers:page.slice(0,100),workers_next:page.length>100?page[99].completed+':'+page[99].id:null,worker_period_basis:'completed_updated_at_and_attendance_events',active_presence_as_of:t};
  if(raw!==null)return json({month,...workerData});
  const counts=(await db.prepare('SELECT status,COUNT(*) AS count FROM orders WHERE created_at>=? AND created_at<? GROUP BY status').bind(start,end).all()).results;
  const result={month,...(annual?{period:'year',year:month}:period.kind?{period:period.kind,start,end}:{}),counts,order_count_basis:'created_in_period_current_status',...workerData};
  if(owner(user)){result.finance=await financialReport(db,period);if(await refundPolicyReady(db)){result.finance.refund_commission=await refundCommissionReport(db,period);result.finance.eligible_margin=await refundEligibleMargin(db,period);}result.finance.consolidated={available:false,net_profit_certified:false};if(sellerManualPayoutEnabled(env)&&await sellerManualPayoutReady(db)){try{const x=await sellerFinancialReconciliation(db,period,'manual');result.finance.consolidated={available:true,net_profit_certified:false,known_margin:x.known_margin_before_unrecorded_costs,book_net_profit:x.book_net_profit,book_profit_state:x.book_profit_state,owner_share:x.owner_share_before_resale,recorded_cost_basis:x.recorded_cost_basis,operating_expenses:x.operating_expenses,completed_refund_cost:x.completed_refund_cost,seller_commission:x.seller_commission_recorded,seller_refund_reduction:x.seller_commission_refund_reduction,worker_refund_reduction:x.worker_commission_refund_reduction,seller_paid_out:x.seller_payout_external,flags:x.reconciliation_flags,missing_cost_count:x.missing_cost_count,missing_commission_count:x.attributed_settlements_without_journal};}catch{result.finance.consolidated.reason='reconciliation_unavailable';}}}
  return json(result);
 }
 if(p==='/api/workspace/presence'&&(get||post)){
  if(user.role!=='worker'&&!user.worker_access)return deny();
  if(get){const row=await db.prepare('SELECT p.available,p.updated_at,'+persistentPresenceSQL('p')+' AS persistent FROM worker_presence p WHERE worker_id=?').bind(user.id).first();const available=activePresence(row,t),persistent=available&&Boolean(row?.persistent);const load=await db.prepare("SELECT "+workerCapacitySQL('u',env.WORKER_MAX_ACTIVE_TICKETS)+" AS capacity,(SELECT COUNT(DISTINCT o.customer_id) FROM orders o WHERE o.assigned_to=u.id AND o.status IN ('claimed','confirmed','processing')) AS active_tickets FROM users u WHERE u.id=?").bind(user.id).first();if(!load)return deny();return json({available,persistent,expires_at:available&&!persistent?row.updated_at+PRESENCE_TTL:null,...load});}
  const b=await readBody(r);if(typeof b?.available!=='boolean')return err('Status tidak valid.');
  // Idempotent repeated ON/OFF does not restart attendance or fairness counters.
  await db.batch([
   db.prepare('INSERT INTO worker_presence VALUES(?,?,?) ON CONFLICT(worker_id) DO UPDATE SET available=excluded.available,updated_at=excluded.updated_at WHERE worker_presence.available<>excluded.available OR (excluded.available=1 AND NOT '+persistentPresenceSQL('worker_presence')+')').bind(user.id,Number(b.available),t),
   db.prepare('INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,?,? WHERE changes()=1').bind(user.id,b.available?'worker:attendance:on':'worker:attendance:off',user.id,t)
  ]);
  return json({ok:true,id:user.id});
 }
 if(p==='/api/workspace/support'&&get){
  const filter=url.searchParams.get('state')||'',q=(url.searchParams.get('q')||'').trim();
  if(url.searchParams.getAll('state').length>1||url.searchParams.getAll('q').length>1||!['','open','resolved','escalated'].includes(filter)||q.length>100)return err('Filter bantuan tidak valid.');
  const team=staff(user),escalation="EXISTS(SELECT 1 FROM audit_events WHERE target_id=support_cases.id AND action='support:escalate')";
  if(filter==='escalated'&&!team)return deny();
  const where=[team?'1=1':'customer_id=?'],args=team?[]:[user.id];
  if(filter==='escalated')where.push("state='open' AND "+escalation);
  else if(filter){where.push('state=?');args.push(filter);}
  if(q){where.push('(instr(lower(id),lower(?))>0 OR instr(lower(order_id),lower(?))>0 OR instr(lower(message),lower(?))>0)');args.push(q,q,q);}
  const extra=team?",(SELECT MAX(created_at) FROM audit_events WHERE target_id=support_cases.id AND action='support:escalate') AS escalated_at":"";
  return page(db,url,'support_cases','id,order_id,customer_id,kind,message,state,resolution,created_at,resolved_at'+extra,where.join(' AND '),args);
 }
 const escalation=p.match(/^\/api\/workspace\/support\/([a-f0-9-]{36})\/escalate$/);
 if(escalation&&post&&idRe.test(escalation[1])){
  if(!staff(user))return deny();
  const b=await readBody(r),id=escalation[1];if(!b||Object.keys(b).length)return err('Permintaan tidak valid.');
  const result=await db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'support:escalate',id,? FROM support_cases WHERE id=? AND state='open' AND NOT EXISTS(SELECT 1 FROM audit_events WHERE target_id=support_cases.id AND action='support:escalate')").bind(user.id,t,id).run();
  if(result.meta.changes)return json({ok:true,id});
  if(await db.prepare("SELECT 1 FROM support_cases s WHERE s.id=? AND s.state='open' AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=s.id AND a.action='support:escalate')").bind(id).first())return json({ok:true,id});
  return err('Kasus tidak terbuka atau tidak tersedia.',409);
 }
 const support=p.match(/^\/api\/workspace\/support\/([a-f0-9-]{36})$/);
 if(support&&post&&idRe.test(support[1])){
  if(!staff(user))return deny();const b=await readBody(r),note=str(b?.resolution,10,500),id=support[1];if(!note)return err('Resolusi 10–500 karakter.');
  return write(db,db.prepare("UPDATE support_cases SET state='resolved',resolution=?,resolved_by=?,resolved_at=? WHERE id=? AND state='open'"+(owner(user)?"":" AND NOT EXISTS(SELECT 1 FROM audit_events WHERE target_id=support_cases.id AND action='support:escalate')")).bind(note,user.id,t,id),user,'support:resolve',id,t);
 }
 const orderRoute=p.match(/^\/api\/workspace\/orders\/([a-f0-9-]{36})\/(receipt|support|review|refund|timeline|reject-receipt|completed-refund|receipt-refund)$/);
 if(!orderRoute||!idRe.test(orderRoute[1]))return null;
 const [,id,action]=orderRoute;
 const order=await db.prepare('SELECT o.id,o.customer_id,o.assigned_to,o.status,f.amount,f.state AS payment_state FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id WHERE o.id=?').bind(id).first();
 if(!order)return err('Order tidak ditemukan.',404);
 const owns=order.customer_id===user.id,assigned=user.role==='worker'&&order.assigned_to===user.id;
 if(!owns&&!staff(user)&&!assigned)return err('Order tidak ditemukan.',404);
 if(action==='timeline'&&get){
  const raw=url.searchParams.get('events_before'),before=raw===null?null:Number(raw);
  if(url.searchParams.getAll('events_before').length>1||raw!==null&&(!/^\d+$/.test(raw)||!Number.isSafeInteger(before)||before<1))return err('Cursor riwayat tidak valid.');
  const readEvents=async()=>(await db.prepare("SELECT id,action,created_at FROM audit_events WHERE target_id=? AND (action LIKE 'status:%' OR action IN ('order:create','claim','order:assign','order:auto_assign','order:handoff','invoice:quote','invoice:auto_quote','invoice:quote_supplier_confirmed','invoice:quote_owner_confirmed','invoice:direct_checkout','payment:verified','work:evidence','order:customer_cancel','payment:claim','payment:claim_rejected','refund:record','refund:completed','refund:partial_cancel','refund:overpayment','ticket:link') OR action LIKE 'order:completed_by_ticket_delete:%' OR action LIKE 'order:done:discord:%') "+(before===null?'':' AND id<?')+" ORDER BY id DESC LIMIT 101").bind(id,...(before===null?[]:[before])).all()).results;
  const page=rows=>({events:rows.slice(0,100),events_next:rows.length>100?rows[99].id:null});
  if(before!==null)return json(page(await readEvents()));
  const [events,receipt,review,refund,verified_receipts,receipt_refunds,rejected_receipts,proof_reused]=await Promise.all([
   readEvents(),
   (async()=>owns||owner(user)?await db.prepare('SELECT amount,reference,submitted_at FROM payment_claims WHERE order_id=?').bind(id).first():null)(),
   (async()=>owns||staff(user)||assigned?await db.prepare('SELECT rating,note,created_at FROM order_reviews WHERE order_id=?').bind(id).first():null)(),
   (async()=>!owns&&!owner(user)?null:await db.prepare('SELECT SUM(amount) AS amount,MAX(created_at) AS created_at FROM (SELECT amount,created_at FROM order_refunds WHERE order_id=? UNION ALL SELECT amount,created_at FROM completed_refunds WHERE order_id=?) HAVING COUNT(*)>0').bind(id,id).first())(),
   (async()=>owns||owner(user)?(await db.prepare('SELECT amount,reference,created_at FROM order_receipts WHERE order_id=? ORDER BY created_at,id LIMIT 100').bind(id).all()).results:[])(),
   (async()=>owns||owner(user)?(await db.prepare('SELECT kind,amount,reference,created_at FROM receipt_refunds WHERE order_id=? ORDER BY created_at,id LIMIT 100').bind(id).all()).results:[])(),
   (async()=>owns||owner(user)?(await db.prepare('SELECT reason,created_at FROM rejected_payment_claims WHERE order_id=? ORDER BY created_at DESC,id DESC LIMIT 20').bind(id).all()).results:[])(),
   (async()=>owner(user)?Boolean((await db.prepare("SELECT EXISTS(SELECT 1 FROM payment_claims c WHERE c.order_id=? AND c.reference LIKE 'proof:%' AND (EXISTS(SELECT 1 FROM payment_claims x WHERE x.order_id<>c.order_id AND x.reference=c.reference) OR EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id<>c.order_id AND a.action='payment:proof_consumed:'||c.reference))) AS reused").bind(id).first())?.reused):false)()
  ]);
  return json({...page(events),receipt,review,refund,verified_receipts,receipt_refunds,rejected_receipts,...(owner(user)?{proof_reused}: {})});
 }
 if(!post)return err('Metode tidak diizinkan.',405);
 const b=await readBody(r);
 if(action==='reject-receipt'){
  if(!owner(user))return deny();const reason=str(b?.reason,10,300);if(!reason)return err('Alasan 10–300 karakter wajib.');
  const claim=await db.prepare('SELECT reference,submitted_at,amount FROM payment_claims WHERE order_id=?').bind(id).first();
  if(!claim)return err('Tidak ada laporan pembayaran yang dapat ditolak.',409);
  let revision=b.claim_revision;
  if(revision!==undefined&&(!Number.isSafeInteger(revision)||revision<1))return err('Versi bukti pembayaran tidak valid.',400);
  const current=await db.prepare("SELECT MAX(id) AS revision FROM audit_events WHERE target_id=? AND action='payment:claim'").bind(id).first();
  if(revision!==undefined&&current?.revision!==revision)return err('Bukti pembayaran berubah. Muat ulang sebelum menolak.',409);
  if(revision===undefined&&Number.isSafeInteger(current?.revision)&&current.revision>0)revision=current.revision;
  const claimId=crypto.randomUUID();
  const results=await db.batch([db.prepare("INSERT INTO rejected_payment_claims SELECT ?,c.order_id,c.amount,c.reference,c.submitted_at,?,?,? FROM payment_claims c JOIN order_finance f ON f.order_id=c.order_id WHERE c.order_id=? AND f.state='quoted' AND c.reference=? AND c.submitted_at=? AND c.amount=?"+(revision!==undefined?" AND (SELECT MAX(a.id) FROM audit_events a WHERE a.target_id=c.order_id AND a.action='payment:claim')=?":'')).bind(claimId,reason,user.id,t,id,claim.reference,claim.submitted_at,claim.amount,...(revision!==undefined?[revision]:[])),db.prepare("DELETE FROM payment_claims WHERE order_id=? AND EXISTS(SELECT 1 FROM rejected_payment_claims WHERE id=?)").bind(id,claimId),db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'payment:claim_rejected',?,? WHERE changes()=1").bind(user.id,id,t)]);
  return results[0].meta.changes?json({ok:true}):err('Tidak ada laporan pembayaran yang dapat ditolak.',409);
 }
 if(action==='receipt'){
  if(!owns)return deny();if(await db.prepare("SELECT 1 FROM audit_events WHERE target_id=? AND action='invoice:direct_checkout'").bind(id).first())return err('Unggah bukti pembayaran melalui tombol checkout; nominal ditentukan server.',409);const ref=str(b?.reference,4,80);
  if(!ref||!amount(b?.amount))return err('Nominal aktual dan referensi wajib.');
  return write(db,db.prepare("INSERT INTO payment_claims(order_id,customer_id,reference,amount,submitted_at) SELECT o.id,?,?,?,? FROM orders o JOIN order_finance f ON f.order_id=o.id WHERE o.id=? AND o.customer_id=? AND o.status IN ('claimed','confirmed','processing') AND f.state='quoted' AND NOT EXISTS(SELECT 1 FROM cash_movements WHERE trim(reference)=?) ON CONFLICT(order_id) DO NOTHING").bind(user.id,ref,b.amount,t,id,user.id,ref),user,'payment:claim',id,t);
 }
 if(action==='support'){
  if(!owns)return deny();const note=str(b?.message,10,500);if(!note||!['question','complaint','refund'].includes(b?.kind))return err('Jenis dan pesan 10–500 karakter wajib.');
  const caseId=crypto.randomUUID();
  return write(db,db.prepare("INSERT INTO support_cases(id,order_id,customer_id,kind,message,created_at) SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM support_cases WHERE order_id=? AND state='open')").bind(caseId,id,user.id,b.kind,note,t,id),user,'support:open',caseId,t);
 }
 if(action==='review'){
  if(!owns)return deny();const note=typeof b?.note==='string'&&b.note.length<=300?b.note.trim():null;
  if(!Number.isInteger(b?.rating)||b.rating<1||b.rating>5||note===null)return err('Rating 1–5 dan catatan maksimal 300 karakter.');
  return write(db,db.prepare("INSERT INTO order_reviews SELECT id,customer_id,?,?,? FROM orders WHERE id=? AND customer_id=? AND status='completed' ON CONFLICT(order_id) DO NOTHING").bind(b.rating,note,t,id,user.id),user,'review:submit',id,t);
 }
 if(action==='completed-refund'){
  if(!owner(user))return deny();const ref=str(b?.reference,4,80),reason=str(b?.reason,10,300);
  if(!ref||!reason||!amount(b?.amount)||b.owner_bears_cost!==true)return err('Nominal, referensi, alasan dan persetujuan beban owner wajib.');
  const rid=crypto.randomUUID();
  try{return await write(db,db.prepare("INSERT INTO completed_refunds SELECT ?,o.id,?,?,?,?,? FROM orders o JOIN order_finance f ON f.order_id=o.id WHERE o.id=? AND o.status='completed' AND f.state='paid' AND ?<=f.amount-(SELECT COALESCE(SUM(amount),0) FROM completed_refunds WHERE order_id=o.id) AND NOT EXISTS(SELECT 1 FROM completed_refunds WHERE reference=?) AND NOT EXISTS(SELECT 1 FROM order_refunds WHERE reference=? OR order_id=o.id)").bind(rid,b.amount,ref,reason,user.id,t,id,b.amount,ref,ref),user,'refund:completed',id,t);}catch(e){if(String(e.message).includes('refund_limit'))return err('Refund melebihi pembayaran atau sudah tercatat.',409);throw e;}
 }
 if(action==='receipt-refund'){
  if(!owner(user))return deny();const ref=str(b?.reference,4,80);
  if(!ref||!amount(b?.amount)||!['partial_cancel','overpayment'].includes(b?.kind)||b.confirmed!==true)return err('Jenis, nominal aktual, referensi transfer dan konfirmasi wajib.');
  try{return await write(db,db.prepare('INSERT INTO receipt_refunds VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),id,b.kind,b.amount,ref,user.id,t),user,'refund:'+b.kind,id,t);}
  catch(e){if(/refund_limit|cash_reference_conflict|cash_period_closed|UNIQUE constraint/.test(String(e.message)))return err('Refund melebihi saldo atau referensi sudah digunakan.',409);throw e;}
 }
 if(action==='refund'){
  if(!owner(user))return deny();const ref=str(b?.reference,4,80);
  if(!ref||!amount(b?.amount)||b.amount!==order.amount)return err('Refund penuh harus sesuai pembayaran dan referensi transfer.');
  return write(db,db.prepare("INSERT INTO order_refunds(order_id,amount,reference,actor_id,created_at) SELECT o.id,f.amount,?,?,? FROM orders o JOIN order_finance f ON f.order_id=o.id WHERE o.id=? AND (o.status IN ('claimed','confirmed','processing') OR (o.status='requested' AND o.assigned_to IS NULL AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='view' AND name='paid_requested_refund_v37') AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.action='invoice:direct_checkout'))) AND f.state='paid' AND f.amount=? AND NOT EXISTS(SELECT 1 FROM order_refunds WHERE order_id=o.id OR reference=?) AND NOT EXISTS(SELECT 1 FROM completed_refunds WHERE reference=?)").bind(ref,user.id,t,id,b.amount,ref,ref),user,'refund:record',id,t);
 }
 return null;
}
