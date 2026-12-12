// Candidate machine-only permission snapshot. Unlike message-status, refuse
// incomplete or ambiguous mappings; no Discord access is mutated here.
const snow=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const active=new Set(['claimed','confirmed','processing']);
const statuses=new Set(['requested','claimed','confirmed','processing','completed','cancelled']);
export async function assignmentAccessSnapshot(db,b,guild,maintenance){
 if(!snow(guild)||!snow(b?.customer_id)||!snow(b?.channel_id)||typeof b.ticket_id!=='string'||!/^\d{4,12}$/.test(b.ticket_id))return {status:400,body:{error:'Identitas tiket tidak valid.'}};
 if(maintenance)return {status:503,body:{error:'Perubahan izin ditahan selama pemeliharaan.'}};
 const v2=b.snapshot_version===2,limit=v2?500:100;
 if(b.snapshot_version!==undefined&&!v2)return {status:400,body:{error:'Versi snapshot tidak valid.'}};
 const row=await db.prepare(`WITH i(guild,customer,channel,ticket) AS (VALUES(?,?,?,?)),
 relevant AS (SELECT l.*,o.status,o.assigned_to,o.customer_id AS actual_customer,q.message_id,q.delivered_at,q.channel_id AS delivered_channel
 FROM order_ticket_links l CROSS JOIN i LEFT JOIN orders o ON o.id=l.order_id LEFT JOIN web_ticket_outbox q ON q.order_id=l.order_id
 WHERE l.guild_id=i.guild AND (l.channel_id=i.channel OR l.ticket_id=i.ticket)),
 matched AS (SELECT r.* FROM relevant r CROSS JOIN i WHERE r.customer_id=i.customer AND r.actual_customer=i.customer AND r.channel_id=i.channel AND r.ticket_id=i.ticket AND r.delivered_channel=i.channel AND r.delivered_at IS NOT NULL AND r.message_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM web_ticket_outbox d WHERE d.order_id<>r.order_id AND d.message_id=r.message_id))
 SELECT (SELECT COUNT(*) FROM relevant) AS mapped,(SELECT COUNT(*) FROM matched) AS verified,
 (SELECT COUNT(*) FROM orders o CROSS JOIN i WHERE o.customer_id=i.customer AND o.status NOT IN ('completed','cancelled') AND NOT EXISTS(SELECT 1 FROM matched m WHERE m.order_id=o.id)) AS unmatched_active,
 (SELECT COUNT(*) FROM orders o CROSS JOIN i WHERE o.customer_id=i.customer AND o.status NOT IN ('completed','cancelled') AND NOT EXISTS(SELECT 1 FROM matched m WHERE m.order_id=o.id) AND EXISTS(SELECT 1 FROM order_ticket_links l WHERE l.order_id=o.id)) AS conflicting_active,
 (SELECT COUNT(*) FROM order_ticket_links l CROSS JOIN i WHERE l.channel_id=i.channel AND l.guild_id<>i.guild) AS foreign_channel,
 (SELECT COUNT(*) FROM ticket_closure_fences f CROSS JOIN i WHERE f.guild_id=i.guild AND (f.channel_id=i.channel OR f.ticket_id=i.ticket OR (f.customer_id=i.customer AND f.closed_at IS NULL))) AS fences,
 (SELECT json_group_array(json_object('id',order_id,'message_id',message_id,'status',status,'assigned_to',assigned_to)) FROM (SELECT * FROM matched ORDER BY order_id LIMIT ${limit+1})) AS orders`).bind(guild,b.customer_id,b.channel_id,b.ticket_id).first();
 const conflict=()=>({status:409,body:{error:'Pemetaan izin tiket belum lengkap atau memerlukan pemeriksaan.'}});
 if(!row||!['mapped','verified','unmatched_active','conflicting_active','foreign_channel','fences'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)||row.mapped<1||row.mapped!==row.verified||row.mapped>limit||row.conflicting_active||row.foreign_channel||row.fences)return conflict();
 let orders;try{orders=JSON.parse(row.orders);}catch{return conflict();}
 if(!Array.isArray(orders)||orders.length!==row.mapped||orders.some(o=>!o||typeof o!=='object')||new Set(orders.map(o=>String(o.id).toLowerCase())).size!==orders.length||new Set(orders.map(o=>o.message_id)).size!==orders.length||orders.some(o=>!uuid(o.id)||!snow(o.message_id)||!statuses.has(o.status)||!(o.assigned_to===null||snow(o.assigned_to))||active.has(o.status)&&(!snow(o.assigned_to)||o.assigned_to===b.customer_id)))return conflict();
 // A new not-yet-linked order is not proof of complete assignment state.
 // Return only verified rows and an explicit revoke-only signal; never grant
 // based on this subset. All other mapping conflicts still fail closed.
 const incomplete=row.unmatched_active>0;
 return {status:200,body:{ok:true,read_only:true,complete:!incomplete,...(incomplete?{revocation_only:true}:{}),maintenance:false,guild_id:guild,customer_id:b.customer_id,channel_id:b.channel_id,ticket_id:b.ticket_id,...(v2?{snapshot_version:2,snapshot_count:orders.length}:{}),orders}};
}
