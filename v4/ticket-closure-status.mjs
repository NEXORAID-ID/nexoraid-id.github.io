// Read-only preflight. This is not an authorization to close: a durable
// checkout/closure fence is required before performing any Discord side effects.
export async function closureStatus(db,{customer_id,channel_id,ticket_id},guild){
 const r=await db.prepare(`WITH input(guild,customer,channel,ticket) AS (VALUES (?,?,?,?)) SELECT
  (SELECT COUNT(*) FROM order_ticket_links l JOIN orders o ON o.id=l.order_id WHERE l.guild_id=(SELECT guild FROM input) AND l.customer_id=(SELECT customer FROM input) AND o.customer_id=(SELECT customer FROM input) AND l.channel_id=(SELECT channel FROM input) AND l.ticket_id=(SELECT ticket FROM input)) AS linked,
  (SELECT COUNT(*) FROM orders o WHERE o.customer_id=(SELECT customer FROM input) AND (o.status IS NULL OR o.status NOT IN ('completed','cancelled'))) AS active,
  (SELECT COUNT(*) FROM order_ticket_links l JOIN orders o ON o.id=l.order_id LEFT JOIN web_ticket_outbox q ON q.order_id=l.order_id WHERE l.guild_id=(SELECT guild FROM input) AND l.customer_id=(SELECT customer FROM input) AND l.channel_id=(SELECT channel FROM input) AND l.ticket_id=(SELECT ticket FROM input) AND (q.delivered_at IS NULL OR q.channel_id IS NULL OR q.channel_id<>l.channel_id OR q.message_id IS NULL OR length(q.message_id) NOT BETWEEN 17 AND 20 OR q.message_id GLOB '*[^0-9]*' OR EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>q.order_id AND d.message_id=q.message_id) OR o.customer_id<>l.customer_id)) AS uncertain,
  (SELECT COUNT(*) FROM order_ticket_links l JOIN orders o ON o.id=l.order_id WHERE (l.channel_id=(SELECT channel FROM input) OR l.guild_id=(SELECT guild FROM input) AND l.ticket_id=(SELECT ticket FROM input)) AND (l.guild_id<>(SELECT guild FROM input) OR l.customer_id<>(SELECT customer FROM input) OR o.customer_id<>(SELECT customer FROM input) OR l.channel_id<>(SELECT channel FROM input) OR l.ticket_id<>(SELECT ticket FROM input))) AS conflicts
 `).bind(guild,customer_id,channel_id,ticket_id).first();
 const counts={linked:r?.linked,active:r?.active,uncertain:r?.uncertain,conflicts:r?.conflicts};
 if(Object.values(counts).some(n=>!Number.isSafeInteger(n)||n<0))throw Error('Closure snapshot invalid');
 return {ok:true,eligible:counts.linked>0&&counts.active===0&&counts.uncertain===0&&counts.conflicts===0,...counts,read_only:true};
}

// Read-only candidate for the ticket-driven completion policy. Not a close/delete
// authorization. The legacy terminal-only fence remains authoritative until a
// transactional deletion-intent and post-deletion settlement protocol is enabled.
export async function deletionCompletionReadiness(db,{customer_id,channel_id,ticket_id},guild){
 const base=await closureStatus(db,{customer_id,channel_id,ticket_id},guild);
 const row=await db.prepare(`WITH input(guild,customer,channel,ticket) AS (VALUES (?,?,?,?))
 SELECT COUNT(*) AS ready FROM orders o CROSS JOIN input i
 JOIN order_ticket_links l ON l.order_id=o.id AND l.customer_id=i.customer AND l.guild_id=i.guild AND l.channel_id=i.channel AND l.ticket_id=i.ticket
 JOIN web_ticket_outbox q ON q.order_id=o.id AND q.channel_id=l.channel_id AND q.delivered_at IS NOT NULL AND q.message_id IS NOT NULL
 JOIN order_finance f ON f.order_id=o.id AND f.state='paid' AND f.paid_by IS NOT NULL
 WHERE o.customer_id=i.customer AND o.status IN ('claimed','confirmed','processing') AND o.assigned_to IS NOT NULL AND o.assigned_to<>o.customer_id
 AND NOT EXISTS(SELECT 1 FROM payment_claims p WHERE p.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM order_refunds r WHERE r.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM completed_refunds r WHERE r.order_id=o.id)
 AND (f.kind IN ('joki','other') OR (f.kind='seller' AND EXISTS(SELECT 1 FROM seller_order_fees sf WHERE sf.order_id=o.id)))`).bind(guild,customer_id,channel_id,ticket_id).first();
 const ready=row?.ready;if(!Number.isSafeInteger(ready)||ready<0||ready>base.active)throw Error('Deletion completion snapshot invalid');
 return {...base,ready_for_ticket_completion:ready,blocked_active:base.active-ready,
  deletion_candidate:base.linked>0&&base.uncertain===0&&base.conflicts===0&&base.active===ready,
  deletion_authorized:false};
}
