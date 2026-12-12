// Ticket-driven completion using the existing durable D1 fence and immutable financial triggers.
// Machine-only calls; a Discord bot must archive and confirm its own channel deletion first.
// No schema change and no synthetic payment. The order_work entry is an explicit SYSTEM archive
// reference associated with the assigned worker, not a claim that the worker submitted evidence.
const mode='verified_delete_v1',system='system:ticket-lifecycle';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const snow=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const active="o.status NOT IN ('completed','cancelled')";
const mapping="l.order_id=o.id AND l.customer_id=i.customer AND l.guild_id=i.guild AND l.channel_id=i.channel AND l.ticket_id=i.ticket";
const eligible=`EXISTS(SELECT 1 FROM order_ticket_links l JOIN orders o ON o.id=l.order_id WHERE ${mapping} AND o.customer_id=i.customer)
 AND NOT EXISTS(SELECT 1 FROM order_ticket_links l JOIN orders o ON o.id=l.order_id LEFT JOIN web_ticket_outbox q ON q.order_id=l.order_id WHERE (l.channel_id=i.channel OR l.guild_id=i.guild AND l.ticket_id=i.ticket) AND (l.guild_id<>i.guild OR l.customer_id<>i.customer OR o.customer_id<>i.customer OR l.channel_id<>i.channel OR l.ticket_id<>i.ticket OR q.delivered_at IS NULL OR q.channel_id IS NULL OR q.channel_id<>l.channel_id OR q.message_id IS NULL OR length(q.message_id) NOT BETWEEN 17 AND 20 OR q.message_id GLOB '*[^0-9]*' OR EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>q.order_id AND d.message_id=q.message_id)))
 AND NOT EXISTS(SELECT 1 FROM orders o WHERE o.customer_id=i.customer AND ${active} AND NOT (
 o.status IN ('claimed','confirmed','processing') AND o.assigned_to IS NOT NULL AND o.assigned_to<>o.customer_id
 AND EXISTS(SELECT 1 FROM order_ticket_links l WHERE ${mapping})
 AND EXISTS(SELECT 1 FROM order_finance f JOIN order_payment_totals p ON p.order_id=f.order_id WHERE f.order_id=o.id AND f.state='paid' AND p.received-p.excess_returned>=f.amount AND (f.paid_by=i.owner OR EXISTS(SELECT 1 FROM audit_events a JOIN order_receipts r ON r.order_id=a.target_id AND r.actor_id=a.actor_id AND r.created_at=a.created_at WHERE a.target_id=o.id AND a.action='payment:verified' AND a.actor_id=f.paid_by AND r.reference=f.payment_ref AND r.created_at=f.paid_at)) AND (f.kind IN ('joki','other') OR f.kind='seller' AND EXISTS(SELECT 1 FROM seller_order_fees s WHERE s.order_id=o.id)))
 AND NOT EXISTS(SELECT 1 FROM payment_claims p WHERE p.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM order_refunds r WHERE r.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM completed_refunds r WHERE r.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM receipt_refunds WHERE order_id=o.id AND kind='partial_cancel')
 AND NOT EXISTS(SELECT 1 FROM support_cases s WHERE s.order_id=o.id AND s.state='open' AND s.kind IN ('complaint','refund'))
 ))`;
const cte="WITH i(cid,customer,guild,channel,ticket,owner,stamp) AS (VALUES(?,?,?,?,?,?,?)) ";
const fence="f.closure_id=i.cid AND f.customer_id=i.customer AND f.guild_id=i.guild AND f.channel_id=i.channel AND f.ticket_id=i.ticket";
const result=(body,status=200)=>({body,status});
const conflict=()=>result({error:'Tiket atau pembayaran belum memenuhi syarat penyelesaian.'},409);
export async function ticketLifecycle(db,b,guild,owner,t){
 if(!uuid(b.closure_id)||!snow(b.customer_id)||!snow(b.channel_id)||!snow(guild)||!snow(owner)||typeof b.ticket_id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.ticket_id))return result({error:'Identitas tiket tidak valid.'},400);
 const args=[b.closure_id,b.customer_id,guild,b.channel_id,b.ticket_id,owner,t];
 const tag='ticket:lifecycle:'+guild+':'+b.customer_id+':'+b.channel_id+':'+b.ticket_id;
 const closedTag=tag+':close',reopenedTag=tag+':reopen';
 const stmt=(sql,...extra)=>db.prepare(cte+sql).bind(...args,...extra);
 const read=()=>stmt(`SELECT f.closed_at,f.transcript_channel_id,f.transcript_message_id FROM ticket_closure_fences f CROSS JOIN i WHERE ${fence}`).first();
 const has=action=>db.prepare('SELECT 1 AS yes FROM audit_events WHERE actor_id=? AND action=? AND target_id=?').bind(system,action,b.closure_id).first();
 const modeGuard="EXISTS(SELECT 1 FROM audit_events a WHERE a.actor_id='"+system+"' AND a.target_id=i.cid AND a.action=?)";
 const pending=`EXISTS(SELECT 1 FROM ticket_closure_fences f WHERE ${fence} AND f.closed_at IS NULL)`;
 const noIntent="NOT EXISTS(SELECT 1 FROM audit_events a WHERE a.actor_id='"+system+"' AND a.target_id=i.cid AND a.action LIKE 'ticket:delete-intent:%')";
 const ack=state=>result({ok:true,mode,state,closure_id:b.closure_id});
 const old=await read();
 if(b.action==='ticket-lifecycle-close'){
  if(old)return await has(closedTag)&&old.closed_at===null?ack('closed_pending_delete'):conflict();
  if(await has(closedTag))return conflict(); // a reopened closure UUID cannot be reused
  await db.batch([
   stmt(`INSERT INTO ticket_closure_fences(closure_id,customer_id,guild_id,channel_id,ticket_id,started_at) SELECT cid,customer,guild,channel,ticket,stamp FROM i WHERE ${eligible} AND NOT EXISTS(SELECT 1 FROM audit_events a WHERE a.actor_id=? AND a.action=? AND a.target_id=i.cid) AND NOT EXISTS(SELECT 1 FROM audit_events a WHERE a.actor_id='system:ticket-closure' AND a.target_id=i.cid AND a.action LIKE 'ticket:unfenced-cancel:%') ON CONFLICT DO NOTHING`,system,closedTag),
   stmt("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,cid,stamp FROM i WHERE changes()=1",system,closedTag)
  ]);
  const current=await read();return current?.closed_at===null&&await has(closedTag)?ack('closed_pending_delete'):conflict();
 }
 if(!old){if(b.action==='ticket-lifecycle-reopen'&&await has(reopenedTag))return ack('reopened');return conflict();}
 if(!await has(closedTag))return conflict();
 if(b.action==='ticket-lifecycle-reopen'){
  if(old.closed_at!==null)return conflict();
  await db.batch([
   stmt(`DELETE FROM ticket_closure_fences WHERE closure_id=(SELECT cid FROM i) AND EXISTS(SELECT 1 FROM i WHERE ${pending} AND ${modeGuard} AND ${noIntent})`,closedTag),
   stmt("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,cid,stamp FROM i WHERE changes()=1",system,reopenedTag)
  ]);
  return !await read()&&await has(reopenedTag)?ack('reopened'):conflict();
 }
 if(!snow(b.transcript_channel_id)||!snow(b.transcript_message_id)||b.transcript_channel_id===b.channel_id)return result({error:'Bukti arsip tidak valid.'},400);
 const intent='ticket:delete-intent:'+b.transcript_channel_id+':'+b.transcript_message_id;
 const matching=old.transcript_channel_id===b.transcript_channel_id&&old.transcript_message_id===b.transcript_message_id;
 if(old.closed_at!==null)return b.action==='ticket-lifecycle-finish'&&matching&&await has(intent)?ack('deleted'):conflict();
 if(b.action==='ticket-lifecycle-prepare'){
  if(await has(intent))return (await stmt(`SELECT 1 AS yes FROM i WHERE ${pending} AND ${eligible}`).first())?ack('prepared'):conflict();
  await stmt(`INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,cid,stamp FROM i WHERE ${pending} AND ${modeGuard} AND ${noIntent} AND ${eligible}`,system,intent,closedTag).run();
  return await has(intent)?ack('prepared'):conflict();
 }
 if(b.action==='ticket-lifecycle-finish'){
  if(b.discord_deleted!==true||!await has(intent))return conflict();
  const deleted='ticket:deleted:'+b.transcript_channel_id+':'+b.transcript_message_id;
  const guard=`${pending} AND ${eligible} AND ${modeGuard}`;
  const archive='SYSTEM: verified ticket deletion; private transcript receipt '+b.transcript_channel_id+'/'+b.transcript_message_id+'; closure '+b.closure_id;
  // Each write is in one D1 batch; the first row is the exact immutable receipt.
  // A separate per-order system audit event distinguishes archival evidence from worker submissions.
  await db.batch([
   stmt(`INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,cid,stamp FROM i WHERE ${guard}`,system,deleted,intent),
   stmt(`INSERT INTO order_work(order_id,worker_id,evidence,submitted_at) SELECT o.id,o.assigned_to,?,i.stamp FROM orders o CROSS JOIN i WHERE o.customer_id=i.customer AND ${active} AND ${guard} ON CONFLICT(order_id) DO UPDATE SET worker_id=excluded.worker_id,evidence=excluded.evidence,submitted_at=excluded.submitted_at WHERE order_work.worker_id<>excluded.worker_id`,archive,intent),
   stmt(`INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,?,o.id,i.stamp FROM orders o CROSS JOIN i WHERE o.customer_id=i.customer AND ${active} AND ${guard}`,system,'order:completed_by_ticket_delete:'+b.closure_id,intent),
   stmt(`UPDATE orders SET status='completed',updated_at=(SELECT stamp FROM i) WHERE id IN (SELECT o.id FROM orders o CROSS JOIN i WHERE o.customer_id=i.customer AND ${active} AND ${guard})`,intent),
   stmt(`UPDATE ticket_closure_fences SET closed_at=(SELECT stamp FROM i),transcript_channel_id=?,transcript_message_id=? WHERE closure_id=(SELECT cid FROM i) AND EXISTS(SELECT 1 FROM i WHERE ${pending} AND ${eligible} AND ${modeGuard} AND NOT EXISTS(SELECT 1 FROM orders o WHERE o.customer_id=i.customer AND ${active}))`,b.transcript_channel_id,b.transcript_message_id,deleted)
  ]);
  const done=await read();return done?.closed_at!=null&&done.transcript_channel_id===b.transcript_channel_id&&done.transcript_message_id===b.transcript_message_id?ack('deleted'):conflict();
 }
 return result({error:'Aksi tidak valid.'},400);
}
export async function ticketLifecycleReadiness(db,b,guild,owner,t){
 if(!snow(b.customer_id)||!snow(b.channel_id)||!snow(guild)||!snow(owner)||typeof b.ticket_id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.ticket_id))return result({error:'Identitas tiket tidak valid.'},400);
 const row=await db.prepare(cte+`SELECT CASE WHEN ${eligible} THEN 1 ELSE 0 END AS ready FROM i`).bind('00000000-0000-0000-0000-000000000000',b.customer_id,guild,b.channel_id,b.ticket_id,owner,t).first();
 return result({ok:true,read_only:true,mode,eligible:row?.ready===1});
}
export {mode as ticketLifecycleMode};
