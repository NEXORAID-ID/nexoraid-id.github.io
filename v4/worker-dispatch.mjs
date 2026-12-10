import {freeWorkerSQL,paidDirectOrLegacySQL} from './direct-checkout.mjs';
import {fixedInvoiceStatements} from './auto-fixed-invoice.mjs';
// Legacy ON expires; an explicit new attendance ON stays active until OFF. Existing stale rows do not reactivate.
export const PRESENCE_TTL=4*60*60;
export const persistentPresenceSQL=alias=>`EXISTS(SELECT 1 FROM audit_events ap WHERE ap.actor_id=${alias}.worker_id AND ap.target_id=${alias}.worker_id AND ap.created_at=${alias}.updated_at AND ap.action IN ('worker:attendance:on','worker:attendance:renew'))`;
export function activePresence(row,now){return row?.available===1&&Number.isSafeInteger(row.updated_at)&&row.updated_at<=now&&(Boolean(row.persistent)||row.updated_at>now-PRESENCE_TTL);}
export function ticketCapacity(value){const n=Number(value);return Number.isSafeInteger(n)&&n>=1&&n<=5?n:1;}
// The capacity record is an owner-only append-only audit event; do not delete it in retention.
export const workerCapacitySQL=(alias,fallback)=>`COALESCE((SELECT CAST(substr(ac.action,17) AS INTEGER) FROM audit_events ac WHERE ac.target_id=${alias}.id AND ac.action IN ('worker:capacity:1','worker:capacity:2','worker:capacity:3','worker:capacity:4','worker:capacity:5') ORDER BY ac.rowid DESC LIMIT 1),${ticketCapacity(fallback)})`;
// Legacy staff assignment/claim still uses the same ON and customer-ticket capacity contract.
// SQL is interpolated only with internal aliases and a validated numeric capacity.
export const legacyWorkerEligibleSQL=(orderAlias,capacity)=>`EXISTS(SELECT 1 FROM users u JOIN worker_presence p ON p.worker_id=u.id WHERE u.id=? AND u.role='worker' AND u.id<>${orderAlias}.customer_id AND p.available=1 AND p.updated_at<=? AND (p.updated_at>? OR ${persistentPresenceSQL('p')}) AND NOT EXISTS(SELECT 1 FROM account_suspensions a WHERE a.user_id=u.id) AND (EXISTS(SELECT 1 FROM orders same WHERE same.assigned_to=u.id AND same.customer_id=${orderAlias}.customer_id AND same.status IN ('claimed','confirmed','processing')) OR (SELECT COUNT(DISTINCT busy.customer_id) FROM orders busy WHERE busy.assigned_to=u.id AND busy.status IN ('claimed','confirmed','processing'))<${workerCapacitySQL('u',capacity)}))`;
const activeLoad="(SELECT COUNT(DISTINCT busy.customer_id) FROM orders busy WHERE busy.assigned_to=u.id AND busy.status IN ('claimed','confirmed','processing'))";
const sameTicketFree=(orderId,capacity)=>`(SELECT COUNT(DISTINCT busy.customer_id) FROM orders busy WHERE busy.assigned_to=u.id AND busy.status IN ('claimed','confirmed','processing') AND NOT EXISTS(SELECT 1 FROM order_ticket_links bl JOIN order_ticket_links tl ON tl.guild_id=bl.guild_id AND tl.channel_id=bl.channel_id AND tl.ticket_id=bl.ticket_id AND tl.customer_id=bl.customer_id WHERE bl.order_id=busy.id AND tl.order_id=${orderId} AND bl.customer_id=busy.customer_id))<${workerCapacitySQL('u',capacity)}`;
// The entire channel/ticket mapping must agree; one valid link must not hide
// a second link belonging to a different customer, guild, or ticket.
const canonicalLinkGuard="NOT EXISTS(SELECT 1 FROM order_ticket_links other WHERE (other.channel_id=l.channel_id OR other.guild_id=l.guild_id AND other.ticket_id=l.ticket_id) AND (other.guild_id<>l.guild_id OR other.customer_id<>l.customer_id OR other.channel_id<>l.channel_id OR other.ticket_id<>l.ticket_id))";
const eligible="u.role='worker' AND u.id<>? AND u.id<>? AND p.available=1 AND (p.updated_at>? OR "+persistentPresenceSQL('p')+") AND p.updated_at<=? AND NOT EXISTS(SELECT 1 FROM account_suspensions a WHERE a.user_id=u.id) AND "+freeWorkerSQL;
export async function dispatchAvailableOrder(db,{now,owner,verifyWorker,clock=()=>now,autoInvoice=false,maxTickets=1,paymentFirst=false}){
 // Only new canonical web orders with a confirmed ticket mapping; never import historic channels.
 const paymentEligible=paymentFirst?"EXISTS(SELECT 1 FROM order_finance f WHERE f.order_id=o.id AND f.state='paid')":paidDirectOrLegacySQL;
 const possible=eligible.replace("u.id<>?","u.id<>o.customer_id").replace(freeWorkerSQL,sameTicketFree('o.id',maxTickets));
 const orders=(await db.prepare("SELECT o.id,o.customer_id FROM orders o JOIN web_ticket_outbox q ON q.order_id=o.id JOIN order_ticket_links l ON l.order_id=o.id AND l.customer_id=o.customer_id AND l.channel_id=q.channel_id LEFT JOIN order_plans plan ON plan.order_id=o.id WHERE o.status='requested' AND o.assigned_to IS NULL AND "+paymentEligible+" AND q.delivered_at IS NOT NULL AND q.message_id IS NOT NULL AND l.guild_id='1487728359482851348' AND "+canonicalLinkGuard+" AND NOT EXISTS(SELECT 1 FROM ticket_closure_fences f WHERE f.guild_id=l.guild_id AND (f.channel_id=l.channel_id OR f.ticket_id=l.ticket_id)) AND EXISTS(SELECT 1 FROM users u JOIN worker_presence p ON p.worker_id=u.id WHERE "+possible+") ORDER BY CASE WHEN o.created_at<=? THEN 0 WHEN plan.due_at<=? THEN 1 WHEN plan.priority='urgent' THEN 2 WHEN plan.priority='high' THEN 3 ELSE 4 END,CASE WHEN o.created_at<=? THEN o.created_at ELSE COALESCE(plan.due_at,9223372036854775807) END,o.created_at,o.id LIMIT 20").bind(owner||'',now-PRESENCE_TTL,now,now-86400,now,now-86400).all()).results;
 const verification=new Map();let attempts=0;
 for(const order of orders){
 // Preserve load/day fairness for the first four candidates. Rotate the fifth
 // verification slot so stale ON rows with revoked Discord roles cannot keep
 // every lower-ranked worker outside the bounded membership-check budget.
 const candidates=(await db.prepare("WITH eligible_candidates AS (SELECT u.id,"+activeLoad+" AS active FROM users u JOIN worker_presence p ON p.worker_id=u.id WHERE "+eligible.replace(freeWorkerSQL,sameTicketFree('?',maxTickets))+"), ranked AS (SELECT u.id,ROW_NUMBER() OVER(ORDER BY u.active,(SELECT COUNT(*) FROM audit_events a WHERE a.actor_id=u.id AND a.action='order:auto_assign' AND a.created_at>=?),RANDOM()) AS rank FROM eligible_candidates u), probes AS (SELECT id,rank,ROW_NUMBER() OVER(ORDER BY id) AS probe_index,COUNT(*) OVER() AS probe_count FROM ranked WHERE rank>4) SELECT id FROM (SELECT id,rank FROM ranked WHERE rank<=4 UNION ALL SELECT id,rank FROM probes WHERE probe_index=1+(? % probe_count)) ORDER BY rank").bind(order.customer_id,owner||'',now-PRESENCE_TTL,now,order.id,Math.floor((now+25200)/86400)*86400-25200,Math.floor(now/15)).all()).results;
 for(const candidate of candidates){
  if(!/^\d{17,20}$/.test(candidate.id))continue;
  if(!verification.has(candidate.id)){
   // Bound external Discord requests across all queued orders in this cycle.
   if(attempts>=5)continue;
   attempts++;verification.set(candidate.id,await verifyWorker(candidate.id));
  }
  if(verification.get(candidate.id)!==true)continue;
  const checkedAt=clock();if(!Number.isSafeInteger(checkedAt)||checkedAt<now)throw Error('Invalid dispatch clock');
  // Recheck exact order and worker in the same atomic D1 batch, including concurrent OFF/claim/suspension.
  const rows=await db.batch([
   db.prepare("UPDATE orders SET assigned_to=?,status='claimed',updated_at=? WHERE id=? AND status='requested' AND assigned_to IS NULL AND customer_id=? AND customer_id<>? AND EXISTS(SELECT 1 FROM users u JOIN worker_presence p ON p.worker_id=u.id WHERE u.id=? AND "+eligible.replace(freeWorkerSQL,sameTicketFree('orders.id',maxTickets))+") AND EXISTS(SELECT 1 FROM web_ticket_outbox q JOIN order_ticket_links l ON l.order_id=q.order_id AND l.channel_id=q.channel_id AND l.customer_id=orders.customer_id WHERE q.order_id=orders.id AND q.delivered_at IS NOT NULL AND q.message_id IS NOT NULL AND l.guild_id='1487728359482851348' AND "+canonicalLinkGuard+" AND NOT EXISTS(SELECT 1 FROM ticket_closure_fences f WHERE f.guild_id=l.guild_id AND (f.channel_id=l.channel_id OR f.ticket_id=l.ticket_id))) AND "+paymentEligible.replaceAll('o.id','orders.id')).bind(candidate.id,checkedAt,order.id,order.customer_id,candidate.id,candidate.id,order.customer_id,owner||'',checkedAt-PRESENCE_TTL,checkedAt),
   db.prepare("INSERT INTO audit_events(actor_id,action,target_id,created_at) SELECT ?,'order:auto_assign',?,? WHERE changes()=1").bind(candidate.id,order.id,checkedAt),
   ...(autoInvoice?fixedInvoiceStatements(db,{id:order.id,worker:candidate.id,owner,time:checkedAt}):[])
  ]);
  if(rows[0].meta.changes===1)return {ok:true,assigned:true};
 }
 }
 return {ok:true,assigned:false};
}

// Roll out exclusive dispatch only after the companion bot is proven live.
export function exclusiveDispatch(env){return env.WEB_RANDOM_ASSIGNMENT_EXCLUSIVE==='true';}
export async function manualClaimBlocked(db,id,env){return exclusiveDispatch(env)&&Boolean(await db.prepare('SELECT order_id FROM web_ticket_outbox WHERE order_id=?').bind(id).first());}
