// Actor-authenticated Discord-only completion. The staff chat is an explicit
// completion attestation, not proof of payment or a fabricated worker upload.
const guild='1487728359482851348';
const snow=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const result=(status,body)=>({status,body});
const allowed="(i.role='owner' AND i.actor=i.owner OR i.role='management' AND EXISTS(SELECT 1 FROM management_grants WHERE user_id=i.actor) OR i.role='worker' AND o.assigned_to=i.actor AND EXISTS(SELECT 1 FROM users u WHERE u.id=i.actor AND u.role='worker') AND NOT EXISTS(SELECT 1 FROM management_grants WHERE user_id=i.actor)) AND NOT EXISTS(SELECT 1 FROM account_suspensions WHERE user_id=i.actor)";
const linked="EXISTS(SELECT 1 FROM order_ticket_links l JOIN web_ticket_outbox q ON q.order_id=l.order_id WHERE l.order_id=o.id AND l.customer_id=o.customer_id AND l.guild_id=i.guild AND l.channel_id=i.channel AND l.ticket_id=i.ticket AND q.channel_id=l.channel_id AND q.message_id=i.order_message AND q.delivered_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>q.order_id AND d.message_id=q.message_id))";
const guard=`o.id=i.id AND o.status IN ('claimed','confirmed','processing') AND o.assigned_to IS NOT NULL AND o.assigned_to<>o.customer_id AND ${allowed} AND ${linked}
 AND NOT EXISTS(SELECT 1 FROM order_ticket_links l WHERE (l.channel_id=i.channel OR l.guild_id=i.guild AND l.ticket_id=i.ticket) AND (l.guild_id<>i.guild OR l.customer_id<>o.customer_id OR l.channel_id<>i.channel OR l.ticket_id<>i.ticket))
 AND NOT EXISTS(SELECT 1 FROM ticket_closure_fences f WHERE f.guild_id=i.guild AND (f.channel_id=i.channel OR f.ticket_id=i.ticket OR (f.customer_id=o.customer_id AND f.closed_at IS NULL)))
 AND EXISTS(SELECT 1 FROM order_finance f JOIN order_payment_totals p ON p.order_id=f.order_id WHERE f.order_id=o.id AND f.state='paid' AND p.received-p.excess_returned>=f.amount AND (f.paid_by=i.owner OR EXISTS(SELECT 1 FROM audit_events a JOIN order_receipts r ON r.order_id=a.target_id AND r.actor_id=a.actor_id AND r.created_at=a.created_at WHERE a.target_id=o.id AND a.action='payment:verified' AND a.actor_id=f.paid_by AND r.reference=f.payment_ref AND r.created_at=f.paid_at)) AND (f.kind IN ('joki','other') OR f.kind='seller' AND EXISTS(SELECT 1 FROM seller_order_fees s WHERE s.order_id=o.id)))
 AND NOT EXISTS(SELECT 1 FROM payment_claims WHERE order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM order_refunds WHERE order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM completed_refunds WHERE order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM receipt_refunds WHERE order_id=o.id AND kind='partial_cancel')
 AND NOT EXISTS(SELECT 1 FROM support_cases WHERE order_id=o.id AND state='open' AND kind IN ('complaint','refund'))
 AND NOT EXISTS(SELECT 1 FROM audit_events WHERE action=i.command_tag)`;
export async function completeTicketOrder(db,user,id,b,owner,stamp){
 if(!['owner','management','worker'].includes(user?.role))return result(403,{error:'Khusus Owner, Management atau Penjoki yang ditugaskan.'});
 if(!uuid(id)||!snow(user.id)||!snow(owner)||!b||Object.keys(b).some(k=>!['channel_id','ticket_id','order_message_id','command_message_id'].includes(k))||!snow(b.channel_id)||!snow(b.order_message_id)||!snow(b.command_message_id)||b.command_message_id===b.order_message_id||typeof b.ticket_id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.ticket_id))return result(400,{error:'Identitas tiket atau pesan tidak valid.'});
 // The Discord command ID is a global attestation identity, not per-order.
 const tag='order:done:discord:'+b.command_message_id;
 const cte='WITH i(id,actor,role,guild,channel,ticket,order_message,owner,stamp,command_tag) AS (VALUES(?,?,?,?,?,?,?,?,?,?)) ';
 const stmt=(sql,...extra)=>db.prepare(cte+sql).bind(id,user.id,user.role,guild,b.channel_id,b.ticket_id,b.order_message_id,owner,stamp,tag,...extra);
 const evidence='SYSTEM: order done attestation by '+user.role+' '+user.id+'; Discord message https://discord.com/channels/'+guild+'/'+b.channel_id+'/'+b.command_message_id;
 const same=()=>stmt(`SELECT 1 AS yes FROM orders o CROSS JOIN i WHERE o.id=i.id AND o.status='completed' AND ${linked} AND ${allowed} AND EXISTS(SELECT 1 FROM audit_events a WHERE a.target_id=o.id AND a.actor_id=i.actor AND a.action=i.command_tag) AND (SELECT COUNT(*) FROM audit_events WHERE action=i.command_tag)=1`).first();
 if(await same())return result(200,{ok:true,status:'completed',replayed:true});
 const [work,done]=await db.batch([
  stmt(`INSERT INTO order_work(order_id,worker_id,evidence,submitted_at) SELECT o.id,o.assigned_to,?,i.stamp FROM orders o CROSS JOIN i WHERE ${guard} ON CONFLICT(order_id) DO UPDATE SET worker_id=excluded.worker_id,evidence=excluded.evidence,submitted_at=excluded.submitted_at WHERE order_work.worker_id<>excluded.worker_id`,evidence),
  stmt(`UPDATE orders SET status='completed',updated_at=(SELECT stamp FROM i) WHERE id IN (SELECT o.id FROM orders o CROSS JOIN i WHERE ${guard})`),
  stmt("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT actor,?,id,stamp FROM i WHERE changes()=1",tag)
 ]);
 if(done.meta.changes===1)return result(200,{ok:true,status:'completed'});
 if(await same())return result(200,{ok:true,status:'completed',replayed:true});
 return result(409,{error:'Order belum memenuhi syarat: tiket valid, pembayaran lunas, assignment, tanpa sengketa/refund, dan akses staf yang sesuai.'});
}
